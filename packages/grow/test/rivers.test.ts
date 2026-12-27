import { describe, expect, it } from 'vitest';
import { fromLonLat, type LonLat } from '../src/cells.ts';
import type { Nature } from '../src/index.ts';
import { Rivered } from '../src/rivers.ts';
import type { Rivers } from '../src/rules.ts';
import { Seeds } from '../src/seeds.ts';
import { nature as small } from '../src/testing/nature.ts';
import { RADIUS } from '../src/testing/things.ts';

/** A straight river along the equator, 22 km long, that gets wider and then narrow again, and was only a brook before 1950. */
const LINE: Rivers['lines'][number] = {
  line: [0, 0, 0.02, 0, 0.2, 0],
  ...{ wide: 900, ends: [100, 300] },
  before: { until: 1950, wide: 60, ends: [60, 20] },
};
const [long, km] = [0.2, 1 / 111.195];

describe('a river that is known', () => {
  const rivers = new Rivered({ lines: [LINE], from: -9700 }, RADIUS);
  /** How wide the water is that is nearest to a spot, for a net with such cells, and how far it is away. */
  const wideAt = (at: LonLat, year: number, cell = 5) => {
    const river = rivers.near(fromLonLat([0.1, 0]), 15_000, cell, year);
    if (!river) return undefined;
    river.look(fromLonLat(at));
    return { wide: river.half[0]! * 2, off: Math.abs(river.aside[0]!) };
  };

  it('widens evenly from each end to its middle', () => {
    for (const [part, wide] of [
      [0, 100],
      [0.05, 180],
      [0.25, 500],
      [0.5, 900],
      [0.75, 600],
      [1, 300],
    ] as const) {
      const found = wideAt([part * long, 0], 2000)!;
      // it winds by some metres, so the spot can lie a little further along
      expect(Math.abs(found.wide - wide), `${part}`).toBeLessThan(8);
      expect(found.off).toBeLessThan(80);
    }
  });
  it('was as narrow as that before its dam, along the whole way', () => {
    expect(wideAt([0.1, 0], 1900)!.wide).toBeCloseTo(60, 0);
    expect(wideAt([0.15, 0], 1900)!.wide).toBeCloseTo(40, 0);
    expect(wideAt([0.1, 0], 1950)!.wide).toBeCloseTo(900, -1);
    expect(wideAt([0.1, 0], -9701)).toBeUndefined();
  });
  it('is nowhere cut off with a step', () => {
    let last = wideAt([0, 0], 2000)!.wide;
    for (let x = 0; x <= long; x += 0.1 * km) {
      const { wide } = wideAt([x, 2 * km], 2000)!;
      expect(Math.abs(wide - last)).toBeLessThan(40);
      last = wide;
    }
  });
  it('says in which year it became wider to whoever is near', () => {
    const changes = (north: number, year = 2000): readonly number[] => {
      rivers.near(fromLonLat([0.1, north * km]), 1000, 5, year);
      return rivers.changes;
    };
    expect([changes(0), changes(9), changes(40), changes(0, 1900), changes(0, -9800)]).toEqual([
      ...[[1950], [1950], [], [1950], []],
    ]);
  });
  it('is a line that can still be seen from far off, however narrow it is', () => {
    expect(wideAt([0, 0], 1900, 20_000)).toBeDefined();
    expect(wideAt([0.1, 0], 2000, 3000)!.wide).toBeCloseTo(900, -1);
  });
});

describe('a river that is wider than the lake that it runs through', () => {
  /** An island with a lake that is 2.2 km wide, and a river right through it that is thought to be 6 km wide. */
  const lake = [-0.3, 49.99, -0.3, 50.01, 0.3, 50.01, 0.3, 49.99];
  const nature: Nature = {
    kinds: small.kinds,
    settings: [
      {
        ...{ id: 'heath', relief: [0, 0], where: { chart: 'country', on: [1] } },
        patches: [{ cover: 'heath', share: 1, wide: 900, holds: [{ kind: 'oak', many: 1 }] }],
      },
    ],
    charts: [{ name: 'country', cell: 10, sea: [9], rows: Array.from({ length: 18 }, () => [1, 36]) }],
    shores: { land: [[-10, 40, -10, 60, 10, 60, 10, 40]], lakes: [lake], loose: 0 },
    rivers: { lines: [{ line: [-1, 50, -0.5, 50, 0, 50, 0.5, 50, 1, 50], wide: 6000 }] },
  };
  const seeds = new Seeds(nature);
  const isLand = (lon: number, north: number): boolean =>
    seeds.rules([lon, 50 + north * km], 2000)?.patch?.cover === 'heath';

  it('has the shore of the lake as its bank there, and its own on both sides of it', () => {
    for (const side of [-1, 1]) {
      expect([0, 0.8, 1.6, 2.8, 4].map((north) => isLand(0.1, north * side))).toEqual([
        ...[false, false, true, true, true],
      ]);
      expect([0, 1.6, 2.6, 3.4].map((north) => isLand(0.7 * side, north))).toEqual([
        ...[false, false, false, true],
      ]);
    }
  });
});
