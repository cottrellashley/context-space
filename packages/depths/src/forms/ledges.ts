import { Maker, type Piece, type Tint, type Vec } from '@hkp/solid';
import { grows, roll } from '../levels/chance.ts';
import type { Form } from './form.ts';

/** Sheets that lie on one another, each broken off a little further back than the one below it. */
export interface Ledges {
  /** The colour of each sheet from the top, and then again from the first. */
  readonly tints: readonly Tint[];
  /** How thick a sheet is, against the size of the thing. */
  readonly thick: number;
  /** How far one reaches beyond the one above it. */
  readonly step: number;
  /** How the broken edge goes: as it likes, or in six-sided flakes. */
  readonly edge: 'free' | 'six';
  /** The threads in each sheet run at another slant than in the one above it, by so much. */
  readonly slant?: number;
}
const [COUNT, HALF, ROWS] = [14, 34, 150];

export const ledges =
  (how: Ledges): Form =>
  ({ id, seed }) => {
    const wave = (k: number, y: number): number => {
      if (how.edge === 'six') {
        // the sides of a flake meet at a third of a turn
        let x = 0;
        for (const [n, size] of [3.1, 1.3, 0.55].entries()) {
          const u = (((y / size + roll(k, n, seed) * 2) % 2) + 2) % 2;
          x += (Math.abs(u - 1) - 0.5) * size * 0.577 * 1.2 * (0.6 + 0.6 * roll(k, n, seed + 1));
        }
        return x;
      }
      let x = 0;
      for (let n = 0; n < 5; n++)
        x +=
          (0.5 / (n + 1)) *
          Math.sin(y * (0.35 + 0.8 * n + 0.4 * roll(k, n, seed)) + 6.3 * roll(k, n, seed + 1));
      return x * how.step * 1.3;
    };
    const shapes = Array.from({ length: COUNT }, (_, i) => {
      // some lie over the one that the reader goes into, and most under it
      const k = i - 4;
      const m = new Maker();
      const top = how.thick * (0.5 - k);
      const edge = (y: number): number =>
        0.42 + k * how.step * (1 + 0.3 * Math.sin(k * 2.1)) + wave(k, y) - (k ? 0 : wave(0, 0));
      const a = (how.slant ?? 0) * k + 0.5;
      const cut = (p: Vec): readonly [number, number] => [
        p[0] * Math.sin(a) + p[1] * Math.cos(a),
        p[0] * Math.cos(a) - p[1] * Math.sin(a),
      ];
      const up: Vec = [0, 0, 1];
      const y = (r: number): number => {
        // the rows are close together where the reader goes
        const u = (r / ROWS) * 2 - 1;
        return Math.sign(u) * HALF * (0.18 * Math.abs(u) + 0.82 * Math.abs(u) ** 2.6);
      };
      for (let r = 0; r < ROWS; r++) {
        const [y0, y1] = [y(r), y(r + 1)];
        const [e0, e1] = [edge(y0), edge(y1)];
        const far = k * how.step - HALF * 1.6;
        const q: readonly Vec[] = [
          [far, y0, top],
          [e0, y0, top],
          [e1, y1, top],
          [far, y1, top],
        ];
        for (const n of [0, 1, 2, 0, 2, 3]) {
          const p = q[n]!;
          m.corner(p, up, up, cut(p), [n === 1 || n === 2 ? 0 : 9, 9, 9]);
        }
        const l = Math.hypot(e1 - e0, y1 - y0) || 1;
        const out: Vec = [(y1 - y0) / l, -(e1 - e0) / l, 0];
        const w: readonly Vec[] = [
          [e0, y0, top - how.thick],
          [e1, y1, top - how.thick],
          [e1, y1, top],
          [e0, y0, top],
        ];
        for (const n of [0, 1, 2, 0, 2, 3]) {
          const p = w[n]!;
          m.corner(p, out, out, [p[2] * 3, p[1]], [n < 2 ? 0 : 1, n < 2 ? 1 : 0, 9]);
        }
      }
      return m.shape(`${id}/${i}`);
    });
    return ({ tall }) => {
      // the sheets that lie over the reader's one go first
      const over = grows(1.2, 2.6, tall);
      return shapes.flatMap((shape, i): Piece[] =>
        i < 4 && over < 0.05
          ? []
          : [{ shape, wash: how.tints[i % how.tints.length]!, outline: 0, fine: Math.min(1, how.thick * 3) }],
      );
    };
  };
