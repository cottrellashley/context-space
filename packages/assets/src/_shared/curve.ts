import type { Sheet } from '@hkp/engine';
import { type Dot, flow } from './marks.ts';

/** Into how many short straight pieces each stretch between two points is cut. */
const PIECES = 8;

/**
 * The points of the line that `flow` draws through a few of them, close enough together to be joined by straight
 * lines. `between` can take a part of it, and that part lies exactly on the whole. A line that ends where it began is
 * a ring, and has no corner there.
 */
export function curve(points: readonly Dot[]): Dot[] {
  const [first, last] = [points[0]!, points.at(-1)!];
  const ring = points.length > 2 && first[0] === last[0] && first[1] === last[1];
  const all: Dot[] = [];
  const sheet: Pick<Sheet, 'moveTo' | 'bezierCurveTo' | 'closePath'> = {
    moveTo: (x, y) => all.push([x, y]),
    bezierCurveTo(ax, ay, bx, by, x, y) {
      const [fx, fy] = all.at(-1)!;
      for (let i = 1; i <= PIECES; i++) {
        const u = i / PIECES;
        const v = 1 - u;
        const [a, b, c, d] = [v ** 3, 3 * v * v * u, 3 * v * u * u, u ** 3];
        all.push([a * fx + b * ax + c * bx + d * x, a * fy + b * ay + c * by + d * y]);
      }
    },
    closePath() {},
  };
  flow(sheet as Sheet, ring ? points.slice(0, -1) : points, ring);
  return all;
}
