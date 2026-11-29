import { useState } from 'react';
import { Image, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { optionAt, type FieldView } from '@/form/field-maps';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  view: FieldView;
  /** Options the question offers right now; taps on other zones do nothing. */
  options: string[];
  selected: string[];
  onSelect: (option: string) => void;
};

/** A picture of the field: tapping a zone picks its option, picked zones are filled in their own shape. */
export function FieldMap({ view, options, selected, onSelect }: Props) {
  const theme = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });

  const tap = (e: GestureResponderEvent) => {
    if (!size.width || !size.height) return;
    // Phones (native) report locationX/Y; the web build passes the browser's click, with offsetX/Y.
    const point = e.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const x = point.locationX ?? point.offsetX;
    const y = point.locationY ?? point.offsetY;
    if (x === undefined || y === undefined) return;
    const option = optionAt(view, x / size.width, y / size.height);
    if (option && options.includes(option)) onSelect(option);
  };

  return (
    <Pressable
      accessibilityRole="image"
      accessibilityLabel="Field map: tap a zone"
      onPress={tap}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
      style={[styles.frame, { aspectRatio: view.aspectRatio, borderColor: theme.border }]}>
      {/* Nothing inside takes the tap, so its position is always measured on the frame. */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Image source={view.image} style={styles.fill} resizeMode="stretch" />
        {selected.map((option) =>
          view.masks[option] ? (
            <Image
              key={option}
              source={view.masks[option]}
              tintColor={theme.accent}
              style={[styles.fill, styles.highlight]}
              resizeMode="stretch"
            />
          ) : null,
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  // Width and height set here too, or the web build draws a picture at its own pixel size.
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  highlight: {
    opacity: 0.6,
  },
});
