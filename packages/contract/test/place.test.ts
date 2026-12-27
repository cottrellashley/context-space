import { describe, expect, it } from 'vitest';
import {
  AU,
  alongPath,
  boundsOf,
  type Cell,
  cellAt,
  childrenOf,
  DAY,
  type Event,
  fromGlobe,
  held,
  holds,
  isMet,
  isThere,
  later,
  type Moment,
  metres,
  moment,
  onGlobe,
  parentOf,
  type Region,
  reader,
  SECONDS,
  shareOf,
  upAt,
  upIn,
  valueAt,
} from '../src/index.ts';

const EARTH = { radii: [6_378_137, 6_356_752.314_245] as const };

describe('a place on a globe', () => {
  it('goes to metres and back', () => {
    for (const [lon, lat, h] of [
      [0, 0, 0],
      [-74, 40.7, 10],
      [24.02, 37.65, 65],
      [179.9, -89.9, 2800],
      [12, 90, 0],
    ] as const) {
      const back = fromGlobe(onGlobe(upAt(lon, lat), EARTH.radii, h), EARTH.radii);
      if (lat < 90) expect(back[0]).toBeCloseTo(lon, 9);
      expect(back[1]).toBeCloseTo(lat, 9);
      expect(back[2]).toBeCloseTo(h, 5);
    }
  });

  it('agrees with satellites about Philadelphia', () => {
    // WGS84 of 75.1652 W, 39.9526 N at 12 m, by the usual formula
    const p = onGlobe(upAt(-75.1652, 39.9526), EARTH.radii, 12);
    const [a, b] = EARTH.radii;
    const [lon, lat] = [(-75.1652 * Math.PI) / 180, (39.9526 * Math.PI) / 180];
    const e = 1 - (b * b) / (a * a);
    const n = a / Math.sqrt(1 - e * Math.sin(lat) ** 2);
    expect(p[0]).toBeCloseTo((n + 12) * Math.cos(lat) * Math.cos(lon), 4);
    expect(p[1]).toBeCloseTo((n + 12) * Math.cos(lat) * Math.sin(lon), 4);
    expect(p[2]).toBeCloseTo((n * (1 - e) + 12) * Math.sin(lat), 4);
  });
});

describe('tiles of a globe', () => {
  it('find the tile a direction is in', () => {
    for (let k = 0; k < 400; k++) {
      const up = upAt(((k * 137.508) % 360) - 180, (Math.asin(1 - (2 * k + 1) / 400) * 180) / Math.PI);
      const c = cellAt(up, 9);
      const middle = upIn(c, 0.5, 0.5);
      const far = Math.hypot(up[0] - middle[0], up[1] - middle[1], up[2] - middle[2]);
      expect(far).toBeLessThan(1.6 / 2 ** 9);
      expect(cellAt(middle, 9)).toEqual(c);
    }
  });

  it('fit into each other', () => {
    const c: Cell = { face: 3, level: 6, x: 41, y: 12 };
    for (const child of childrenOf(c)) expect(parentOf(child)).toEqual(c);
    expect(upIn(childrenOf(c)[3]!, 1, 1)).toEqual(upIn(c, 1, 1));
  });

  it('join at the edges of the cube', () => {
    // the corners of the faces lie on the corners of the cube, whichever face they are reached from
    const corners = new Set<string>();
    for (let face = 0; face < 6; face++) {
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        corners.add(
          upIn({ face, level: 0, x: 0, y: 0 }, i, j)
            .map((v) => Math.sign(v))
            .join(),
        );
      }
    }
    expect(corners.size).toBe(8);
  });

  it('are nearly the same size', () => {
    const side = (c: Cell) => {
      const [a, b] = [upIn(c, 0, 0.5), upIn(c, 1, 0.5)];
      return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    };
    const n = 2 ** 5;
    const sides = Array.from({ length: n }, (_, x) => side({ face: 0, level: 5, x, y: n / 2 }));
    expect(Math.max(...sides) / Math.min(...sides)).toBeLessThan(1.8);
  });
});

describe('a region', () => {
  const colosseum: Region = {
    in: 'earth',
    place: { at: [12.4922, 41.8902], radius: 95 },
    scale: ['1 m', '30 km'],
    time: ['AD 80', null],
    over: '300 years',
  };
  const b = boundsOf(colosseum, EARTH);
  const at = (across: number, year: number, lon = 12.4922): Event => ({
    in: 'earth',
    at: [lon, 41.8902, 0],
    across,
    when: moment(year),
  });
  /** Pictures side by side, each a sixtieth of a second long, while so many years go by in a second. */
  const pictures = (first: Moment, pace: number, count: number) => {
    const edges = Array.from({ length: count + 1 }, (_, i) => later(first, (i * pace) / 60));
    return edges.slice(1).map((to, i) => ({ pace, covers: [edges[i]!, to] as const }));
  };

  it('holds the events inside it and no others', () => {
    expect(holds(b, at(1000, 100), EARTH)).toBe(true);
    expect(holds(b, at(1000, 79), EARTH)).toBe(false);
    expect(holds(b, at(1e5, 100), EARTH)).toBe(false);
    expect(holds(b, at(1000, 100, 12.6), EARTH)).toBe(false);
    expect(holds(b, { ...at(1000, 100), in: 'mars' }, EARTH)).toBe(false);
  });

  it('is not shown by itself while time runs past it', () => {
    expect(isThere(b, pictures(moment(100), 20, 1)[0]!, 1000)).toBe(true);
    expect(isThere(b, pictures(moment(100), 5000, 1)[0]!, 1000)).toBe(false);
  });

  it('is met on every pass, however short it is', () => {
    // half a year, while a hundred years go by in a second
    const [from, to] = [moment(1900), moment(1900.5)];
    for (let k = 0; k < 500; k++) {
      const all = pictures(later(moment(1890), (k / 500) * (100 / 60)), 100, 14);
      expect(all.some((p) => isMet(from, to, p.covers))).toBe(true);
      // and all the pictures together show it for as long as it was there
      const shown = all.reduce((sum, p) => sum + shareOf(from, to, p.covers) * (100 / 60), 0);
      expect(shown).toBeCloseTo((182.5 * DAY) / SECONDS, 9);
    }
  });

  it('is there or not while time is held still', () => {
    const [from, to] = [moment(1900), moment(1901)];
    const still = (year: number) => held(moment(year)).covers;
    expect(shareOf(from, to, still(1900))).toBe(1);
    expect(shareOf(from, to, still(1901))).toBe(0);
    expect(isMet(from, to, still(1899.999))).toBe(false);
    expect(isMet(from, to, still(1900))).toBe(true);
    expect(isMet(from, to, still(1901))).toBe(false);
  });

  it('is met by one picture alone when it is over in no time', () => {
    expect(isMet(moment(1900), moment(1900), held(moment(1900)).covers)).toBe(true);
    expect(isMet(moment(1900), moment(1900), held(moment(1900.5)).covers)).toBe(false);
    // at the very edges between pictures as well, where a hair decides
    for (let k = 0; k < 300; k++) {
      const all = pictures(later(moment('1776-07-04'), k * 0.123), 3.7, 40);
      const at = all[17]!.covers[k % 2]!;
      expect(all.filter((p) => isMet(at, at, p.covers)).length).toBe(1);
    }
  });

  it('says what is wrong in plain words', () => {
    expect(() => boundsOf({ ...colosseum, scale: ['30 km', '1 m'] }, EARTH)).toThrow(
      /closest view to the widest/,
    );
    expect(() => boundsOf({ ...colosseum, time: ['1900', '1800'] }, EARTH)).toThrow(/forwards/);
    expect(() => boundsOf({ ...colosseum, scale: ['near', 'far'] }, EARTH)).toThrow(/not a length/);
    expect(() => boundsOf({ ...colosseum, surely: ['AD 70', null] }, EARTH)).toThrow(/for certain/);
  });

  const way = {
    along: [
      ['1757-06-20', [-74, 40.5]],
      ['1757-07-17', [-5.1, 50.1]],
    ] as const,
  };

  it('follows a path between its dates, over the ground', () => {
    const start = alongPath(way, EARTH, moment(1757));
    expect(start.known).toBe(true);
    const mid = alongPath(way, EARTH, moment(1757.5));
    expect(mid.known).toBe(false);
    const [lon, lat, high] = fromGlobe(mid.at, EARTH.radii);
    expect(lon).toBeGreaterThan(-74);
    expect(lon).toBeLessThan(-5);
    // the shortest way across the Atlantic goes farther north than either end
    expect(lat).toBeGreaterThan(50.1);
    expect(high).toBeCloseTo(0, 4);
  });

  it('holds all of a path', () => {
    const all = boundsOf({ in: 'earth', place: way, scale: ['1 km', '1e7 m'], time: [1757, 1757] }, EARTH);
    for (let k = 0; k <= 200; k++) {
      const { at: p } = alongPath(way, EARTH, later(moment('1757-06-20'), (k / 200) * 0.0739));
      const far = Math.hypot(p[0] - all.middle[0], p[1] - all.middle[1], p[2] - all.middle[2]);
      expect(far).toBeLessThanOrEqual(all.radius);
    }
  });
});

describe('time that runs back', () => {
  it('meets the same things, whichever end of a picture is told first', () => {
    const [half, a, b] = [moment(1850.25), moment(1845), moment(1855)];
    const thing = [half, later(half, 0.5)] as const;
    expect(isMet(...thing, [a, b])).toBe(true);
    expect(isMet(...thing, [b, a])).toBe(true);
    expect(shareOf(...thing, [b, a])).toBeCloseTo(0.05, 4);
    expect(shareOf(...thing, [b, a])).toBe(shareOf(...thing, [a, b]));
    // an instant on the shared edge belongs to one of two neighbours, going either way
    const c = moment(1865);
    expect([isMet(b, b, [b, a]), isMet(b, b, [c, b])]).toEqual([false, true]);
  });
});

describe('lengths and tracks', () => {
  it('reads units', () => {
    expect(metres('1.5 au')).toBeCloseTo(1.5 * AU, 0);
    expect(metres('0.1 nm')).toBeCloseTo(1e-10, 20);
    expect(metres('30 km')).toBe(30_000);
    expect(metres('100 Mpc') / metres('100 pc')).toBeCloseTo(1e6, 3);
  });

  it('goes through its keys and never beyond them', () => {
    const t = {
      keys: [
        ['4568 Ma', 1],
        ['4560 Ma', 5],
        ['4540 Ma', 5],
        ['0 Ma', 2],
      ] as const,
    };
    const f = reader(t);
    expect(f(moment('4568 Ma'))).toBe(1);
    expect(f(moment('4560 Ma'))).toBeCloseTo(5, 9);
    expect(f(moment('Bang + 1 s'))).toBe(1);
    expect(f(moment(5000))).toBe(2);
    for (let y = -4.6e9; y < 1e8; y += 1e7) {
      expect(f(moment(y))).toBeGreaterThanOrEqual(1);
      expect(f(moment(y))).toBeLessThanOrEqual(5);
    }
  });

  it('goes evenly from second to second long ago', () => {
    const f = reader({
      keys: [
        [{ day: moment('3900 Ma').day, second: 0 }, 0],
        [{ day: moment('3900 Ma').day, second: 60 }, 60],
      ],
      between: 'straight',
    });
    for (let s = 0; s <= 60; s += 0.1) expect(f({ day: moment('3900 Ma').day, second: s })).toBeCloseTo(s, 9);
  });

  it('counts the first moments in powers of ten', () => {
    const heat = {
      keys: [
        ['Bang + 1e-6 s', 1e13],
        ['Bang + 1 s', 1e10],
      ] as const,
      between: 'ratio' as const,
      powers: true,
    };
    expect(valueAt(heat, moment('Bang + 1e-3 s')) / 10 ** 11.5).toBeCloseTo(1, 3);
  });

  it('refuses keys that are out of order', () => {
    expect(() =>
      reader({
        keys: [
          [1900, 1],
          [1800, 2],
        ],
      }),
    ).toThrow(/order of time/);
  });
});
