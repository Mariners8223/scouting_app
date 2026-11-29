import { Image, Pressable, StyleSheet, View } from 'react-native';

import type { FieldMap as FieldMapData } from '@/form/field-maps';
import { useTheme } from '@/hooks/use-theme';

type Props = {
  map: FieldMapData;
  /** Options the question offers right now; areas for other options can't be tapped. */
  options: string[];
  selected: string[];
  onSelect: (option: string) => void;
};

/** A picture of the field: tapping a zone picks that zone's option, picked zones are filled in. */
export function FieldMap({ map, options, selected, onSelect }: Props) {
  const theme = useTheme();
  return (
    <View style={[styles.frame, { aspectRatio: map.aspectRatio, borderColor: theme.border }]}>
      <Image source={map.image} style={styles.image} resizeMode="stretch" />
      {map.areas.map(({ option, rect: [left, top, right, bottom] }, i) => {
        if (!options.includes(option)) return null;
        const isSelected = selected.includes(option);
        return (
          <Pressable
            key={i}
            accessibilityRole="button"
            accessibilityLabel={`Zone ${option}`}
            accessibilityState={{ selected: isSelected }}
            onPress={() => onSelect(option)}
            style={({ pressed }) => [
              styles.area,
              {
                left: `${left * 100}%`,
                top: `${top * 100}%`,
                width: `${(right - left) * 100}%`,
                height: `${(bottom - top) * 100}%`,
                backgroundColor: isSelected ? theme.accent : pressed ? '#ffffff' : 'transparent',
                opacity: isSelected ? 0.55 : pressed ? 0.3 : 1,
              },
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  // Width and height set here too, or the web build draws the picture at its own pixel size.
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  area: {
    position: 'absolute',
  },
});
