/**
 * Measures how far the surface of a coarser grade lies from the true one.
 *
 * Points are spread over both surfaces, and each looks for the nearest spot of the other. The largest of all these
 * distances alone would mislead. When a coarser grade loses the thin chain of a lamp, the chain is far from all that is
 * left, and yet nobody misses it once it is thinner than a pixel. So a difference counts only as far as it can be seen:
 * it is as large as the largest round spot that is off by its own radius.
 */

export interface Surface {
  readonly at: Float32Array;
  readonly index: Uint16Array | Uint32Array;
}

/** So many points are spread over a surface. */
const POINTS = 100_000;

/** Tells how far a surface lies from the true one, or `least` if it is less. */
export const differenceFrom = (truth: Surface): ((other: Surface, least?: number) => number) => {
  const toTruth = distanceTo(truth);
  const spots = spread(truth, POINTS);
  return (other, least = 0) => {
    const here = widest(spots, distanceTo(other), least);
    return widest(spread(other, POINTS), toTruth, here);
  };
};

// ---- the nearest spot

/** How far a point is from the nearest spot of a surface. If it is nearer than `enough`, the rest is not looked at. */
export type Distance = (x: number, y: number, z: number, enough?: number) => number;

/** A box with no more faces than this is not divided. */
const FEW = 4;

/** Puts the faces into boxes inside boxes. A box that is farther than the nearest face so far need not be opened. */
export const distanceTo = ({ at, index }: Surface): Distance => {
  const count = index.length / 3;
  /** The corners of each face, as nine numbers. */
  const corners = Float64Array.from(
    { length: count * 9 },
    (_, i) => at[index[Math.floor(i / 3)]! * 3 + (i % 3)]!,
  );
  const order = Uint32Array.from({ length: count }, (_, i) => i);
  /** The lowest and the highest place in each box, as six numbers. */
  const boxes: number[] = [];
  /** Two numbers for each box: its first face and how many it has, or where its second half is and 0. The first half follows it. */
  const holds: number[] = [];

  const box = (from: number, to: number): void => {
    const me = holds.length;
    const low = [Infinity, Infinity, Infinity];
    const high = [-Infinity, -Infinity, -Infinity];
    for (let i = from; i < to; i++) {
      for (let k = 0; k < 9; k++) {
        const v = corners[order[i]! * 9 + k]!;
        low[k % 3] = Math.min(low[k % 3]!, v);
        high[k % 3] = Math.max(high[k % 3]!, v);
      }
    }
    boxes.push(...low, ...high);
    holds.push(from, to - from);
    if (to - from <= FEW) return;
    const sizes = high.map((v, k) => v - low[k]!);
    const long = sizes.indexOf(Math.max(...sizes));
    const middle = (face: number): number =>
      corners[face * 9 + long]! + corners[face * 9 + 3 + long]! + corners[face * 9 + 6 + long]!;
    order.subarray(from, to).sort((a, b) => middle(a) - middle(b));
    const half = Math.floor((from + to) / 2);
    box(from, half);
    [holds[me], holds[me + 1]] = [holds.length / 2, 0];
    box(half, to);
  };
  box(0, count);

  const faces = Float64Array.from(corners, (_, i) => corners[order[Math.floor(i / 9)]! * 9 + (i % 9)]!);
  const bounds = Float64Array.from(boxes);
  const inside = Uint32Array.from(holds);
  // the boxes that are still to be opened, and how far they are
  const open = new Uint32Array(64);
  const far = new Float64Array(64);

  return (x, y, z, enough = 0) => {
    const toBox = (i: number): number => {
      const dx = Math.max(bounds[i * 6]! - x, 0, x - bounds[i * 6 + 3]!);
      const dy = Math.max(bounds[i * 6 + 1]! - y, 0, y - bounds[i * 6 + 4]!);
      const dz = Math.max(bounds[i * 6 + 2]! - z, 0, z - bounds[i * 6 + 5]!);
      return dx * dx + dy * dy + dz * dz;
    };
    let nearest = Infinity;
    let left = 1;
    [open[0], far[0]] = [0, 0];
    while (left > 0 && nearest > enough * enough) {
      left--;
      if (far[left]! >= nearest) continue;
      const i = open[left]!;
      const [first, many] = [inside[i * 2]!, inside[i * 2 + 1]!];
      for (let face = first; face < first + many; face++) {
        nearest = Math.min(nearest, toFace(faces, face * 9, x, y, z));
      }
      if (many) continue;
      // the nearer half is opened first, because it may spare the other one
      const [a, b] = [toBox(i + 1), toBox(first)];
      [open[left], far[left]] = a < b ? [first, b] : [i + 1, a];
      left++;
      [open[left], far[left]] = a < b ? [i + 1, a] : [first, b];
      left++;
    }
    return Math.sqrt(nearest);
  };
};

/** How far a point is from a triangle, squared. */
const toFace = (corners: Float64Array, i: number, x: number, y: number, z: number): number => {
  // two sides of it, and the way to the point, all from its first corner
  const [ax, ay, az] = [corners[i]!, corners[i + 1]!, corners[i + 2]!];
  const [ux, uy, uz] = [corners[i + 3]! - ax, corners[i + 4]! - ay, corners[i + 5]! - az];
  const [vx, vy, vz] = [corners[i + 6]! - ax, corners[i + 7]! - ay, corners[i + 8]! - az];
  const [px, py, pz] = [x - ax, y - ay, z - az];
  const uu = ux * ux + uy * uy + uz * uz;
  const uv = ux * vx + uy * vy + uz * vz;
  const vv = vx * vx + vy * vy + vz * vz;
  const pu = px * ux + py * uy + pz * uz;
  const pv = px * vx + py * vy + pz * vz;
  const size = uu * vv - uv * uv;
  const s = (vv * pu - uv * pv) / size;
  const t = (uu * pv - uv * pu) / size;
  if (s >= 0 && t >= 0 && s + t <= 1) {
    // the point is over the triangle
    return (px - s * ux - t * vx) ** 2 + (py - s * uy - t * vy) ** 2 + (pz - s * uz - t * vz) ** 2;
  }
  return Math.min(
    toSide(px, py, pz, ux, uy, uz),
    toSide(px, py, pz, vx, vy, vz),
    toSide(px - ux, py - uy, pz - uz, vx - ux, vy - uy, vz - uz),
  );
};

/** How far a point is from a line that starts at 0, squared. */
const toSide = (px: number, py: number, pz: number, ux: number, uy: number, uz: number): number => {
  const along = (px * ux + py * uy + pz * uz) / (ux * ux + uy * uy + uz * uz);
  const s = Math.min(1, Math.max(0, along || 0));
  return (px - s * ux) ** 2 + (py - s * uy) ** 2 + (pz - s * uz) ** 2;
};

// ---- the largest difference that can be seen

interface Points {
  readonly at: Float64Array;
  /** The area that each point stands for. */
  readonly each: number;
}

/** Spreads points evenly over a surface. They fall in the same places every time. */
const spread = ({ at, index }: Surface, count: number): Points => {
  const corner = (i: number): Float32Array => at.subarray(index[i]! * 3, index[i]! * 3 + 3);
  const areas = Float64Array.from({ length: index.length / 3 }, (_, face) => {
    const [a, b, c] = [corner(face * 3), corner(face * 3 + 1), corner(face * 3 + 2)];
    const [ux, uy, uz] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const [vx, vy, vz] = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
  });
  const each = areas.reduce((sum, area) => sum + area, 0) / count;
  const out: number[] = [];
  let due = 0.5;
  areas.forEach((area, face) => {
    due += area / each;
    const [a, b, c] = [corner(face * 3), corner(face * 3 + 1), corner(face * 3 + 2)];
    for (; due >= 1; due--) {
      // two steps that never fall into a rhythm, so that the points stay apart
      const n = out.length / 3;
      const [s, t] = [(n * 0.754877666) % 1, (n * 0.569840291) % 1];
      const [p, q] = s + t < 1 ? [s, t] : [1 - s, 1 - t];
      for (let k = 0; k < 3; k++) out.push(a[k]! + p * (b[k]! - a[k]!) + q * (c[k]! - a[k]!));
    }
  });
  return { at: Float64Array.from(out), each };
};

type Place = readonly [number, number, number];

/** So many points in a spot are enough to tell whether it is full. */
const ENOUGH = 64;

/** The radius of the largest round spot in which every point is off by at least that radius, or `least` if it is more. */
const widest = ({ at, each }: Points, distance: Distance, least: number): number => {
  const off: { readonly at: Place; readonly by: number }[] = [];
  for (let i = 0; i < at.length; i += 3) {
    const by = distance(at[i]!, at[i + 1]!, at[i + 2]!, least);
    if (by > least) off.push({ at: [at[i]!, at[i + 1]!, at[i + 2]!], by });
  }
  off.sort((a, b) => b.by - a.by);
  for (let radius = off[0]?.by ?? 0; radius > least; radius *= 0.95) {
    // so many points fill a flat spot of this radius
    const full = (Math.PI * radius * radius) / each;
    if (full <= 1) return radius;
    const end = off.findIndex(({ by }) => by < radius);
    const wrong = end < 0 ? off : off.slice(0, end);
    if (wrong.length < full) continue;
    const step = Math.max(1, Math.floor(full / ENOUGH));
    const some = wrong.filter((_, i) => i % step === 0).map((point) => point.at);
    if (hasFull(some, radius, full / step)) return radius;
  }
  return least;
};

/** Whether so many points lie within a radius of one of them. */
const hasFull = (points: readonly Place[], radius: number, full: number): boolean => {
  // in boxes as wide as the radius, all that is near a point is in its own box or in one of those around it
  const boxes = new Map<string, Place[]>();
  const nameOf = (point: Place, move: Place): string =>
    point.map((v, k) => Math.floor(v / radius) + move[k]!).join();
  for (const point of points) {
    const name = nameOf(point, [0, 0, 0]);
    const box = boxes.get(name);
    if (box) box.push(point);
    else boxes.set(name, [point]);
  }
  return points.some((p) => {
    const near = AROUND.flatMap((move) => boxes.get(nameOf(p, move)) ?? []);
    if (near.length < full) return false;
    return near.filter((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= radius).length >= full;
  });
};

/** The steps to a box itself and to the 26 around it. */
const AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z): Place => [x, y, z])));
