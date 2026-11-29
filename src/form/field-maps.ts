import type { ImageSourcePropType } from 'react-native';

/**
 * Pictures a choice question can show above its options (Question.map), with the area of the picture
 * that picks each option. Tapping an area picks (or un-picks) that option.
 *
 * Areas are rectangles in fractions of the picture (0..1): [left, top, right, bottom].
 * Add a new season's field by adding an image to assets/images and an entry here.
 */
export type FieldMap = {
  image: ImageSourcePropType;
  /** width / height of the image */
  aspectRatio: number;
  areas: { option: string; rect: [number, number, number, number] }[];
};

/** [x1, y1, x2, y2] in pixels of a 2000 x 813 copy of the picture → fractions. */
const px = (x1: number, y1: number, x2: number, y2: number): [number, number, number, number] => [
  x1 / 2000,
  y1 / 813,
  x2 / 2000,
  y2 / 813,
];

export const FIELD_MAPS: Record<string, FieldMap> = {
  // REBUILT 2026: red alliance on the left, blue on the right, both sides numbered the same way.
  'zones-2026': {
    image: require('@/assets/images/field-zones.jpg'),
    aspectRatio: 1200 / 488,
    areas: [
      // Red half
      { option: '3', rect: px(250, 345, 390, 505) },
      { option: '8', rect: px(250, 50, 450, 345) },
      { option: '9', rect: px(250, 505, 450, 775) },
      { option: '2', rect: px(450, 60, 615, 300) },
      { option: '2', rect: px(390, 300, 520, 525) },
      { option: '2', rect: px(450, 525, 615, 760) },
      { option: '1', rect: px(520, 300, 615, 525) },
      { option: '6', rect: px(615, 60, 725, 400) },
      { option: '7', rect: px(615, 400, 725, 770) },
      { option: '4', rect: px(725, 60, 995, 400) },
      { option: '5', rect: px(725, 400, 995, 770) },
      // Blue half
      { option: '5', rect: px(995, 60, 1265, 400) },
      { option: '4', rect: px(995, 400, 1265, 770) },
      { option: '7', rect: px(1265, 60, 1375, 400) },
      { option: '6', rect: px(1265, 400, 1375, 770) },
      { option: '1', rect: px(1375, 300, 1470, 525) },
      { option: '2', rect: px(1375, 60, 1545, 300) },
      { option: '2', rect: px(1470, 300, 1605, 525) },
      { option: '2', rect: px(1375, 525, 1545, 760) },
      { option: '3', rect: px(1605, 300, 1740, 460) },
      { option: '9', rect: px(1545, 50, 1740, 300) },
      { option: '8', rect: px(1545, 460, 1740, 775) },
    ],
  },
};
