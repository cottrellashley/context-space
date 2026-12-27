import type { CoastSquare } from '@hkp/nature';
import { describe, expect, it } from 'vitest';
import { type Coast, coastOf, landAt, packed, roomOf } from '../src/coasts.ts';

/** A square from 10 to 15 degrees east and from 0 to 5 degrees north, in steps of a thousandth of a degree. */
const [row, column] = [17, 38];
const how = { step: 0.001, cell: 5 };
/** Points in degrees as the files have them: the first, and then the steps from one to the next. */
const steps = (points: readonly (readonly [number, number])[]): number[] =>
  points.flatMap(([x, y], i) => {
    const [u, v] = points[i - 1] ?? [0, 0];
    return [Math.round((x - u) * 1000), Math.round((y - v) * 1000)];
  });
/** The land is what lies west of 12 degrees, with a bay in it, and an island. A lake lies in the land. */
const square: CoastSquare = {
  corner: 1,
  lines: [
    // land on the left: from the south to the north with the sea in the east
    [
      1,
      steps([
        [12, 0],
        [12, 2],
        [11.5, 2.5],
        [12, 3],
        [12, 5],
      ]),
    ],
    [
      1,
      steps([
        [13, 1],
        [13.2, 1],
        [13.2, 1.2],
        [13, 1.2],
        [13, 1],
      ]),
    ],
    // the lake is on the right
    [
      2,
      steps([
        [10.5, 1],
        [10.5, 1.5],
        [11, 1.5],
        [11, 1],
        [10.5, 1],
      ]),
    ],
  ],
  lakes: [[3000, [10.5, 1, 11, 1.5], [{ from: 1970 }]]],
};
const at = (c: Coast, lon: number, lat: number, year = 2026): boolean =>
  landAt(c, lon, lat, (2026 - year) / 1e6);
/** The points of a mesh that lie on a line of longitude, by their latitude. */
const along = ({ mesh }: Coast, lon: number): number[] => {
  const out = new Set<number>();
  for (const k of mesh.order) {
    const [x, y, z] = mesh.points.subarray(k * 6, k * 6 + 3) as unknown as [number, number, number];
    if (Math.abs((Math.atan2(-z, x) * 180) / Math.PI - lon) < 1e-4)
      out.add(Math.round((Math.asin(y) * 180) / Math.PI / 0.01) / 100);
  }
  return [...out].sort((a, b) => a - b);
};

describe('a square of the fine coasts', () => {
  const coast = coastOf(square, how, row, column, 0);
  it('is land on the left of its lines, and sea or a lake on their right', () => {
    expect(at(coast, 10.2, 4)).toBe(true);
    expect(at(coast, 11.9, 2.5)).toBe(false);
    expect(at(coast, 11.4, 2.5)).toBe(true);
    expect(at(coast, 14, 4)).toBe(false);
    expect(at(coast, 13.1, 1.1)).toBe(true);
    expect(at(coast, 10.7, 1.2)).toBe(false);
  });
  it('has land where a lake is before people made it, and no shore round it then', () => {
    expect(at(coast, 10.7, 1.2, 1900)).toBe(true);
    const { ends } = coast.lines;
    const [from, to] = [ends[ends.length - 2]!, ends[ends.length - 1]!];
    expect(from * 1e6).toBeCloseTo(56, 0);
    expect(to).toBeLessThan(0);
  });
  it('has a point at every half degree of its sides, so that it meets the next one', () => {
    expect(along(coast, 10)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
  });
  it('leaves out islands that are too small to be made out, and those at the border too', () => {
    const small = (x: number): CoastSquare => ({
      ...square,
      lines: [
        ...square.lines,
        [
          1,
          x < 15
            ? steps([
                [x, 3],
                [x + 0.01, 3],
                [x + 0.01, 3.01],
                [x, 3],
              ])
            : steps([
                [15, 3.01],
                [14.99, 3.005],
                [15, 3],
              ]),
        ],
      ],
    });
    for (const x of [13, 15])
      expect(coastOf(small(x), how, row, column, 0).lines.ends.length).toBe(coast.lines.ends.length);
    // from close by they are there
    const near = (s: CoastSquare): number => coastOf(s, how, row, column, 2).lines.ends.length;
    expect(near(small(13))).toBeGreaterThan(near(square));
  });
});

describe('the room there is on the water', () => {
  const coast = (x: number, up: boolean): number[] =>
    (up ? [0, 1, 2, 3, 4] : [4, 3, 2, 1, 0]).flatMap((y) => [x, y]);
  it('is half as wide as a strait and as wide as can be at the open sea', () => {
    // land west of 0 and east of 0.4, with the strait between
    const [west] = roomOf([coast(0, true), coast(0.4, false)], 1);
    expect(west![2]).toBeGreaterThan(0.19);
    expect(west![2]).toBeLessThan(0.25);
    const [open] = roomOf([coast(0, true)], 1);
    expect(open![2]).toBeCloseTo(0.6, 5);
  });
  it('is not taken from a shore by its own bends', () => {
    const [bent] = roomOf([[0, 0, 0.1, 1, 0, 2, 0.1, 3, 0, 4]], 1);
    expect(Math.min(...bent!)).toBeGreaterThan(0.5);
  });
  it('is told as one number for both ends of a piece', () => {
    const v = packed(0.3, 0.15);
    expect(Math.floor(v) / 1023).toBeCloseTo(0.5, 2);
    expect(v % 1).toBeCloseTo(0.25, 2);
    expect(packed(0, 0)).toBeGreaterThan(0);
    expect(packed(9, 9) % 1).toBeGreaterThan(0.99);
  });
});
