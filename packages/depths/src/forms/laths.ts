import { Maker, type Piece, type Tint, type Vec } from '@hkp/solid';
import { type Copy, many } from '../levels/build.ts';
import { grows, roll } from '../levels/chance.ts';
import { chosen, type Form, type Tints } from './form.ts';
import { sight } from './tiles.ts';

/** Long flat crystals that lie as they grew, some through others, and stand a little out of what is round them. */
export interface Laths {
  readonly tints: Tints;
  /** How long they are against their width, at least and at most. */
  readonly long: readonly [number, number];
  /** So many for a piece of the face that is as wide and as tall as one is wide. */
  readonly many: number;
}
const [ACROSS, SHAPES] = [20, 4];

export const laths =
  (how: Laths): Form =>
  ({ id, seed }) => {
    const longs = Array.from(
      { length: SHAPES },
      (_, k) => how.long[0] + ((how.long[1] - how.long[0]) * (k + 0.5)) / SHAPES,
    );
    const shapes = longs.map((l, k) => new Maker().block([0, 0, 0], [l / 2, 0.5, 0.72]).shape(`${id}/${k}`));
    const sets: Copy[][] = Array.from({ length: SHAPES * how.tints.length }, () => []);
    const all = Math.round((2 * ACROSS) ** 2 * how.many);
    for (let i = 0; i < all; i++) {
      const size = 0.45 + 0.75 * roll(i, seed, 1) ** 2;
      const at: Vec = [
        (roll(i, seed, 2) * 2 - 1) * ACROSS,
        (roll(i, seed, 3) * 2 - 1) * ACROSS,
        0.8 - size * 0.55 - 0.18 * roll(i, seed, 4),
      ];
      const shape = Math.floor(roll(i, seed, 5) * SHAPES);
      // none of them lies over the reader's one
      if (Math.hypot(at[0], at[1]) < 0.7 + 0.35 * size * longs[shape]!) continue;
      const a = roll(i, seed, 6) * Math.PI;
      const tip = (roll(i, seed, 7) - 0.5) * 0.16;
      sets[chosen(how.tints, roll(i, seed, 8)) * SHAPES + shape]!.push({
        at,
        size,
        spin: [
          tip * Math.cos(a / 2),
          tip * Math.sin(a / 2),
          Math.sin(a / 2) * Math.cos(tip),
          Math.cos(a / 2) * Math.cos(tip),
        ],
      });
    }
    const lots = sets.map((copies, n) => {
      copies.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
      return {
        far: copies.map((c) => Math.hypot(...c.at)),
        data: many(`${id}/${n}`, copies),
        wash: how.tints[Math.floor(n / SHAPES)]![0],
        shape: shapes[n % SHAPES]!,
      };
    });
    const own: Tint = how.tints[0]![0];
    return (seen) => {
      const reach = sight(seen, 2) + how.long[1] * 0.5;
      const open = grows(1.6, 0.6, seen.tall);
      const pieces: Piece[] = lots.flatMap(({ far, data, wash, shape }) => {
        const beyond = far.findIndex((r) => r > reach);
        const count = beyond < 0 ? far.length : beyond;
        return count ? [{ shape, wash, many: { ...data, count }, outline: 0.8, fine: 0.8 }] : [];
      });
      pieces.push({
        ...{ shape: shapes[SHAPES - 1]!, wash: own, skin: open ? 'glass' : 'plain' },
        turn: LYING,
        ...{ how: [open * 1.5, 1, 0, 0], outline: Math.max(0, 0.8 - open * 3) },
      } as Piece);
      return pieces;
    };
  };
const [C, S] = [Math.cos(0.6), Math.sin(0.6)];
const LYING = [C, -S, 0, S, C, 0, 0, 0, 1] as const;
