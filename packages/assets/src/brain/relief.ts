import type { Sheet } from '@hkp/engine';
import { nth } from '../_shared/coming.ts';
import type { Dot } from '../_shared/marks.ts';

/** How wide the shaded side of a fold is where it is widest. */
const WIDE = 0.034;

/** A fold, and how far its shaded side reaches from each of its points. */
export interface Slope {
  readonly line: readonly Dot[];
  readonly reach: readonly Dot[];
}

/** The side of a fold that is away from the light, which comes from the upper left. It is narrow at both ends. */
export function slope(line: readonly Dot[]): Slope {
  const along = [0];
  for (let i = 1; i < line.length; i++) {
    along.push(along[i - 1]! + Math.hypot(line[i]![0] - line[i - 1]![0], line[i]![1] - line[i - 1]![1]));
  }
  const reach = line.map((_, i): Dot => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const [x, y] = [b[0] - a[0], b[1] - a[1]];
    const facing = (x - y) / (Math.hypot(x, y) * Math.SQRT2 || 1);
    const wide = WIDE * Math.sin((Math.PI * along[i]!) / along.at(-1)!) ** 0.5 * Math.abs(facing) ** 0.7;
    const side = (Math.sign(facing) * wide) / (Math.hypot(x, y) || 1);
    return [-y * side, x * side];
  });
  return { line, reach };
}

const middle = (line: readonly Dot[]): number => line.reduce((sum, [x, y]) => sum + x + y, 0) / line.length;

/** In the order they come in, from the lower right, which is in the shade, to the upper left. */
export const fromTheShade = (all: readonly Slope[]): Slope[] =>
  [...all].sort((a, b) => middle(b.line) - middle(a.line));

/** The shaded sides, one after another while `much` goes from 0 to 1. All go round the same way, so that they add up. */
export function slopes(to: Sheet, all: readonly Slope[], much: number): void {
  all.forEach(({ line, reach }, order) => {
    const far = nth(much, order, all.length, 4);
    if (far === 0) return;
    const there = line.map(([x, y], i): Dot => [x + reach[i]![0] * far, y + reach[i]![1] * far]);
    const round = [...line, ...there.reverse()];
    const area = round.reduce((sum, [x, y], i) => {
      const [nx, ny] = round[(i + 1) % round.length]!;
      return sum + x * ny - nx * y;
    }, 0);
    if (area < 0) round.reverse();
    round.forEach(([x, y], i) => {
      if (i === 0) to.moveTo(x, y);
      else to.lineTo(x, y);
    });
    to.closePath();
  });
}
