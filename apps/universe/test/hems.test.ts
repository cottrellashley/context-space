import { describe, expect, it } from 'vitest';
import { ashore, bordersOf, hems, outToSea, Water } from '../src/hems.ts';

const box = (w: number, s: number, e: number, n: number): number[] => [w, s, e, s, e, n, w, n];
/** A land of 20 degrees by 10 with a lake in it, near the equator. */
const water = new Water([box(0, 0, 20, 10), box(12, 4, 14, 6)]);
/** Two nations: one has the western half, down to a shore of its own a little inland of the true one, and one the eastern half. */
const west = box(0.1, 0.1, 10, 5);
const spots = (line: readonly number[]): [number, number][] =>
  line.flatMap((v, i) => (i % 2 ? [] : [[v, line[i + 1]!] as [number, number]]));

describe('what is water', () => {
  it('is outside of the lands and in their lakes', () => {
    expect([water.at(5, 5), water.at(-1, 5), water.at(13, 5), water.at(181, 0)]).toEqual([
      false,
      true,
      true,
      true,
    ]);
  });
  it('lies on that side of a shore', () => {
    expect(water.way(0.05, 5)?.map((v) => Math.round(v) + 0)).toEqual([-1, 0]);
    expect(water.way(5, 0.05)?.map((v) => Math.round(v) + 0)).toEqual([0, -1]);
    expect(water.way(5, 5)).toBeUndefined();
  });
  it('fills the outline of a lake and not that of a land', () => {
    expect(water.fills(box(11.9, 3.9, 14.1, 6.1))).toBe(true);
    expect(water.fills(box(3, 3, 5, 5))).toBe(false);
  });
});

describe('the hem of a nation', () => {
  it('goes on over its own shore, and not over a border on land', () => {
    const [hem, ...more] = hems(west, water);
    expect(more).toEqual([]);
    // from the end of the northern border round the western and southern shore
    expect(spots(hem!.inner)).toEqual([
      [0.1, 5],
      [0.1, 0.1],
      [10, 0.1],
    ]);
    for (const [x, y] of spots(hem!.outer)) expect(Math.min(x, y)).toBeLessThan(0);
  });
  it('is all round it where it is known that nobody else has the land', () => {
    expect(hems(west, water, 0.1, true)[0]!.inner.length).toBe(west.length + 2);
  });
  it('tells whose a spot near the shore is', () => {
    const east = [10, 0.1, 19.9, 0.1, 19.9, 9.9, 10, 9.9];
    expect(ashore([[west], [east]], water, 0, 3)).toBe(0);
    expect(ashore([[west], [east]], water, 20, 3)).toBe(1);
    // in the middle of the land, and far out at sea
    expect(ashore([[west]], water, 5, 5.1)).toBe(-1);
    expect(ashore([[west]], water, -3, 3)).toBe(-1);
  });
});

describe('the borders of nations', () => {
  const north = [10, 5, 0.1, 5];
  const shore = [0.1, 5, 0.1, 0.1, 10, 0.1];
  const alone = [{ from: 100, to: 200, back: false }];
  it('are not drawn along a shore, but where a nation ends on land', () => {
    expect(bordersOf(shore, alone, water)).toEqual([]);
    expect(bordersOf(north, alone, water)).toEqual([{ line: north, from: 100, to: 200 }]);
  });
  it('are drawn near a shore for as long as there is a nation on both sides', () => {
    const both = [...alone, { from: 150, to: 180, back: true }];
    expect(bordersOf(shore, both, water)).toEqual([{ line: shore, from: 150, to: 180 }]);
  });
  it('are only between two nations in our time', () => {
    expect(bordersOf(north, [{ from: 1960, to: 9999, back: false }], water)).toEqual([]);
  });
  it('go on out over the shore where they come to one', () => {
    const out = outToSea(north, water, () => true);
    expect(out.length).toBe(north.length + 2);
    expect(out.at(-2)).toBeLessThan(0);
    expect(outToSea(north, water, () => false)).toEqual(north);
  });
});
