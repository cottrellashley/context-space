import { clamp } from '../math/scalar.ts';
import { cross, dot, unit, type Vec } from './vector.ts';

/** A turning of the globe about its middle, as a unit quaternion. */
export type Turn = readonly [x: number, y: number, z: number, w: number];

export const UNTURNED: Turn = [0, 0, 0, 1];

/** Turned by an angle about an axis, counterclockwise to somebody at the end of the axis who looks back. */
export function turnAbout(axis: Vec, angle: number): Turn {
  const [x, y, z] = unit(axis);
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
}

/** One turning after another: `turnAfter(b, a)` does a and then b. */
export function turnAfter(b: Turn, a: Turn): Turn {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    bw * ax + bx * aw + by * az - bz * ay,
    bw * ay - bx * az + by * aw + bz * ax,
    bw * az + bx * ay - by * ax + bz * aw,
    bw * aw - bx * ax - by * ay - bz * az,
  ];
}

/** The turning that undoes one. */
export const turnBack = ([x, y, z, w]: Turn): Turn => [-x, -y, -z, w];

/** Where a direction goes. */
export function turnVector(turn: Turn, v: Vec): Vec {
  const q: Vec = [turn[0], turn[1], turn[2]];
  const [cx, cy, cz] = cross(q, v);
  const [dx, dy, dz] = cross(q, [cx + turn[3] * v[0], cy + turn[3] * v[1], cz + turn[3] * v[2]]);
  return [v[0] + 2 * dx, v[1] + 2 * dy, v[2] + 2 * dz];
}

/** The shortest turning that carries one direction to another. */
export function turnBetween(from: Vec, to: Vec): Turn {
  const w = 1 + dot(from, to);
  // straight across to the other side, where every way is as short as any other
  if (w < 1e-9) return turnAbout(cross(from, Math.abs(from[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]), Math.PI);
  const [x, y, z] = cross(from, to);
  const length = Math.hypot(x, y, z, w);
  return [x / length, y / length, z / length, w / length];
}

/** Part of the way from one turning to another, the short way round and at an even pace. */
export function slerp(a: Turn, b: Turn, u: number): Turn {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  // a turning and its negative are the same turning, and one of the two is nearer
  const sign = cos < 0 ? -1 : 1;
  cos = Math.min(1, cos * sign);
  const angle = Math.acos(cos);
  const sin = Math.sin(angle);
  const [p, q] =
    sin < 1e-6 ? [1 - u, u * sign] : [Math.sin((1 - u) * angle) / sin, (Math.sin(u * angle) / sin) * sign];
  const mixed = [0, 1, 2, 3].map((i) => a[i]! * p + b[i]! * q);
  const length = Math.hypot(...mixed) || 1;
  return mixed.map((v) => v / length) as unknown as Turn;
}

/** A turning for every moment, from a list of moments. Before the first and after the last it stays as it is there. */
export function turnThrough(at: readonly number[], turns: readonly Turn[]): (moment: number) => Turn {
  if (at.length === 0 || at.length !== turns.length) throw new Error('Every moment needs a turning.');
  const order = at.map((_, i) => i).sort((i, j) => at[i]! - at[j]!);
  const xs = order.map((i) => at[i]!);
  const ys = order.map((i) => turns[i]!);
  let near = 0;
  return (moment) => {
    const last = xs.length - 1;
    if (moment <= xs[0]!) return ys[0]!;
    if (moment >= xs[last]!) return ys[last]!;
    // time mostly moves a little at a time, so the place to look is where it was last
    if (moment < xs[near]! || moment > xs[near + 1]!) {
      let [low, high] = [0, last];
      while (high - low > 1) {
        const middle = (low + high) >> 1;
        if (xs[middle]! <= moment) low = middle;
        else high = middle;
      }
      near = low;
    }
    const width = xs[near + 1]! - xs[near]!;
    return slerp(ys[near]!, ys[near + 1]!, width > 0 ? clamp((moment - xs[near]!) / width) : 0);
  };
}

/** The same turning as three rows of three, which is quicker when there are many points to turn. */
export function rowsOf([x, y, z, w]: Turn, to: Float64Array = new Float64Array(9)): Float64Array {
  to[0] = 1 - 2 * (y * y + z * z);
  to[1] = 2 * (x * y - z * w);
  to[2] = 2 * (x * z + y * w);
  to[3] = 2 * (x * y + z * w);
  to[4] = 1 - 2 * (x * x + z * z);
  to[5] = 2 * (y * z - x * w);
  to[6] = 2 * (x * z - y * w);
  to[7] = 2 * (y * z + x * w);
  to[8] = 1 - 2 * (x * x + y * y);
  return to;
}

/** `rowsAfter(b, a)` does a and then b, both as rows. */
export function rowsAfter(b: Float64Array, a: Float64Array, to: Float64Array): Float64Array {
  for (let i = 0; i < 9; i += 3) {
    const [p, q, r] = [b[i]!, b[i + 1]!, b[i + 2]!];
    to[i] = p * a[0]! + q * a[3]! + r * a[6]!;
    to[i + 1] = p * a[1]! + q * a[4]! + r * a[7]!;
    to[i + 2] = p * a[2]! + q * a[5]! + r * a[8]!;
  }
  return to;
}
