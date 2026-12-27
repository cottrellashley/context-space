import { Maker, type Piece, type Tint, type Vec } from '@hkp/solid';
import { roll } from '../levels/chance.ts';
import type { Form } from './form.ts';

/** Layers cut across, one beside the other, as in a piece of wood or a mat of microbes. They run across the page. */
export interface Bands {
  /** One after the other from the reader's one, and how thick each is. Then they begin again. */
  readonly layers: readonly {
    readonly tint: Tint;
    readonly thick: number;
    /** How far it stands out of the face. */
    readonly high?: number;
    /** The lines in it run along it, or across it. */
    readonly lines?: 'along' | 'across';
  }[];
  /** How much they wave, against their thickness, and over how long a way. */
  readonly wave: number;
  readonly long: number;
  /** How much their thickness differs from one time to the next, from 0 to 1. */
  readonly uneven?: number;
}
const HALF = 40;
/** In so many pieces a band is cut near the middle, and in so many further off. */
const [NEAR, FAR] = [120, 36];

export const bands =
  (how: Bands): Form =>
  ({ id, seed }) => {
    const n = how.layers.length;
    const makers = how.layers.map(() => new Maker());
    const bend = (x: number, y: number): number => {
      let s = 0;
      for (let k = 0; k < 4; k++)
        s +=
          (0.6 / (k + 1)) *
          Math.sin((x / how.long) * (1 + 1.1 * k) + 0.25 * y + 6.3 * roll(k, seed, 1)) *
          how.wave;
      return s;
    };
    const flat = bend(0, 0);
    const x = (c: number, cols: number): number => {
      const u = (c / cols) * 2 - 1;
      return Math.sign(u) * HALF * (0.25 * Math.abs(u) + 0.75 * u * u);
    };
    // from the middle of the reader's layer up, and then down
    const lay = (from: number, step: 1 | -1): void => {
      let y = from;
      for (let i = step > 0 ? 0 : -1; Math.abs(y) < HALF; i += step) {
        const k = ((i % n) + n) % n;
        const { thick, high = 0, lines } = how.layers[k]!;
        const wide = thick * (i ? 1 + (how.uneven ?? 0.3) * (roll(i, seed, 2) - 0.5) * 2 : 1);
        const [low, top] = step > 0 ? [y, y + wide] : [y - wide, y];
        y = step > 0 ? top : low;
        const m = makers[k]!;
        const z = i ? high : Math.max(0.04, high);
        const cols = Math.min(Math.abs(low), Math.abs(top)) < 5 ? NEAR : FAR;
        const lower = (j: number): boolean => (how.layers[(((i + j) % n) + n) % n]!.high ?? 0) < z;
        const sides = (
          [
            [low, -1],
            [top, 1],
          ] as const
        ).filter(([, out]) => lower(out));
        const at = (u: number, v: number, w: number): Vec => [u, v + bend(u, v) - flat, w];
        m.sheet(1, cols, (row, c) => {
          const p = at(x(c, cols), row ? top : low, z);
          const cut = lines === 'across' ? ([p[0] * 1.2, p[1]] as const) : ([p[1] * 1.2, p[0]] as const);
          m.corner(p, UP, UP, cut, row ? [wide, 0, 9] : [0, wide, 9]);
        });
        // its sides, where it stands higher than the next
        for (const [v, out] of sides)
          m.sheet(1, cols, (row, c) => {
            const p = at(x(out < 0 ? c : cols - c, cols), v, row ? z : z - 0.6);
            m.corner(p, [0, out, 0], [0, out, 0], [p[2] * 3, p[0]]);
          });
      }
    };
    const half = how.layers[0]!.thick / 2;
    lay(-half, 1);
    lay(-half, -1);
    const shapes = makers.map((m, k) => m.shape(`${id}/${k}`));
    return () =>
      shapes.map((shape, k): Piece => ({ shape, wash: how.layers[k]!.tint, outline: 0, fine: 0.6 }));
  };
const UP: Vec = [0, 0, 1];
