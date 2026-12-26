/** How somebody walks to the right: where their joints are at every moment of a stride. */
import { clamp, mix, TAU } from '@hkp/engine';
import type { Dot } from './marks.ts';

const THIGH = 0.235;
const SHIN = 0.221;
const UPPER_ARM = 0.162;
const FOREARM = 0.14;
/** Where the feet are set down. */
export const GROUND = 0.47;

/**
 * An ankle at every tenth of a stride, from where the heel comes down: how far in front of the body it is, how high
 * above the ground, how far the toes point up, and how far the toes are bent against the foot. While a foot is on the
 * ground it goes back as fast as the ground does, first on its heel, then flat, and then on its toes.
 */
const ANKLE = [
  [0.1645, 0.04, 0.35, 0],
  [0.105, 0.0345, 0, 0],
  [0.032, 0.0345, 0, 0],
  [-0.041, 0.0345, 0, 0],
  [-0.1135, 0.0355, -0.015, 0.015],
  [-0.1755, 0.051, -0.26, 0.26],
  [-0.205, 0.0765, -0.86, 0.6],
  [-0.152, 0.106, -1.06, 0.2],
  [-0.008, 0.088, -0.55, 0],
  [0.116, 0.052, 0.12, 0],
] as const;

/** A bone hangs from a joint, and leans forward by so much. */
export interface Bone {
  readonly from: Dot;
  readonly long: number;
  readonly lean: number;
}

export const end = ({ from: [x, y], long, lean }: Bone): Dot => [
  x + long * Math.sin(lean),
  y + long * Math.cos(lean),
];

const leaning = ([ax, ay]: Dot, [bx, by]: Dot): number => Math.atan2(bx - ax, by - ay);

/** A smooth way through ten values that come round again. */
function round(value: (tenth: number) => number, when: number): number {
  const i = Math.floor(10 * when);
  const u = 10 * when - i;
  const at = (k: number): number => value((((i + k) % 10) + 10) % 10);
  const [a, b, c, d] = [at(-1), at(0), at(1), at(2)];
  return b + (u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))) / 2;
}

/** The body is lowest when both feet are on the ground, and highest when one leg stands upright under it. */
export const hips = (stride: number): number =>
  GROUND - 0.4785 - 0.0095 * Math.cos(2 * TAU * (stride - 0.265));

export interface Leg {
  readonly thigh: Bone;
  readonly shin: Bone;
  /** How far the toes point up, and how far they are bent against the foot. */
  readonly foot: number;
  readonly toes: number;
}

/** A leg, so far into its own stride. The knee is wherever it has to be for the foot to be where it is. */
export function leg(stride: number): Leg {
  const [ahead, up, foot, toes] = [0, 1, 2, 3].map((i) => round((k) => ANKLE[k]![i]!, stride)) as [
    number,
    number,
    number,
    number,
  ];
  const hip: Dot = [0.012 * Math.cos(TAU * stride), hips(stride)];
  const ankle: Dot = [ahead, GROUND - up];
  const reach = Math.min(Math.hypot(ankle[0] - hip[0], ankle[1] - hip[1]), THIGH + SHIN - 1e-6);
  const bent = Math.acos((THIGH ** 2 + reach ** 2 - SHIN ** 2) / (2 * THIGH * reach));
  const thigh = { from: hip, long: THIGH, lean: leaning(hip, ankle) + bent };
  const knee = end(thigh);
  return { thigh, shin: { from: knee, long: SHIN, lean: leaning(knee, ankle) }, foot, toes };
}

export interface Arm {
  readonly upper: Bone;
  readonly fore: Bone;
  readonly hand: number;
}

/** The arm goes with the leg of the other side, and bends more at the elbow on its way forward. */
export function arm(shoulder: Dot, stride: number): Arm {
  const swing = Math.cos(TAU * (stride - 0.04));
  const upper = { from: shoulder, long: UPPER_ARM, lean: 0.36 * swing - 0.02 };
  const bend = mix(0.2, 0.42, clamp(0.5 + swing / 2));
  const fore = { from: end(upper), long: FOREARM, lean: upper.lean + bend };
  return { upper, fore, hand: fore.lean + 0.1 };
}
