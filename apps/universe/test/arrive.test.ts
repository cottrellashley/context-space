import type { Square, Tile } from '@hkp/grow';
import { describe, expect, it } from 'vitest';
import { BACK, landing, spotOn } from '../src/ground/arrive.ts';
import type { At, Lies } from '../src/ground/lie.ts';
import { SPOT_TREE } from '../src/ground/near.ts';
import type { Looks } from '../src/ground/tables.ts';

type Point = readonly [east: number, north: number];
const [LONG, DEEP, STREET] = [90, 60, 8];
/** A square whose length runs at some degrees from east, and perhaps a building on its most northern side, as towns have it. */
function squareAt(at: Point, degrees: number, wide = 0): Square {
  const turn = (degrees * Math.PI) / 180;
  const square = { at, turn, long: LONG, deep: DEEP, street: STREET };
  if (!wide) return { ...square, great: undefined };
  const sides = [0, 1, 2, 3].map((k) => turn + (k * Math.PI) / 2);
  const north = sides.reduce((a, b) => (Math.sin(b) > Math.sin(a) ? b : a));
  const deep = wide / 2;
  const off = ((sides.indexOf(north) % 2 ? DEEP : LONG) - deep) / 2;
  const spot: Point = [at[0] + Math.cos(north) * off, at[1] + Math.sin(north) * off];
  return { ...square, great: { at: spot, turn: north + Math.PI, high: 16, wide, deep } };
}
/** How far a point is inside something that is turned, in metres. */
function inside(p: Point, at: Point, turn: number, long: number, deep: number): number {
  const [x, y, c, s] = [p[0] - at[0], p[1] - at[1], Math.cos(turn), Math.sin(turn)];
  return Math.min(long / 2 - Math.abs(x * c + y * s), deep / 2 - Math.abs(y * c - x * s));
}

describe('whoever comes down on a square', () => {
  const turns = Array.from({ length: 24 }, (_, k) => k * 15);
  it.each([0, 14, 24])('has free ground all the way from the eye, with a building %i m wide', (wide) => {
    for (const degrees of turns) {
      const square = squareAt([100, -40], degrees, wide);
      const { spot, against } = spotOn(square, []);
      expect(against, `${degrees}°`).toBeLessThan(40);
      const [tx, , tz] = SPOT_TREE.at;
      const own: readonly Point[] = [spot, [spot[0], spot[1] - BACK], [spot[0] + tx, spot[1] - tz]];
      for (const p of own) {
        // half of the street round it is free as well
        expect(inside(p, square.at, square.turn, LONG, DEEP), `${degrees}°`).toBeGreaterThan(-STREET / 2);
        const { great } = square;
        if (great) expect(inside(p, great.at, great.turn, great.deep, great.wide)).toBeLessThan(0);
      }
    }
  });
  it('has the great building before them, and neither far to the side nor too close', () => {
    for (const degrees of turns) {
      const square = squareAt([0, 0], degrees, 20);
      const { spot } = spotOn(square, []);
      const [east, north] = [square.great!.at[0] - spot[0], square.great!.at[1] - (spot[1] - BACK)];
      expect(Math.abs(Math.atan2(east, north)), `${degrees}°`).toBeLessThan(0.45);
      expect(Math.hypot(east, north), `${degrees}°`).toBeGreaterThan(25);
      expect(Math.hypot(east, north), `${degrees}°`).toBeLessThan(75);
    }
  });
});

describe('the square that somebody comes down to', () => {
  const looks = { house: { shape: 'house' } } as unknown as Looks;
  const WIDE = 8;
  /** A tile that lies flat, with some squares and houses. */
  const laid = (squares: readonly Square[], houses: readonly Point[] = [], off = [0, 0, 0]): Lies => {
    const all = houses.map(() => 1);
    const things = {
      ...{ runs: [{ kind: 'house', first: 0, count: houses.length }], at: houses.flatMap((p) => [...p, 0]) },
      ...{ wide: all.map(() => WIDE), high: all, from: all.map(() => 1000), to: all.map(() => 2000) },
    };
    const tile = { squares, things, wide: 1100 } as unknown as Tile;
    return { tile, own: [1, 0, 0, 0, 1, 0, 0, 0, 1], off: off as unknown as Lies['off'] };
  };
  const land = (...tiles: readonly Lies[]): At | undefined => landing(tiles, [0, 0], 1500, looks);
  const far = (spot: At | undefined, [x, y]: Point): number => Math.hypot(spot![0] - x, -spot![1] - y);
  /** Houses along the northern side of a square whose length runs east. */
  const row = ({ at: [x, y] }: Square, many = 11): Point[] =>
    Array.from({ length: many }, (_, k) => [x + LONG / 2 - 4 - k * WIDE, y + DEEP / 2 + STREET + 5]);

  it('is one with a great building, if it is not much further off', () => {
    const plain = squareAt([30, 0], 0);
    expect(far(land(laid([plain, squareAt([400, 300], 0, 20)], row(plain))), [400, 300])).toBeLessThan(60);
    // nobody is sent across the whole town for it
    expect(far(land(laid([plain, squareAt([0, 890], 0, 20)], row(plain))), [30, 0])).toBeLessThan(60);
    expect(land(laid([squareAt([0, 1200], 0, 20)]))).toBeUndefined();
  });
  it('has houses before the eye, if there is nothing great', () => {
    const [bare, lived] = [squareAt([30, 0], 0), squareAt([-100, 200], 0)];
    expect(land(laid([bare]))).toBeUndefined();
    // the houses can be on another tile than the square
    expect(far(land(laid([bare, lived]), laid([], row(lived))), [-100, 200])).toBeLessThan(60);
    // with houses at one end only, that is where to look
    const some = row(lived, 5);
    const [x] = land(laid([lived], some))!;
    expect(x).toBeGreaterThan(-100);
    expect(some.filter(([a]) => Math.abs(a - x) < 20).length).toBeGreaterThan(2);
  });
  it('is found from where the tile lies', () => {
    const square = squareAt([50, 20], 30, 20);
    const spot = land(laid([square]))!;
    const other = land(laid([square], [], [200, 5, -70]))!;
    expect(other[0] - spot[0]).toBeCloseTo(200);
    expect(other[1] - spot[1]).toBeCloseTo(-70);
  });
});
