/** How two worlds fall towards one another when they come from far away with no speed to spare. */
import type { Vec3 } from '@hkp/contract';

/** How hard one Earth pulls, in radii of the Earth and hours. */
const EARTH = 19.98;

const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** So much of one and so much of another. */
const sum = (s: number, a: Vec3, t: number, b: Vec3): Vec3 => [
  s * a[0] + t * b[0],
  s * a[1] + t * b[1],
  s * a[2] + t * b[2],
];

/**
 * How much farther off the smaller world was at an hour before 0 than at hour 0, when it was `at` a place and `moved` so
 * many radii in an hour. Its way is a parabola, and Barker's equation tells the time along it. So any hour can be asked for
 * at once, and nothing is followed step by step.
 */
export const fallen = (at: Vec3, moved: Vec3, heavy: number, hour: number): Vec3 => {
  const pull = EARTH * heavy;
  const far = Math.hypot(...at);
  // the speed that a fall from endlessly far away gives
  const v = sum(Math.sqrt((2 * pull) / far) / Math.hypot(...moved), moved, 0, moved);
  const apart = dot(at, v);
  const h = Math.sqrt(far ** 2 * dot(v, v) - apart ** 2);
  const p = h ** 2 / pull;
  // how far round it was from the point where the two would be closest, and the ways to that point and square to it
  const [cos, sin] = [p / far - 1, (apart * h) / (pull * far)];
  const near = sum(1 / far, at, -apart / pull, v);
  const round = sum(far / h, v, -apart / (far * h), at);
  const side = sum(sin / far, at, cos, round);

  const half = sin / (1 + cos);
  const time = half + half ** 3 / 3 + (2 * hour) / Math.sqrt(p ** 3 / pull);
  const w = Math.cbrt(1.5 * Math.abs(time) + Math.sqrt(2.25 * time ** 2 + 1));
  const d = Math.sign(time) * (w - 1 / w);
  const there = sum((p / 2) * (1 - d * d), near, p * d, side);
  return sum(1, there, -1, at);
};
