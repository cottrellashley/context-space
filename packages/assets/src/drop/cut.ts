/**
 * The cut into the drop. From its outline to a wavy line a little further in it is drawn as it is, some millimetres
 * across. Within that line it is drawn at the size of its molecules. Draughtsmen break a drawing with such a line where
 * they leave a distance out.
 */
import { mix, TAU } from '@hkp/engine';
import { ACROSS, halfAt, SIDE, SKIN, type Spot } from './shape.ts';

const POINTS = 300;

/** A hand's line, not a machine's: two waves that do not keep step, each a whole number of times round. */
const wave = (round: number): number =>
  0.0046 * Math.sin(27 * TAU * round) + 0.003 * Math.sin(44 * TAU * round + 1);

const next = (points: readonly Spot[], i: number): Spot => points[(i + points.length) % points.length]!;

/** The outline, moved inwards by the thickness of the skin and closed at the top, with the corners rounded. */
function inset(): Spot[] {
  const right: Spot[] = [];
  for (let i = 0; i < SIDE.length; i++) {
    const [x, y] = SIDE[i]!;
    const lean = (halfAt(y + 0.004) - halfAt(y - 0.004)) / 0.008;
    // at the lowest point the outline is flat, and further in is straight up
    const [across, down] = i === 0 ? [0, 1] : [1 / Math.hypot(1, lean), -lean / Math.hypot(1, lean)];
    const [u, v] = [x - across * SKIN, y - down * SKIN];
    if (u >= 0 && v > ACROSS && v < (right.at(-1)?.[1] ?? 1)) right.push([u, v]);
  }
  const [corner] = right.at(-1)!;
  const across = Array.from({ length: 15 }, (_, i): Spot => [mix(corner, -corner, (i + 1) / 16), ACROSS]);
  let points: Spot[] = [...right, ...across, ...[...right].reverse().map(([x, y]): Spot => [-x, y])];
  for (let i = 0; i < 6; i++) {
    points = points.map(([x, y], j) => {
      const [a, b] = [next(points, j - 1), next(points, j + 1)];
      return [(a[0] + 2 * x + b[0]) / 4, (a[1] + 2 * y + b[1]) / 4];
    });
  }
  return points;
}

/** The same line, with its points as far from each other all the way round. */
function even(points: readonly Spot[]): Spot[] {
  const lengths = points.map(([x, y], i) =>
    Math.hypot(next(points, i + 1)[0] - x, next(points, i + 1)[1] - y),
  );
  const apart = lengths.reduce((sum, v) => sum + v, 0) / POINTS;
  const list: Spot[] = [];
  let left = 0;
  points.forEach(([x, y], i) => {
    const [u, v] = next(points, i + 1);
    for (; left < lengths[i]! && list.length < POINTS; left += apart) {
      list.push([mix(x, u, left / lengths[i]!), mix(y, v, left / lengths[i]!)]);
    }
    left -= lengths[i]!;
  });
  return list;
}

export const CUT: readonly Spot[] = (() => {
  const line = even(inset());
  return line.map(([x, y], i) => {
    const [a, b] = [next(line, i - 1), next(line, i + 1)];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const by = wave(i / line.length);
    return [x + ((b[1] - a[1]) / long) * by, y - ((b[0] - a[0]) / long) * by];
  });
})();
