/** What a blow leaves in a stone, and what one sees of it only from close to. */
import type { Trace } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';

const middle = ([ax, ay]: Dot, [bx, by]: Dot): Dot => [(ax + bx) / 2, (ay + by) / 2];

/** How far out from the blow each ripple is, and how much of its way round it can be seen. */
const RIPPLES = [
  { far: 0.24, seen: 0.3 },
  { far: 0.37, seen: 0.62 },
  { far: 0.46, seen: 0.36 },
  { far: 0.6, seen: 0.7 },
  { far: 0.71, seen: 0.44 },
  { far: 0.86, seen: 0.58 },
];

/**
 * A blow on the edge sends ripples through the stone, as a stone does in water, and they stay in the hollow. `lower` and
 * `upper` are the lines from the edge to the ridge that the hollow lies between, on the left side of the axe. The
 * ripples are seen where it turns up again at its lower side, and `open` is how far they have come from there.
 */
export const ripples =
  (lower: readonly Dot[], upper: readonly Dot[], open: number): Trace =>
  (to) => {
    const [x, y] = middle(lower[0]!, upper[0]!);
    const angle = ([px, py]: Dot): number => Math.atan2(py - y, px - x);
    const [below, above] = [lower.at(-1)!, upper.at(-1)!];
    const ridge = middle(below, above);
    // a hollow that comes to a point at the ridge is as wide as this in between
    const half = 1.25 * Math.max((angle(below) - angle(above)) / 2, 0.5);
    const start = angle(ridge) + half;
    for (const { far, seen } of RIPPLES) {
      const radius = far * Math.hypot(ridge[0] - x, ridge[1] - y);
      to.moveTo(x + radius * Math.cos(start), y + radius * Math.sin(start));
      to.arc(x, y, radius, start, start - 1.8 * half * seen * open, true);
    }
  };

/**
 * Small pieces that were struck off afterwards, to make the edge sharp: on which side, between which parts of it, and how
 * deep. There are more of them near the point.
 */
const AFTERWARDS = [
  { side: 0, from: 0.3, until: 0.62, deep: 0.02 },
  { side: 0, from: 0.62, until: 1, deep: 0.03 },
  { side: 1, from: 0.04, until: 0.36, deep: 0.036 },
  { side: 1, from: 0.36, until: 0.55, deep: 0.02 },
  { side: 1, from: 0.55, until: 0.93, deep: 0.042 },
  { side: 2, from: 0.12, until: 0.42, deep: 0.036 },
  { side: 2, from: 0.42, until: 0.58, deep: 0.018 },
  { side: 3, from: 0.2, until: 0.5, deep: 0.03 },
  { side: 7, from: 0.4, until: 0.66, deep: 0.026 },
  { side: 8, from: 0.1, until: 0.3, deep: 0.024 },
  { side: 8, from: 0.3, until: 0.62, deep: 0.036 },
  { side: 9, from: 0.22, until: 0.5, deep: 0.034 },
  { side: 9, from: 0.5, until: 0.66, deep: 0.018 },
  { side: 10, from: 0, until: 0.34, deep: 0.024 },
];

/** The hollows that those pieces left all along the edge. They grow from the edge towards the ridge. */
export const trimmed =
  (edge: readonly Dot[], open: (side: number) => number): Trace =>
  (to) => {
    for (const { side, from, until, deep } of AFTERWARDS) {
      if (open(side) === 0) continue;
      const [a, b] = [edge[side]!, edge[(side + 1) % edge.length]!];
      const [x, y] = [b[0] - a[0], b[1] - a[1]];
      const inward = (1.33 * deep * open(side)) / Math.hypot(x, y);
      const at = (along: number, far: number): Dot => [
        a[0] + x * along - y * far,
        a[1] + y * along + x * far,
      ];
      const wide = until - from;
      to.moveTo(...at(from, 0));
      to.bezierCurveTo(...at(from + 0.02 * wide, inward), ...at(until - 0.3 * wide, inward), ...at(until, 0));
    }
  };
