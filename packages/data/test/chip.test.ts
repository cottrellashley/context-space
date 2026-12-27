import { describe, expect, it } from 'vitest';
import { forChip, NONE, WIDE } from '../src/index.ts';

/** The numbers of a tile, as a graphics chip would work them out. */
const read = ({ layers, middle, step }: ReturnType<typeof forChip>, band = 0): number[] =>
  Array.from(layers[band]!, (v) => (v === NONE ? Number.NaN : Math.fround((middle[band]! + v) * step)));
const list = (of: (i: number, j: number) => number): Float32Array =>
  Float32Array.from({ length: WIDE * WIDE }, (_, k) => of(k % WIDE, Math.floor(k / WIDE)));

describe('a tile for the graphics chip', () => {
  it('has every number as it was, also among mountains, and tells what was not measured from zero', () => {
    // 6,000 m up and down, in steps of half a metre, far above zero
    const steep = list((i, j) => 2000 + Math.round((Math.sin(i / 9) + Math.cos(j / 7)) * 3000) / 2);
    steep[500] = Number.NaN;
    const flat = list(() => 0);
    const tile = forChip({ bands: [steep, flat], step: 0.5 });
    expect(tile.step).toBe(0.5);
    expect(read(tile)).toEqual([...steep]);
    expect(read(tile, 1)).toEqual([...flat]);
  });
  it('has the same numbers on an edge as the tile beside it, though their middles differ', () => {
    const ground = (i: number, j: number): number => Math.round(Math.sin(i / 200) * 9000 + j * 3) / 4;
    const [a, b] = [list(ground), list((i, j) => ground(i + WIDE - 3, j))].map((l) =>
      forChip({ bands: [l], step: 0.25 }),
    );
    expect(a!.middle).not.toEqual(b!.middle);
    const column = (l: number[], i: number): number[] => l.filter((_, k) => k % WIDE === i);
    expect(column(read(a!), WIDE - 2)).toEqual(column(read(b!), 1));
  });
  it('takes larger steps only where the ground is higher than 16 bits reach', () => {
    const cliff = list((i) => (i < 100 ? 0 : 40_000));
    const tile = forChip({ bands: [cliff], step: 0.5 });
    expect(tile.step).toBe(1);
    expect(read(tile)).toEqual([...cliff]);
    expect(forChip({ bands: [list(() => Number.NaN)], step: 1 }).layers[0]!.every((v) => v === NONE)).toBe(
      true,
    );
  });
});
