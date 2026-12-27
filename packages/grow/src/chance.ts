/**
 * Chance that always falls the same way. Every number comes from whole numbers that name the thing it is for, so the same
 * place at the same date is always the same, whoever comes to it and from wherever. Nothing has to be kept for that.
 */
export function mix(a: number, b = 0, c = 0, d = 0): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0xcc9e2d51);
  h = Math.imul((h << 15) | (h >>> 17), 0x1b873593) ^ b;
  h = Math.imul((h << 13) | (h >>> 19), 5) + 0xe6546b64;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) ^ c;
  h = Math.imul((h << 13) | (h >>> 19), 0xc2b2ae35) + 0x2f0b4c47;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) ^ d;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
/** The same as a share, from 0 up to 1. `what` tells apart the different things that are asked about one seed. */
export const share = (seed: number, what = 0): number => mix(seed, what, 0x51ed27) / 2 ** 32;
/** Somewhere from one number to another. */
export const between = ([a, b]: readonly [number, number], seed: number, what: number): number =>
  a + (b - a) * share(seed, what);

/** A name as a whole number. */
export function seedOf(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  return mix(h);
}

/** The slopes in all twelve ways along two edges of a cube, and four of them once more. */
export const WAYS = [
  [1, 1, 0],
  [-1, 1, 0],
  [1, -1, 0],
  [-1, -1, 0],
  [1, 0, 1],
  [-1, 0, 1],
  [1, 0, -1],
  [-1, 0, -1],
  [0, 1, 1],
  [0, -1, 1],
  [0, 1, -1],
  [0, -1, -1],
  [1, 1, 0],
  [0, -1, 1],
  [-1, 1, 0],
  [0, -1, -1],
];
const [X, Y, Z] = [0, 1, 2].map((k) => Float64Array.from(WAYS, (w) => w[k]!)) as [
  Float64Array,
  Float64Array,
  Float64Array,
];
/** One step on the way to the number of a corner. That is asked for so often that it has fewer steps than `mix`. */
const on = (h: number, x: number): number => {
  const m = Math.imul(h ^ x, 0x9e3779b1);
  return m ^ (m >>> 15);
};
/** How high it is here by the slope at one corner of a cube of chance. */
const slope = (h: number, z: number, fx: number, fy: number, fz: number): number => {
  const k = Math.imul(on(h, z), 0x85ebca6b) >>> 28;
  return X[k]! * fx + Y[k]! * fy + Z[k]! * fz;
};
const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Hills and hollows without end, about 1 across and from about -1 to 1. They are smooth, and the same for the same seed. */
export function hills(x: number, y: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const u = fade(fx);
  const v = fade(fy);
  const a = on(seed, ix);
  const b = on(seed, ix + 1);
  const aa = on(a, iy);
  const ab = on(a, iy + 1);
  const ba = on(b, iy);
  const bb = on(b, iy + 1);
  const p = slope(aa, iz, fx, fy, fz);
  const q = slope(ab, iz, fx, fy - 1, fz);
  const r = slope(aa, iz + 1, fx, fy, fz - 1);
  const s = slope(ab, iz + 1, fx, fy - 1, fz - 1);
  const p1 = p + (slope(ba, iz, fx - 1, fy, fz) - p) * u;
  const q1 = q + (slope(bb, iz, fx - 1, fy - 1, fz) - q) * u;
  const r1 = r + (slope(ba, iz + 1, fx - 1, fy, fz - 1) - r) * u;
  const s1 = s + (slope(bb, iz + 1, fx - 1, fy - 1, fz - 1) - s) * u;
  const low = p1 + (q1 - p1) * v;
  return low + (r1 + (s1 - r1) * v - low) * fade(fz);
}
/** The same, with how steep it is along each of the three ways. It writes the height and then the three slopes into `out`. */
export function sloped(x: number, y: number, z: number, seed: number, out: Float64Array): void {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const [u, v, w] = [fade(fx), fade(fy), fade(fz)];
  const du = 30 * fx * fx * (fx - 1) * (fx - 1);
  const dv = 30 * fy * fy * (fy - 1) * (fy - 1);
  const dw = 30 * fz * fz * (fz - 1) * (fz - 1);
  let [high, sx, sy, sz] = [0, 0, 0, 0];
  for (let k = 0; k < 8; k++) {
    const a = k & 1;
    const b = (k >> 1) & 1;
    const c = k >> 2;
    const way = Math.imul(on(on(on(seed, ix + a), iy + b), iz + c), 0x85ebca6b) >>> 28;
    const by = X[way]! * (fx - a) + Y[way]! * (fy - b) + Z[way]! * (fz - c);
    const pu = a ? u : 1 - u;
    const pv = b ? v : 1 - v;
    const pw = c ? w : 1 - w;
    const part = pu * pv * pw;
    high += part * by;
    sx += part * X[way]! + (a ? du : -du) * pv * pw * by;
    sy += part * Y[way]! + (b ? dv : -dv) * pu * pw * by;
    sz += part * Z[way]! + (c ? dw : -dw) * pu * pv * by;
  }
  out[0] = high;
  out[1] = sx;
  out[2] = sy;
  out[3] = sz;
}
/** Hills with smaller ones on them, and smaller ones on those. */
export function land(x: number, y: number, z: number, seed: number, times: number): number {
  let sum = 0;
  let high = 1;
  let all = 0;
  let k = 1;
  for (let i = 0; i < times; i++) {
    sum += high * hills(x * k + i * 17.3, y * k - i * 9.1, z * k + i * 4.7, seed + i * 7919);
    all += high;
    high *= 0.5;
    k *= 2.03;
  }
  return sum / all;
}
