import { clamp, mix } from '@hkp/engine';
import { BANDS, deepOf } from './types.ts';

/** Left, top, width, height. */
export type Rect = readonly [number, number, number, number];
export type Point = readonly [number, number];

/** The map at its own size, in pixels. */
export const W = 330;
export const H = 306;
/** The part of it that a world fills when the reader goes into it. */
export const FRAME: Rect = [8, 24, 314, 235];
/** The foot of the mountain, which is also the axis of scale. */
export const FOOT = 259;
export const LEFT = 15;
const RIGHT = 319;
/** The axis of scale goes from the Planck length to the edge of what can be seen, in powers of ten of a metre. */
export const SMALLEST = -35;
export const LARGEST = 26.6;
export const along = (size: number): number =>
  mix(LEFT, RIGHT, clamp((size - SMALLEST) / (LARGEST - SMALLEST)));
export const sizeAt = (x: number): number => mix(SMALLEST, LARGEST, clamp((x - LEFT) / (RIGHT - LEFT)));
/** The lowest band holds a name of its own, so it is higher than the others. */
const LOW = 33;
const STEP = 20;
export const up = (level: number): number => FOOT - (level < 1 ? level * LOW : LOW + (level - 1) * STEP);
export const SUMMIT: Point = [along(-1.9), along(1.4)];

/** The outline of matter: how organised things of each size can be. The most complex are near our own size. */
const KNOTS: readonly Point[] = [
  ...([
    [SMALLEST, 1],
    [-15.4, 1],
    [-10, 2],
    [-7, 3],
    [-4.2, 4],
    [-1.9, 5],
    [1.4, 5],
  ] as const),
  ...([
    [2.7, 4],
    [7, 4],
    [8.6, 3],
    [18, 2],
    [24, 1],
    [LARGEST, 1],
  ] as const),
];
/** A line through the points that never overshoots them. */
function through(knots: readonly Point[]): (x: number) => number {
  const n = knots.length;
  const d = knots.slice(1).map(([x, y], i) => (y - knots[i]![1]) / (x - knots[i]![0]));
  const m = knots.map((_, i) => {
    const [a, b] = [d[i - 1] ?? 0, d[i] ?? 0];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  return (x) => {
    const i = clamp(knots.findIndex((k) => k[0] > x) - 1, 0, n - 2);
    const at = x >= knots[n - 1]![0] ? n - 2 : i;
    const [[x0, y0], [x1, y1]] = [knots[at]!, knots[at + 1]!];
    const h = x1 - x0;
    const t = clamp((x - x0) / h);
    const [t2, t3] = [t * t, t * t * t];
    return (
      (2 * t3 - 3 * t2 + 1) * y0 +
      (t3 - 2 * t2 + t) * h * m[at]! +
      (3 * t2 - 2 * t3) * y1 +
      (t3 - t2) * h * m[at + 1]!
    );
  };
}
const outline = through(KNOTS);
/** The outline as it is drawn, at every so many pixels. */
export const EVERY = 2;
export const COLUMNS = Array.from(
  { length: Math.floor((RIGHT - LEFT) / EVERY) + 1 },
  (_, i) => LEFT + i * EVERY,
);
export const HEIGHTS = COLUMNS.map((x) => outline(sizeAt(x)));
/** A softer one, for the lines that run inside the mountain. */
export const SOFT = HEIGHTS.map((_, i) => {
  let [sum, n] = [0, 0];
  for (let k = -5; k <= 5; k++) {
    const h = HEIGHTS[i + k];
    if (h !== undefined) [sum, n] = [sum + h, n + 1];
  }
  return sum / n;
});
export const heightAt = (x: number): number =>
  HEIGHTS[Math.round(clamp((x - LEFT) / EVERY, 0, COLUMNS.length - 1))]!;

/** How high the mountain has grown at a date: nothing was more organised than this yet. */
const GROWN: readonly Point[] = [
  [4.7, 5],
  [5.15, 4],
  [5.75, 4],
  [6.15, 3],
  [8.6, 3],
  [9.15, 2],
  [9.7, 1],
];
export const grownAt = (ago: number): number => {
  const deep = deepOf(ago);
  if (deep <= GROWN[0]![0]) return BANDS;
  for (let i = 1; i < GROWN.length; i++) {
    const [[a, u], [b, v]] = [GROWN[i - 1]!, GROWN[i]!];
    if (deep <= b) return mix(u, v, (deep - a) / (b - a));
  }
  return 1;
};
/** How far light had come since the beginning, as a power of ten of a metre. Nothing beyond it could be known. */
export const horizonAt = (ago: number): number => {
  const age = Math.max(1e-13, 1.3787e10 - ago);
  // space has grown since, so today it is three times as far as light goes in that time
  return clamp(Math.log10(age * 9.46e15 * mix(2, 3.3, clamp(age / 1.3787e10))), SMALLEST + 4, LARGEST);
};

/** Between two rectangles, by the same share of size in every moment, so that it feels like coming closer. */
export function between(a: Rect, b: Rect, t: number): Rect {
  const one = (p: number, l: number, q: number, m: number): Point => {
    if (Math.abs(l - m) < 0.5) return [mix(p, q, t), mix(l, m, t)];
    const s = l * (m / l) ** t;
    return [p + ((q - p) * (s - l)) / (m - l), s];
  };
  const [x, w] = one(a[0], a[2], b[0], b[2]);
  const [y, h] = one(a[1], a[3], b[1], b[3]);
  return [x, y, w, h];
}
/** Where a point goes when one rectangle becomes another. */
export const carried = (from: Rect, to: Rect, [x, y]: Point): Point => [
  to[0] + ((x - from[0]) / from[2]) * to[2],
  to[1] + ((y - from[1]) / from[3]) * to[3],
];
export const inside = ([x, y, w, h]: Rect, [u, v]: Point): Point => [x + u * w, y + v * h];

/** The sky over the summit is the mind, and mathematics is a map inside it. */
export const SKY: Rect = [27, 24, 292, 57];
/** Where the map of mathematics lies in the mind, as parts of it: when it is the sky, and when it fills the frame. */
const FAR: Rect = [0.034, 0.36, 0.41, 0.52];
export const NEAR: Rect = [0.32, 0.17, 0.42, 0.31];
export interface Places {
  /** Where the sky has gone to. The physical world is carried with it. */
  readonly mind: Rect;
  readonly maths: Rect;
}
/** Where each world is when the reader is `deep` in: 0 is the physical world, 1 the mind and 2 mathematics. */
export function placesAt(deep: number): Places {
  const a = clamp(deep);
  const b = clamp(deep - 1);
  const first = between(SKY, FRAME, a);
  const part = FAR.map((v, i) => mix(v, NEAR[i]!, a)) as unknown as Rect;
  const maths: Rect = [...inside(first, [part[0], part[1]]), part[2] * first[2], part[3] * first[3]];
  if (!b) return { mind: first, maths };
  const to = between(maths, FRAME, b);
  const [w, h] = [to[2] / NEAR[2], to[3] / NEAR[3]];
  return { mind: [to[0] - NEAR[0] * w, to[1] - NEAR[1] * h, w, h], maths: to };
}
