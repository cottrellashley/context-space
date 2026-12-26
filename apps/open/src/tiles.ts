import { ground, R, type V3 } from './ground.ts';

/** How many squares there are along the side of one piece of ground. */
export const N = 32;
/** Numbers for each point: place, step to its parent, normal, step to its parent's, height, heat, and the parent's of both. */
export const EACH = 16;
export const POINTS = (N + 1) ** 2 + 4 * (N + 1);
export interface Tile {
  readonly key: string;
  readonly face: number;
  readonly level: number;
  readonly x: number;
  readonly y: number;
}
const FACES: readonly (readonly [V3, V3, V3])[] = [
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0],
  ],
];
/** From 0 to 1 along both sides of a face of the cube, to a direction from the middle of the Earth. */
export function facing(face: number, u: number, v: number): V3 {
  const [a, b, c] = FACES[face]!;
  const s = Math.tan((u - 0.5) * (Math.PI / 2));
  const t = Math.tan((v - 0.5) * (Math.PI / 2));
  const l = 1 / Math.sqrt(1 + s * s + t * t);
  return [
    (a[0] + b[0] * s + c[0] * t) * l,
    (a[1] + b[1] * s + c[1] * t) * l,
    (a[2] + b[2] * s + c[2] * t) * l,
  ];
}
export const middle = (t: Tile): V3 => facing(t.face, (t.x + 0.5) / 2 ** t.level, (t.y + 0.5) / 2 ** t.level);
export const side = (level: number): number => (R * Math.PI) / 2 / 2 ** level;

/** A piece of ground, measured from its own middle, so that a small number is enough however far it is from the Earth's. */
export function build(t: Tile): Float32Array {
  const o = middle(t);
  const n1 = N + 1;
  const count = 2 ** t.level;
  // heights with a margin of one all round, once as fine as this piece and once as its parent has them
  const lay = (n: number): { p: Float64Array; nn: Float32Array; h: Float32Array; hot: Float32Array } => {
    const w = n + 3;
    const p = new Float64Array(w * w * 3);
    const h = new Float32Array(w * w);
    const hot = new Float32Array(w * w);
    const nn = new Float32Array(w * w * 3);
    const fine = side(t.level) / n;
    for (let j = 0; j < w; j++)
      for (let i = 0; i < w; i++) {
        const d = facing(t.face, (t.x + (i - 1) / n) / count, (t.y + (j - 1) / n) / count);
        const g = ground(d, fine);
        const k = j * w + i;
        h[k] = g.high;
        hot[k] = g.hot;
        const r = Math.max(0, g.high);
        // the difference first and then the height, so that nothing is lost
        for (let c = 0; c < 3; c++) p[k * 3 + c] = (d[c as 0] - o[c as 0]) * R + d[c as 0] * r;
      }
    for (let j = 1; j < w - 1; j++)
      for (let i = 1; i < w - 1; i++) {
        const k = j * w + i;
        const a = (c: number): number => p[(k + 1) * 3 + c]! - p[(k - 1) * 3 + c]!;
        const b = (c: number): number => p[(k + w) * 3 + c]! - p[(k - w) * 3 + c]!;
        const v = [a(1) * b(2) - a(2) * b(1), a(2) * b(0) - a(0) * b(2), a(0) * b(1) - a(1) * b(0)];
        const s = (v[0]! * o[0] + v[1]! * o[1] + v[2]! * o[2] < 0 ? -1 : 1) / (Math.hypot(...v) || 1);
        for (let c = 0; c < 3; c++) nn[k * 3 + c] = v[c]! * s;
      }
    return { p, nn, h, hot };
  };
  const own = lay(N);
  const old = lay(N / 2);
  const w = N + 3;
  const v = N / 2 + 3;
  const out = new Float32Array(POINTS * EACH);
  const read = (a: Float64Array | Float32Array, i: number, j: number, c: number, e: number): number => {
    // what the parent has here: a point of its own, or halfway between two
    const [x, y] = [i >> 1, j >> 1];
    const at = (p: number, q: number): number => a[((q + 1) * v + p + 1) * e + c]!;
    if (i % 2 === 0 && j % 2 === 0) return at(x, y);
    if (j % 2 === 0) return (at(x, y) + at(x + 1, y)) / 2;
    if (i % 2 === 0) return (at(x, y) + at(x, y + 1)) / 2;
    return (at(x, y) + at(x + 1, y + 1)) / 2;
  };
  const first = t.level === 0;
  let q = 0;
  const point = (i: number, j: number, down: number): void => {
    const k = (j + 1) * w + i + 1;
    for (let c = 0; c < 3; c++) {
      const p = own.p[k * 3 + c]!;
      const m = own.nn[k * 3 + c]!;
      out[q + c] = p - o[c as 0] * down;
      out[q + 3 + c] = first ? 0 : read(old.p, i, j, c, 3) - p;
      out[q + 6 + c] = m;
      out[q + 9 + c] = first ? 0 : read(old.nn, i, j, c, 3) - m;
    }
    out[q + 12] = own.h[k]!;
    out[q + 13] = own.hot[k]!;
    out[q + 14] = first ? own.h[k]! : read(old.h, i, j, 0, 1);
    out[q + 15] = first ? own.hot[k]! : read(old.hot, i, j, 0, 1);
    q += EACH;
  };
  for (let j = 0; j < n1; j++) for (let i = 0; i < n1; i++) point(i, j, 0);
  // a skirt, which hides the crack where two sizes of ground meet
  const deep = side(t.level) * 0.03;
  for (let i = 0; i < n1; i++) point(i, 0, deep);
  for (let i = 0; i < n1; i++) point(i, N, deep);
  for (let i = 0; i < n1; i++) point(0, i, deep);
  for (let i = 0; i < n1; i++) point(N, i, deep);
  return out;
}

/** Which points make which triangles. The same for every piece. */
export function corners(): Uint16Array {
  const o: number[] = [];
  const n1 = N + 1;
  const quad = (a: number, b: number, c: number, d: number): void => {
    o.push(a, b, c, b, d, c);
  };
  // the long side of each pair of triangles runs the way the parent's halves do
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * n1 + i;
      o.push(a, a + 1, a + n1 + 1, a, a + n1 + 1, a + n1);
    }
  const s = n1 * n1;
  for (let i = 0; i < N; i++) {
    quad(i, i + 1, s + i, s + i + 1);
    quad(N * n1 + i, N * n1 + i + 1, s + n1 + i, s + n1 + i + 1);
    quad(i * n1, (i + 1) * n1, s + 2 * n1 + i, s + 2 * n1 + i + 1);
    quad(i * n1 + N, (i + 1) * n1 + N, s + 3 * n1 + i, s + 3 * n1 + i + 1);
  }
  return Uint16Array.from(o);
}
