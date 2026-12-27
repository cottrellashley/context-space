import { describe, expect, it } from 'vitest';
import { fromLonLat, type LonLat } from '../src/cells.ts';
import { Rivered } from '../src/rivers.ts';
import type { Rivers } from '../src/rules.ts';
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
  it('is a line that can still be seen from far off, however narrow it is', () => {
    expect(wideAt([0, 0], 1900, 20_000)).toBeDefined();
    expect(wideAt([0.1, 0], 2000, 3000)!.wide).toBeCloseTo(900, -1);
  });
});
