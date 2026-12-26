/** The outline of somebody seen from the side, who looks to the right, in pieces. All of them go the same way round. */
import { mix } from '@hkp/engine';
import { type Dot, pairs } from './marks.ts';
import type { Arm, Bone, Leg } from './stride.ts';

/** From the brow down the face and the front, to where a leg begins. */
export const FRONT = pairs([
  // the face, to under the chin
  0.0605, -0.453, 0.058, -0.441, 0.0715, -0.421, 0.06, -0.4125, 0.0615, -0.406, 0.0565, -0.4005, 0.0595,
  -0.3945, 0.055, -0.388, 0.0545, -0.379, 0.043, -0.371,
  // the throat, the chest and the belly
  0.0265, -0.3705, 0.0205, -0.36, 0.0205, -0.342, 0.0275, -0.325, 0.045, -0.297, 0.0585, -0.259, 0.0615,
  -0.215, 0.0545, -0.165, 0.048, -0.12, 0.048, -0.075, 0.05, -0.03,
]);
/** From the seat up the back, and over the head. */
export const BACK = pairs([
  -0.0615, -0.01, -0.056, -0.047, -0.0425, -0.088, -0.038, -0.13, -0.046, -0.18, -0.0565, -0.228, -0.0595,
  -0.268, -0.054, -0.305, -0.0405, -0.333, -0.0285, -0.352, -0.0245, -0.37,
  // the head
  -0.0285, -0.389, -0.037, -0.41, -0.0395, -0.432, -0.0345, -0.456, -0.021, -0.476, -0.003, -0.4885, 0.0155,
  -0.4925, 0.0325, -0.489, 0.0465, -0.4795, 0.056, -0.4665,
]);

/** A point beside a bone: so far down it, from nothing to one, and so far in front of it. */
const beside = ({ from: [x, y], long, lean }: Bone, down: number, out: number): Dot => [
  x + down * long * Math.sin(lean) + out * Math.cos(lean),
  y + down * long * Math.cos(lean) - out * Math.sin(lean),
];

/** Where two bones meet, half way between how the one leans and how the other does. */
const joint = (above: Bone, below: Bone, out: number): Dot =>
  beside({ ...below, lean: mix(above.lean, below.lean, 0.5) }, 0, out);

/** Points beside one bone, from pairs of how far down and how far out. */
const along = (bone: Bone, points: readonly Dot[]): Dot[] =>
  points.map(([down, out]) => beside(bone, down, out));

/** The foot from the ankle over the toes and back along the sole to the heel: how far forward, and how far down. */
const INSTEP = pairs([0.0185, 0.0005, 0.0335, 0.0105, 0.0555, 0.0175]);
const TOES = pairs([0.073, 0.0215, 0.0885, 0.0245, 0.0975, 0.0295, 0.0935, 0.034]);
const SOLE = pairs([
  0.07, 0.0345, 0.045, 0.034, 0.015, 0.034, -0.0115, 0.0345, -0.0245, 0.0315, -0.0285, 0.0215, -0.0235, 0.007,
]);
/** The toes bend here. */
const BALL: Dot = [0.07, 0.03];

const turned = ([x, y]: Dot, [cx, cy]: Dot, up: number): Dot => [
  cx + (x - cx) * Math.cos(up) + (y - cy) * Math.sin(up),
  cy + (y - cy) * Math.cos(up) - (x - cx) * Math.sin(up),
];

/** Down the front of a leg, round the foot, and up the back of it. */
export function legLine({ thigh, shin, foot, toes }: Leg): Dot[] {
  const [ax, ay] = beside(shin, 1, 0);
  const step = (points: readonly Dot[], bent = 0): Dot[] =>
    points.map((point) => {
      const [x, y] = turned(turned(point, BALL, bent), [0, 0], foot);
      return [ax + x, ay + y];
    });
  return [
    ...along(thigh, pairs([0.12, 0.04, 0.35, 0.0455, 0.6, 0.041, 0.85, 0.034])),
    joint(thigh, shin, 0.0325),
    ...along(shin, pairs([0.14, 0.0265, 0.4, 0.0215, 0.7, 0.0165, 0.9, 0.0155])),
    ...step(INSTEP),
    ...step(TOES, toes),
    ...step(SOLE),
    ...along(shin, pairs([0.88, -0.0155, 0.7, -0.021, 0.48, -0.0335, 0.27, -0.037, 0.13, -0.0315])),
    joint(thigh, shin, -0.0265),
    ...along(thigh, pairs([0.82, -0.0305, 0.6, -0.0375, 0.36, -0.0465, 0.16, -0.05])),
  ];
}

/** The hand from the wrist over the thumb to the finger tips, and back: how far down, and how far in front. */
const HAND = pairs([
  0.014, 0.0165, 0.03, 0.023, 0.0435, 0.0275, 0.0515, 0.027, 0.0505, 0.0225, 0.041, 0.0155, 0.055, 0.015,
  0.071, 0.012, 0.0845, 0.006, 0.088, -0.0005, 0.084, -0.007, 0.071, -0.011, 0.048, -0.0145, 0.022, -0.0155,
]);

/** An arm, all round. */
export function armLine({ upper, fore, hand }: Arm): Dot[] {
  const wrist: Bone = { from: beside(fore, 1, 0), long: 1, lean: hand };
  return [
    beside(upper, -0.16, 0.004),
    ...along(upper, pairs([0, 0.0255, 0.3, 0.0255, 0.65, 0.0215])),
    joint(upper, fore, 0.0205),
    ...along(fore, pairs([0.25, 0.0205, 0.6, 0.0165, 0.94, 0.0125])),
    ...along(wrist, HAND),
    ...along(fore, pairs([0.94, -0.0125, 0.6, -0.0155, 0.25, -0.019])),
    joint(upper, fore, -0.0195),
    ...along(upper, pairs([0.65, -0.0205, 0.3, -0.025, 0, -0.026])),
  ];
}
