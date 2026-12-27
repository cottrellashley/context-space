import { add, cross, type Vec } from '@hkp/solid';

/** How a plate was turned against where it lies today, at some dates in years ago. In the data the pole is z. */
export interface Plate {
  readonly at: readonly number[];
  readonly turn: readonly (readonly number[])[];
}
export type Turn = readonly [x: number, y: number, z: number, w: number];

/** The turn of a plate at a date between those that are known, with the pole at y. */
export function turnAt({ at, turn }: Plate, ago: number): Turn {
  const k = at.findIndex((t) => t >= ago);
  let q = turn[k < 0 ? turn.length - 1 : k]!;
  if (k > 0) {
    const [a, b] = [turn[k - 1]!, q];
    const u = (ago - at[k - 1]!) / (at[k]! - at[k - 1]!);
    q = a.map((v, j) => v * (1 - u) + b[j]! * u);
  }
  const l = Math.hypot(...q);
  return [q[0]! / l, q[2]! / l, -q[1]! / l, q[3]! / l];
}
/** Turns a spot or a way with its plate: from where it is today to where it was, or the other way. */
export function swung(p: Vec, [x, y, z, w]: Turn, back = false): Vec {
  const q: Vec = [x, y, z];
  return add(p, cross(q, add(cross(q, p), p, back ? -w : w)), 2);
}
