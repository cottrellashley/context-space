import { ease, type Pen, type Trace, type View } from '@hkp/engine';
import { nearer } from '../_shared/coming.ts';
import { limb } from '../_shared/limb.ts';
import { type Dot, poly } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';

/** Seen from above, with its head up. The head, the middle, the narrow waist and what is behind it: y, rx, ry. */
const BODY = [
  [-0.215, 0.072, 0.082],
  [-0.047, 0.048, 0.098],
  [0.066, 0.022, 0.02],
  [0.222, 0.092, 0.138],
] as const;
/** Where the plates of the hind part meet. */
const RINGS = [0.137, 0.197, 0.257];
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
/** It is on its way to the upper right. */
const LEAN = 0.5;

type Leg = readonly [hip: Dot, knee: Dot, foot: Dot];
type Side = 1 | -1;
const SIDES: readonly Side[] = [-1, 1];

/** It walks on three legs at a time: the first and the last of one side, and the middle one of the other. */
function leg([hip, knee, foot]: Leg, i: number, side: Side, seconds: number): Leg {
  const three = (i + (side === 1 ? 1 : 0)) % 2;
  const step = 0.035 * Math.sin(6 * seconds + Math.PI * three);
  return [
    [side * hip[0], hip[1]],
    [side * knee[0], knee[1] + step],
    [side * foot[0], foot[1] + 1.4 * step],
  ];
}

/** It feels its way with these, each for itself. */
function feeler(side: Side, seconds: number): Leg {
  const feel = 0.014 * Math.sin(6 * seconds + 2.1 * side);
  return [
    [side * 0.03, -0.27],
    [side * 0.1, -0.37],
    [side * (0.15 + feel), -0.47],
  ];
}

const rings: Trace = (to) => {
  for (const y of RINGS) {
    to.moveTo(0.082 * Math.cos(0.3), y + 0.03 * Math.sin(0.3));
    to.ellipse(0, y, 0.082, 0.03, 0, 0.3, Math.PI - 0.3);
  }
};

const jaws =
  (much: number): Trace =>
  (to) => {
    for (const side of SIDES) {
      to.moveTo(side * 0.036, -0.275);
      to.quadraticCurveTo(side * 0.05, -0.275 - 0.045 * much, side * 0.006, -0.275 - 0.055 * much);
      to.quadraticCurveTo(side * 0.02, -0.275 - 0.03 * much, side * 0.012, -0.275);
      to.closePath();
    }
  };

const eyes =
  (much: number): Trace =>
  (to) => {
    for (const side of SIDES) oval(side * 0.047, -0.222, 0.012 * much, 0.022 * much, side * 0.25)(to);
  };

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const legs = SIDES.flatMap((side) => LEGS.map((one, i) => leg(one, i, side, seconds)));
  const feelers = SIDES.map((side) => feeler(side, seconds));
  const walking = (): void => {
    pen.ink(
      (to) => {
        for (const line of [...legs, ...feelers]) poly(to, line, false);
      },
      { weight: 0.85 },
    );
    // close to, they are thicker than the line
    pen.fill((to) => {
      for (const [hip, knee, foot] of legs) {
        limb(hip, knee, 0.007, 0.0055)(to);
        limb(knee, foot, 0.005, 0.002)(to);
      }
      for (const [root, elbow, tip] of feelers) {
        limb(root, elbow, 0.003, 0.003)(to);
        limb(elbow, tip, 0.003, 0.004)(to);
      }
      for (const [y, rx, ry] of BODY) oval(0, y, rx, ry)(to);
    });
    const near = ease(px, 90, 200);
    if (near > 0) {
      pen.fill(jaws(near));
      pen.ink(eyes(near), { weight: 0.6, ink: pen.inks.paper });
    }
    pen.ink(rings, { weight: 0.6, ink: pen.inks.paper });
  };
  pen.at({ x: 0, y: 0, size: 1, turn: LEAN }, () => nearer(pen, presence, walking, 0, 0.35, 0, 0));
}
