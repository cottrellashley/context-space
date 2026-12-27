import { Maker, type Piece, type Shape, type Tint, times, type Vec } from '@hkp/solid';
import { type Copy, many } from '../levels/build.ts';
import { grows, roll } from '../levels/chance.ts';
import type { Form } from './form.ts';
import { sight } from './tiles.ts';

/** A crystal as the blocks that it is made of, each a copy of the one beside it, with the steps where it stopped growing. */
export interface Blocks {
  /** Six-sided, or a box with these three sides against its width. */
  readonly block: 'six' | Vec;
  readonly wash: Tint;
}
const ACROSS = 30;
/** Which of the ledges the reader comes to. */
const READERS = 2;

const six = (): Shape => {
  const ring = (z: number): Vec[] =>
    Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6 + 1 / 12) * 2 * Math.PI;
      return [Math.cos(a) * 0.577, Math.sin(a) * 0.577, z];
    });
  const [top, low] = [ring(0.5), ring(-0.5)];
  const m = new Maker();
  const flat: [Vec, Vec] = [
    [0.8, 0.6, 0],
    [-0.6, 0.8, 0],
  ];
  const side: [Vec, Vec] = [
    [0, 0, 1],
    [0.8, 0.6, 0],
  ];
  m.face(top, [0, 0, 0], flat);
  m.face([...low].reverse(), [0, 0, 0], flat);
  top.forEach((p, i) => {
    const q = top[(i + 1) % 6]!;
    m.face([low[i]!, low[(i + 1) % 6]!, q, p], [0, 0, 0], side);
  });
  return m.shape('depths/blocks/six');
};
const box = (half: Vec): Shape =>
  new Maker().block([0, 0, 0], half).shape(`depths/blocks/${half.map((x) => x.toFixed(3)).join('/')}`);

export const blocks =
  ({ block, wash }: Blocks): Form =>
  ({ id, seed }) => {
    const hex = block === 'six';
    const size: Vec = hex ? [1, Math.sqrt(3) / 2, 1] : block;
    const shape = hex ? six() : box(times(size, 0.5));
    // the ledges run across the face, and each has kinks where the next blocks would have come to lie
    const ledges = [-13, -7, 0.6, 5.5, 11, 18].map((at, k) => ({
      at,
      tip: 0.5 * (roll(k, seed, 1) - 0.5),
      k,
    }));
    const wave = (i: number, k: number): number =>
      1.6 * Math.sin(i * 0.31 + 6.3 * roll(k, seed, 2)) + 1.1 * Math.sin(i * 0.83 + k);
    const high = (i: number, j: number): number => {
      let h = 0;
      // the reader's block stands at the edge of its ledge, and those beyond lie lower
      for (const { at, tip, k } of ledges)
        if (j > at + tip * i + wave(i, k) - (k === READERS ? wave(0, k) : 0)) h--;
      return h;
    };
    const copies: Copy[] = [];
    const base = high(0, 0);
    for (let i = -ACROSS; i <= ACROSS; i++)
      for (let j = -ACROSS; j <= ACROSS; j++) {
        const h = high(i, j) - base;
        const low = Math.min(high(i + 1, j), high(i - 1, j), high(i, j + 1), high(i, j - 1)) - base;
        for (let z = h; z >= Math.min(h, low + 1) && z > h - 4; z--) {
          if (!i && !j && !z) continue;
          // a block that is missing here and there
          if (z === h && h === low && i * i + j * j > 6 && roll(i, j, seed + 7) < 0.004) continue;
          copies.push({ at: [(i + (hex && j % 2 ? 0.5 : 0)) * size[0], -j * size[1], z * size[2]], size: 1 });
        }
      }
    copies.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
    const far = copies.map((c) => Math.hypot(...c.at));
    const data = many(`${id}/blocks`, copies);
    return (seen) => {
      const reach = sight(seen, 3);
      const beyond = far.findIndex((r) => r > reach);
      const open = grows(4.2, 1.6, seen.tall);
      const pieces: Piece[] = [
        { shape, many: { ...data, count: beyond < 0 ? far.length : beyond }, wash, outline: 0.5 },
      ];
      if (open < 1)
        pieces.push({
          ...{ shape, wash, skin: open ? 'glass' : 'plain' },
          ...{ how: [open * 2, 1, 0, 0], outline: Math.max(0, 0.5 - open * 2) },
        });
      return pieces;
    };
  };
