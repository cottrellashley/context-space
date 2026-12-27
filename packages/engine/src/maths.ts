/** Arithmetic with points and turns, in 64-bit. Only what is drawn becomes 32-bit, and then it is close to the view. */
import type { Quat, Vec3 } from '@hkp/contract';

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const less = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const times = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const long = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: Vec3): Vec3 => times(a, 1 / (long(a) || 1));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const mix3 = (a: Vec3, b: Vec3, t: number): Vec3 => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
export const clamp = (x: number, low: number, high: number): number => Math.min(high, Math.max(low, x));
/** A soft step from 0 at `from` to 1 at `to`, which may lie the other way round. */
export const eased = (from: number, to: number, x: number): number => {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Three axes of length 1, square to each other: those of something that is turned, told in the axes round it. */
export type Axes = readonly [x: Vec3, y: Vec3, z: Vec3];
export const STRAIGHT: Axes = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];
/** A direction in the turned axes, told in those round it. */
export const outOf = (a: Axes, p: Vec3): Vec3 => [
  a[0][0] * p[0] + a[1][0] * p[1] + a[2][0] * p[2],
  a[0][1] * p[0] + a[1][1] * p[1] + a[2][1] * p[2],
  a[0][2] * p[0] + a[1][2] * p[1] + a[2][2] * p[2],
];
/** The other way: a direction told in the axes round something, told in its own. */
export const into = (a: Axes, p: Vec3): Vec3 => [dot(a[0], p), dot(a[1], p), dot(a[2], p)];
/** One turn inside another. */
export const within = (outer: Axes, inner: Axes): Axes => [
  outOf(outer, inner[0]),
  outOf(outer, inner[1]),
  outOf(outer, inner[2]),
];
/** The turn that undoes this one. */
export const undone = (a: Axes): Axes => [
  [a[0][0], a[1][0], a[2][0]],
  [a[0][1], a[1][1], a[2][1]],
  [a[0][2], a[1][2], a[2][2]],
];
/** Turned about z, anticlockwise as seen from its tip, by so many rounds. */
export const spun = (rounds: number): Axes => {
  const a = (rounds - Math.floor(rounds)) * 2 * Math.PI;
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [
    [c, s, 0],
    [-s, c, 0],
    [0, 0, 1],
  ];
};
/** Turned about x. */
export const tipped = (radians: number): Axes => {
  const [c, s] = [Math.cos(radians), Math.sin(radians)];
  return [
    [1, 0, 0],
    [0, c, s],
    [0, -s, c],
  ];
};
export const axesOf = ([x, y, z, w]: Quat): Axes => [
  [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
  [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
  [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
];
/** Part of the way from one turn to another, made square again. */
export const mixed = (a: Axes, b: Axes, t: number): Axes => {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const z = unit(mix3(a[2], b[2], t));
  const y0 = mix3(a[1], b[1], t);
  const y = unit(less(y0, times(z, dot(y0, z))));
  return [cross(y, z), y, z];
};
/** Three square axes, two of them close to those that are given. `z` is kept. */
export const upright = (z: Vec3, y: Vec3): Axes => {
  const up = unit(z);
  const way = unit(less(y, times(up, dot(y, up))));
  return [cross(way, up), way, up];
};

/** Where something is in something else: `outer = at + by * (axes, inner)`. */
export interface Pose {
  readonly at: Vec3;
  readonly axes: Axes;
  readonly by: number;
}
export const HERE: Pose = { at: [0, 0, 0], axes: STRAIGHT, by: 1 };
export const posed = (p: Pose, v: Vec3): Vec3 => add(p.at, times(outOf(p.axes, v), p.by));
export const unposed = (p: Pose, v: Vec3): Vec3 => times(into(p.axes, less(v, p.at)), 1 / p.by);
/** Something in something that is itself in something. */
export const joined = (outer: Pose, inner: Pose): Pose => ({
  at: posed(outer, inner.at),
  axes: within(outer.axes, inner.axes),
  by: outer.by * inner.by,
});
/** The way back. */
export const turnedBack = (p: Pose): Pose => ({
  at: times(into(p.axes, p.at), -1 / p.by),
  axes: undone(p.axes),
  by: 1 / p.by,
});
