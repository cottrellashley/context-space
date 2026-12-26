import type { Pen, View } from '@hkp/engine';
import { drop } from '../_shared/coming.ts';
import { type Dot, pairs, poly, solid } from '../_shared/marks.ts';

const EDGE = pairs([
  -0.6, 0.33, -0.655, 0.06, -0.44, -0.23, -0.1, -0.37, 0.27, -0.33, 0.53, -0.1, 0.665, 0.17, 0.55, 0.36, 0.06,
  0.405, -0.38, 0.39,
]);
/** The corners of the face that is turned to the eye. */
const [A, B, C, D] = pairs([-0.2, -0.11, 0.21, -0.13, 0.15, 0.16, -0.3, 0.15]) as [Dot, Dot, Dot, Dot];
const at = (i: number): Dot => EDGE[i]!;

export function draw(pen: Pen, { presence }: View): void {
  drop(pen, presence, () => {
    const edge = (to: Parameters<typeof poly>[0]) => poly(to, EDGE);
    solid(pen, edge, 'matter');
    pen.within(edge, () => {
      const faces: [points: Dot[], angle: number, gap: number, weight: number, strength: number][] = [
        [[B, at(5), at(6), at(7), C], 1.05, 0.04, 0.6, 0.9],
        [[D, C, at(7), at(8), at(9), at(0)], 0.1, 0.044, 0.55, 0.75],
        [[A, B, C, D], -0.95, 0.075, 0.45, 0.55],
        [[at(4), at(5), B], 1.05, 0.062, 0.5, 0.7],
      ];
      for (const [points, angle, gap, weight, strength] of faces) {
        pen.hatch((to) => poly(to, points), { angle, gap, weight, strength });
      }
      const ridges = [
        [at(2), A, B, at(4)],
        [at(3), A, D, at(0)],
        [B, C, D],
        [B, at(5)],
        [C, at(7)],
        [at(1), D],
      ];
      pen.ink(
        (to) => {
          for (const ridge of ridges) poly(to, ridge, false);
        },
        { weight: 0.75 },
      );
    });
    pen.ink(edge, { weight: 1.2 });
  });
}
