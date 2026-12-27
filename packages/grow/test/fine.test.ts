import { describe, expect, it } from 'vitest';
import { fromLonLat } from '../src/cells.ts';
import { FineShores } from '../src/fine.ts';
import type { Fine, FineSquare } from '../src/index.ts';

/** A line through these spots, in thousandths of a degree, as steps from the one before. */
const line = (...at: readonly (readonly [number, number])[]): number[] =>
  at.flatMap(([x, y], i) =>
    i
      ? [Math.round((x - at[i - 1]![0]) * 1000), Math.round((y - at[i - 1]![1]) * 1000)]
      : [Math.round(x * 1000), Math.round(y * 1000)],
  );
const box = (west: number, south: number, east: number, north: number): number[] =>
  line([west, south], [east, south], [east, north], [west, north], [west, south]);
/**
 * Two squares beside each other, from 0 to 10 degrees east and from 0 to 5 north. There is land south of 2.5 north. In it
 * there is a lake from 4 to 6 east, so that both have a part of it, with an island. All else is sea.
 */
const west: FineSquare = {
  corner: 1,
  lines: [
    [1, line([5, 2.5], [0, 2.5])],
    [2, line([5, 2], [4, 2], [4, 1], [5, 1])],
    [2, line([4.4, 1.4], [4.6, 1.4], [4.6, 1.6], [4.4, 1.6], [4.4, 1.4])],
  ],
  lakes: [[20_000, [4, 1, 6, 2]]],
};
const east: FineSquare = {
  corner: 1,
  lines: [
    [1, line([10, 2.5], [5, 2.5])],
    [4, line([5, 1], [6, 1], [6, 2], [5, 2])],
    [2, box(8, 1, 8.5, 1.5)],
  ],
  lakes: [
    [3000, [8, 1, 8.5, 1.5]],
    [20_000, [4, 1, 6, 2]],
  ],
};
const rows = Array.from({ length: 36 }, (_, y) =>
  Array.from({ length: 72 }, (_, x) => (y === 17 && (x === 36 || x === 37) ? 'x' : '~')).join(''),
);
const asked: string[] = [];
const fine = (more: Partial<Fine> = {}): Fine => ({
  ...{ cell: 5, step: 0.001, loose: 300, rows },
  read: async (row, column) => {
    asked.push(`${row}-${column}`);
    return column === 36 ? west : east;
  },
  ...more,
});
const near = async (shores: FineShores, lon: number, lat: number, round = 1e4, year = 2000) => {
  await shores.reads(fromLonLat([lon, lat]), round);
  return shores.near(fromLonLat([lon, lat]), round, year);
};
const DEGREE = 111_195;

describe('the fine shores', () => {
  it('say what there is at a spot, and how far it is to the shore', async () => {
    const shores = new FineShores(fine());
    await near(shores, 5, 2, 2e5);
    const is = (lon: number, lat: number): number => shores.is(fromLonLat([lon, lat]));
    expect([is(1, 1), is(1, 4), is(4.5, 1.2), is(4.5, 1.5), is(8.2, 1.2), is(9, 1)]).toEqual([
      1, 0, 3, 1, 3, 1,
    ]);
    // the same lake has another number in the next square
    expect(is(5.5, 1.5)).toBe(5);
    expect(is(-20, 0)).toBe(0);
    // in degrees. A straight way on the ball leaves a line on the map by a little
    const far = (lon: number, lat: number): number => shores.far(fromLonLat([lon, lat]), 2e5) / DEGREE;
    for (const [lon, lat, off] of [
      [1, 2.3, 0.2],
      [4.999, 1.1, 0.1],
      [4.95, 2.2, 0.2],
    ] as const)
      expect(Math.abs(far(lon, lat) - off)).toBeLessThan(0.002);
  });
  it('reads a square once, only near somebody, and not for a large piece of ground', async () => {
    const shores = new FineShores(fine());
    asked.length = 0;
    expect(shores.near(fromLonLat([2, 2]), 1e4, 2000)).toBeUndefined();
    const [one, two] = [shores.reads(fromLonLat([2, 2]), 1e4), shores.reads(fromLonLat([2.1, 2]), 1e4)];
    await Promise.all([one, two]);
    expect(asked).toEqual(['17-36']);
    expect(shores.reads(fromLonLat([2, 2]), 1e4)).toBeUndefined();
    expect(shores.near(fromLonLat([2, 2]), 1e4, 2000)).toBeDefined();
    expect(shores.reads(fromLonLat([4.95, 2]), 1e4)).toBeDefined();
    expect(shores.reads(fromLonLat([4.95, 2]), 1e6)).toBeUndefined();
    expect(shores.reads(fromLonLat([60, 60]), 1e4)).toBeUndefined();
  });
  it('do without a square that does not come, and ask for it again only later', async () => {
    let count = 0;
    const shores = new FineShores(
      fine({
        read: async () => {
          count++;
          throw new Error('There is no network');
        },
      }),
    );
    expect(await near(shores, 2, 2)).toBeUndefined();
    expect(shores.reads(fromLonLat([2, 2]), 1e4)).toBeUndefined();
    expect(count).toBe(1);
  });
  it('let the shore wind by no more than they are loose, and the same way each time', async () => {
    const shore = (await near(new FineShores(fine()), 2, 2.5))!;
    const again = (await near(new FineShores(fine()), 2.01, 2.5))!;
    let most = 0;
    for (let i = 0; i < 400; i++) {
      const p = fromLonLat([1.95 + i / 4000, 2.5]);
      const inland = shore.inland(p);
      most = Math.max(most, Math.abs(inland));
      expect(again.inland(p)).toBeCloseTo(inland, 6);
    }
    expect(most).toBeGreaterThan(30);
    expect(most).toBeLessThan(300 * 1.5);
  });
});

describe('a lake that was not always there', () => {
  const made = (parts: NonNullable<FineSquare['lakes'][number][2]>): Fine =>
    fine({
      read: async (_, column) => {
        const square = column === 36 ? west : east;
        const lakes = square.lakes.map((l) => (l[0] === 20_000 ? ([l[0], l[1], parts] as const) : l));
        return { ...square, lakes };
      },
    });
  const lake = (lon: number, lat: number) => [lon, lat] as const;
  it('is land before that, without a shore', async () => {
    const shores = new FineShores(made([{ from: 1960, to: 2010 }]));
    for (const [year, wet] of [
      [1900, false],
      [1970, true],
      [2020, false],
      [2000, true],
    ] as const)
      for (const [lon, lat] of [lake(4.05, 1.5), lake(5.95, 1.5)]) {
        const shore = (await near(shores, lon, lat, 1e4, year))!;
        const inland = shore.inland(fromLonLat([lon, lat]));
        expect([shore.lake, inland < 0], `${lon} in ${year}`).toEqual([wet, wet]);
        // that of the sea is a degree away, which is further than anybody looks
        expect(shore.none, `${lon} in ${year}`).toBe(!wet);
      }
  });
  it('can be there in a part of its outline only', async () => {
    const shores = new FineShores(made([{ box: [3, 0, 5, 3], from: 1960 }]));
    const [left, right] = [fromLonLat([4.2, 1.5]), fromLonLat([5.8, 1.5])];
    await near(shores, 5, 1.5, 1e5, 1950);
    expect([shores.is(left), shores.is(right)]).toEqual([1, 5]);
    await near(shores, 5, 1.5, 1e5, 1970);
    expect([shores.is(left), shores.is(right)]).toEqual([3, 5]);
  });
  it('says when it comes and goes to whoever is near, if it is not too small to be seen', async () => {
    const shores = new FineShores(made([{ box: [3, 0, 5, 3], from: 1960, to: 2010 }]));
    await near(shores, 4.2, 1.5);
    expect([...new Set(shores.changes)]).toEqual([1960, 2010]);
    // the part of it that was always there, and a spot far from both
    for (const lon of [5.8, 1]) {
      await near(shores, lon, 1.5);
      expect(shores.changes).toEqual([]);
    }
    await near(shores, 5.2, 1.5, 5e4);
    expect(shores.changes).toContain(1960);
    shores.near(fromLonLat([4.2, 1.5]), 1e5, 2000, 150_000);
    expect(shores.changes).toEqual([]);
  });
});
