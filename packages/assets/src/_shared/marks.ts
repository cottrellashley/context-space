/** Shapes that many drawings are made of. */
import { clamp, mix, type Pen, type Sheet, TAU, type Tone, type Trace } from '@hkp/engine';

export type Dot = readonly [x: number, y: number];

/** Straight lines through the points. */
export function poly(to: Sheet, points: readonly Dot[], close = true): void {
  points.forEach(([x, y], i) => {
    if (i === 0) to.moveTo(x, y);
    else to.lineTo(x, y);
  });
  if (close) to.closePath();
}

/** A smooth curve through the points. */
export function flow(to: Sheet, points: readonly Dot[], close = false): void {
  const n = points.length;
  const at = (i: number): Dot => points[close ? (i + n) % n : clamp(i, 0, n - 1)]!;
  to.moveTo(at(0)[0], at(0)[1]);
  for (let i = 0; i < (close ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    to.bezierCurveTo(
      b[0] + (c[0] - a[0]) / 6,
      b[1] + (c[1] - a[1]) / 6,
      c[0] - (d[0] - b[0]) / 6,
      c[1] - (d[1] - b[1]) / 6,
      c[0],
      c[1],
    );
  }
  if (close) to.closePath();
}

/** x, y, x, y… as points. */
export const pairs = (list: readonly number[]): Dot[] =>
  Array.from({ length: list.length >> 1 }, (_, i) => [list[2 * i]!, list[2 * i + 1]!]);

/** The right side of a shape from the top down, and then its left side, which is the same turned over. */
export const mirror = (right: readonly Dot[]): Dot[] => [
  ...right,
  ...[...right].reverse().map(([x, y]): Dot => [-x, y]),
];

/** A disc, as a trace of its own that can follow others in one path. */
export const disc =
  (x: number, y: number, radius: number): Trace =>
  (to) => {
    to.moveTo(x + radius, y);
    to.arc(x, y, radius, 0, TAU);
  };

/** Everything but a disc. Hatched inside a round thing, it is the side of it that is in the shade. */
export const shade =
  (x: number, y: number, radius: number): Trace =>
  (to) => {
    to.rect(-1, -1, 2, 2);
    to.moveTo(x + radius, y);
    to.arc(x, y, radius, 0, TAU, true);
  };

/** A shape in paper, so that what is behind it does not show, and then its wash if it has one. */
export function solid(pen: Pen, shape: Trace, tone?: Tone | (string & {}), shift?: number): void {
  pen.clear(shape);
  if (tone) pen.wash(shape, tone, shift === undefined ? {} : { shift });
}

/** The part of a line between two fractions of its length. */
export function between(points: readonly Dot[], from: number, to: number): Dot[] {
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    along.push(along[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const length = along.at(-1)!;
  const [start, end] = [clamp(from) * length, clamp(to) * length];
  if (end - start < 1e-9) return [];
  const at = (d: number): Dot => {
    let i = 1;
    while (i < points.length - 1 && along[i]! < d) i++;
    const [a, b] = [points[i - 1]!, points[i]!];
    const u = (d - along[i - 1]!) / (along[i]! - along[i - 1]! || 1);
    return [mix(a[0], b[0], u), mix(a[1], b[1], u)];
  };
  return [at(start), ...points.filter((_, i) => along[i]! > start && along[i]! < end), at(end)];
}

/** A point of space, turned by a about the upright axis and then by b towards the eye. */
export function turned(
  [x, y, z]: readonly [number, number, number],
  a: number,
  b: number,
): [x: number, y: number, z: number] {
  const across = x * Math.cos(a) + z * Math.sin(a);
  const deep = z * Math.cos(a) - x * Math.sin(a);
  return [across, y * Math.cos(b) - deep * Math.sin(b), y * Math.sin(b) + deep * Math.cos(b)];
}
