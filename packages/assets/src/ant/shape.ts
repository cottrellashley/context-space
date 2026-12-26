/** An ant seen from above with its head up, and how it moves. */
import type { Dot } from '../_shared/marks.ts';

/** The head, the middle, the narrow waist and what is behind it: y, rx, ry. */
export const BODY = [
  [-0.215, 0.072, 0.082],
  [-0.047, 0.048, 0.098],
  [0.066, 0.022, 0.02],
  [0.222, 0.092, 0.138],
] as const;
export const MIDDLE = BODY[1];
export const HIND = BODY[3];
/** Where the plates of the hind part meet, and those of the middle one. */
export const RINGS = [0.137, 0.197, 0.257];
export const SEAMS = [-0.093, -0.012];

export type Leg = readonly [hip: Dot, knee: Dot, foot: Dot];
export type Side = 1 | -1;
export const SIDES: readonly Side[] = [-1, 1];

/** All six legs are on the middle part. This is the right side: where each leg leaves it, its knee and its foot. */
const LEGS: readonly Leg[] = [
  [
    [0.03, -0.08],
    [0.17, -0.2],
    [0.31, -0.33],
  ],
  [
    [0.03, -0.03],
    [0.21, 0],
    [0.37, 0.03],
  ],
  [
    [0.03, 0.02],
    [0.17, 0.14],
    [0.31, 0.36],
  ],
];

/** It walks on three legs at a time: the first and the last of one side, and the middle one of the other. */
export const legs = (seconds: number): Leg[] =>
  SIDES.flatMap((side) =>
    LEGS.map(([hip, knee, foot], i): Leg => {
      const three = (i + (side === 1 ? 1 : 0)) % 2;
      const step = 0.035 * Math.sin(6 * seconds + Math.PI * three);
      return [
        [side * hip[0], hip[1]],
        [side * knee[0], knee[1] + step],
        [side * foot[0], foot[1] + 1.4 * step],
      ];
    }),
  );

/** It feels its way with these, each for itself. */
export const feelers = (seconds: number): Leg[] =>
  SIDES.map((side): Leg => {
    const feel = 0.014 * Math.sin(6 * seconds + 2.1 * side);
    return [
      [side * 0.03, -0.27],
      [side * 0.1, -0.37],
      [side * (0.15 + feel), -0.47],
    ];
  });
