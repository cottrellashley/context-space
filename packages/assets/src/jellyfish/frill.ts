import type { Pen } from '@hkp/engine';
import { type Dot, poly, solid } from '../_shared/marks.ts';

const STEPS = 130;

/**
 * A band that hangs along a line, and whose edges are far longer than it is, so that they lie in folds. It is so wide
 * to each side where it begins, and comes to a point. `turn` is how far the folds have moved along.
 */
export function frill(pen: Pen, line: (u: number) => Dot, wide: number, turn: number): void {
  const edges = [-1, 1].map((side) => {
    /** The folds are not all of a size, and they are smaller where the band is narrow. */
    const fold = (u: number): number => 22 * u + 12 * u * u + 0.9 * Math.sin(9 * u + 2 * side) + side + turn;
    const at = (u: number, out: number): Dot => {
      const [x, y] = line(u);
      return [x + side * wide * out * (1 - u) ** 0.6, y];
    };
    const outline: Dot[] = [];
    const creases: Dot[][] = [];
    for (let i = 0; i <= STEPS; i++) {
      const u = i / STEPS;
      const lobe = Math.sin(fold(u));
      outline.push(at(u, 0.5 + 0.5 * Math.abs(lobe) ** 0.8));
      const next = Math.sin(fold(u + 1 / STEPS));
      // where two folds meet, a crease goes in and up
      if (lobe * next <= 0 && u > 0.03 && u < 0.93) creases.push([at(u, 0.5), at(u - 0.03, 0.12)]);
    }
    return { outline, creases };
  });
  const [left, right] = edges;
  const whole = [...left!.outline, ...right!.outline.slice().reverse()];
  solid(pen, (to) => poly(to, whole), 'life', 0.006);
  const lines = (all: readonly Dot[][], weight: number): void =>
    pen.ink((to) => all.forEach((points) => void poly(to, points, false)), { weight });
  lines(
    edges.map(({ outline }) => outline),
    0.7,
  );
  lines(
    edges.flatMap(({ creases }) => creases),
    0.5,
  );
}
