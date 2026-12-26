/** It is covered in short hairs, which are seen only from close to. */
import { ease, seeded, TAU } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';
import { BODY } from './shape.ts';

export type Hair = readonly [root: Dot, tip: Dot];

/** Where the light comes from, which on the page is the upper left. */
const LIGHT: Dot = [-0.96, -0.28];

/** All of them point back. */
const hair = ([x, y]: Dot, out: Dot, long: number): Hair => [
  [x, y],
  [x + long * out[0], y + long * (0.75 + out[1])],
];

/** Those that stand out from the edge of it. */
export const EDGE: readonly Hair[] = (() => {
  const chance = seeded(4);
  return BODY.flatMap(([cy, rx, ry]) => {
    const count = Math.round((TAU * Math.sqrt((rx * rx + ry * ry) / 2)) / 0.014);
    return Array.from({ length: count }, (_, i): Hair => {
      const a = ((i + 0.6 * chance()) / count) * TAU;
      const [x, y] = [Math.cos(a), Math.sin(a)];
      return hair([rx * x, cy + ry * y], [0.8 * x, 0.6 * y], 0.007 + 0.005 * chance());
    });
  });
})();

/** Those that catch the light on it. They are the lighter side of something that is black. */
export const LIT: readonly Hair[] = (() => {
  const chance = seeded(9);
  return BODY.flatMap(([cy, rx, ry]) => {
    const count = Math.round((Math.PI * rx * ry) / 0.0105 ** 2);
    return Array.from({ length: count }, (_, i): Hair => {
      // as close to each other everywhere, as the seeds of a sunflower are
      const [a, far] = [2.39996 * i, 0.94 * Math.sqrt((i + chance()) / count)];
      const [x, y] = [far * Math.cos(a), far * Math.sin(a)];
      const light = ease(x * LIGHT[0] + y * LIGHT[1], 0.05, 0.9);
      return hair([rx * x, cy + ry * y], [0.35 * x, 0], light < chance() ? 0 : 0.005 + 0.007 * light);
    }).filter(([root, tip]) => root[1] !== tip[1]);
  });
})();
