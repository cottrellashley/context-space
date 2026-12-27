import { describe, expect, it } from 'vitest';
import { cellAt, fromLonLat, type LonLat } from '../src/cells.ts';
import { type FromHand, handOf, type ToHand, working } from '../src/hands.ts';
import { Land } from '../src/land.ts';
import { OlderShores } from '../src/older.ts';
import type { Chart, Nature, Setting } from '../src/rules.ts';
import { Seeds } from '../src/seeds.ts';
import { Shore, Shored } from '../src/shore.ts';

const RADIUS = 6.371e6;
/** A land from one meridian to another, on a map with cells of one degree. */
const map = (year: number, west: number, east: number) => ({
  year,
  land: Uint8Array.from({ length: 360 * 180 }, (_, k) => {
    const [lon, lat] = [(k % 360) - 179.5, 89.5 - Math.floor(k / 360)];
    return +(lon > west && lon < east && Math.abs(lat) < 40);
  }),
});
/** Today the land ends at 20 degrees east. It once ended at 40, and before that it was all sea but for a strip in the west. */
const older = {
  cell: 1,
  loose: 32_000,
  maps: [map(-1e6, -60, 20), map(-10e6, -60, 40), map(-20e6, -60, 10)],
};
const square = [
  [-60, -40],
  [20, -40],
  [20, 40],
  [-60, 40],
];
/** The same square with a point every degree, as a line over a ball bends between two points that are far apart. */
const ring = square.flatMap(([x, y], i) => {
  const [u, v] = square[(i + 1) % 4]!;
  const many = Math.abs(u! - x!) + Math.abs(v! - y!);
  return Array.from({ length: many }, (_, k) => [
    x! + ((u! - x!) * k) / many,
    y! + ((v! - y!) * k) / many,
  ]).flat();
});
const shores = { land: [ring], loose: 2500, older };
const lines = new Shored(shores, RADIUS);
const old = new OlderShores(older, RADIUS);
const inland = (at: LonLat, year: number, round = 1000, middle = at): number =>
  old.near(fromLonLat(middle), round, year, [], lines).inland(fromLonLat(at));
/** Where the land ends on the way east, in degrees. */
const end = (year: number, lat = 5): number => {
  let [a, b] = [1, 60];
  for (let i = 0; i < 24; i++) {
    const half = (a + b) / 2;
    if (inland([half, lat], year) > 0) a = half;
    else b = half;
  }
  return a;
};

describe('the coasts of older times', () => {
  it('move from where one map has them to where the next one does', () => {
    // the bends of the coast stay where they are, and are left out by looking at several places
    const mean = (year: number): number => [-15, -5, 5, 15].reduce((sum, lat) => sum + end(year, lat) / 4, 0);
    for (const [year, lon] of [
      [-10e6, 40],
      [-12.5e6, 32.5],
      [-15e6, 25],
      [-17.5e6, 17.5],
      [-20e6, 10],
      [-90e6, 10],
      [-5.5e6, 30],
    ] as const)
      expect(Math.abs(mean(year) - lon), `${year}`).toBeLessThan(0.4);
  });
  it('do not jump where the lines of today give way to the maps', () => {
    for (const lat of [-12.3, 0.4, 7.7, 21]) {
      for (const lon of [19.7, 19.99, 20.02, 20.3]) {
        const p = fromLonLat([lon, lat]);
        const now = new Shore(lines, p, 1000, 1e5).inland(p);
        expect(Math.abs(inland([lon, lat], older.maps[0]!.year - 10) - now)).toBeLessThan(40);
      }
    }
  });
  it('are the same from wherever one looks', () => {
    const at: LonLat = [end(-13e6) - 0.01, 5];
    const near = inland(at, -13e6);
    expect(inland(at, -13e6, 5e4, [at[0] + 0.2, at[1] - 0.1])).toBeCloseTo(near, 6);
    expect(inland(at, -13e6, 2e6, [at[0] - 8, at[1] + 6])).toBeCloseTo(near, 6);
  });
  it('wind, down to bends of a few hundred metres', () => {
    const ends = Array.from({ length: 200 }, (_, i) => end(-10e6, 5 + i * 0.01));
    const turns = ends.filter((x, i) => i > 1 && (x - ends[i - 1]!) * (ends[i - 1]! - ends[i - 2]!) < 0);
    expect(turns.length).toBeGreaterThan(20);
    expect(Math.max(...ends) - Math.min(...ends)).toBeGreaterThan(0.05);
  });
});

const one = (id: string, more: Partial<Setting>): Setting => ({
  ...{ id, relief: [1, 30] },
  patches: [{ cover: 'grass', share: 1, wide: 100, holds: [] }],
  ...more,
});
const sea = (id: string, more: Partial<Setting>): Setting =>
  one(id, { patches: [{ cover: 'sea', like: 'water', share: 1, wide: 1000, holds: [] }], ...more });
const chart = (from: number | undefined, to: number | undefined, code: (lon: number) => number): Chart => ({
  ...{ name: 'belts', cell: 1, comes: 8e6, sea: [9] },
  ...(from !== undefined && { from }),
  ...(to !== undefined && { to }),
  rows: Array.from({ length: 180 }, () => Array.from({ length: 360 }, (_, x) => [code(x - 180), 1]).flat()),
});
const on = { chart: 'belts', on: [1, 2] };
const nature: Nature = {
  kinds: {},
  charts: [
    chart(-15e6, undefined, (lon) => (lon < 20 ? 1 : lon < 60 ? 2 : 9)),
    chart(undefined, -15e6, (lon) => (lon < 25 ? 1 : lon < 60 ? 2 : 9)),
  ],
  shores,
  settings: [
    one('first', { where: on, to: -14e6 }),
    one('short', { where: on, from: -14e6, to: -13.9e6, comes: 10 }),
    // without a word about it, it would take a tenth of all this time to come, and so begin before the short one
    one('long', { where: on, from: -13.9e6 }),
    sea('water', { where: { chart: 'belts', on: [9] } }),
    one('island', { where: { at: [100, 0], within: 50_000 }, from: -12e6, to: -11e6 }),
    one('cape', {
      where: { at: [150, 0], within: 50_000 },
      ...{ from: -12e6, to: -11e6 },
      known: [
        {
          ...{ cover: 'water', wide: 60_000 },
          line: [
            [150.5, -1],
            [150.5, 1],
          ],
        },
      ],
    }),
  ],
};

describe('what is written about older times', () => {
  const seeds = new Seeds(nature);
  const spots = Array.from({ length: 40 }, (_, i): LonLat => [1 + (i % 8), i / 8 - 2]);
  const ids = (year: number): Set<string | undefined> =>
    new Set(spots.map((at) => seeds.rules(at, year)?.setting.id));
  it('changes in its own time, even while the map changes', () => {
    expect(ids(-14.2e6)).toEqual(new Set(['first']));
    expect(ids(-14.0001e6)).toEqual(new Set(['first']));
    expect(ids(-13.999e6)).toEqual(new Set(['short']));
    expect(ids(-13.96e6)).toEqual(new Set(['short']));
    expect(ids(-13.8e6)).toEqual(new Set(['long']));
  });
  it('puts land where a place is known, though the map has sea there, and leaves its own sea', () => {
    const id = (lon: number, year = -11.5e6): string | undefined => seeds.rules([lon, 0], year)?.setting.id;
    expect(id(100)).toBe('island');
    expect(id(100, -14e6)).toBe('water');
    expect(id(102)).toBe('water');
    // the sea begins 26 kilometres east of the middle of the other one
    expect([id(150), id(150.1), id(150.4)]).toEqual(['cape', 'cape', 'water']);
  });
  it('is told right by a worker, though a setting can be on two maps at once', () => {
    let heard: (e: MessageEvent<FromHand>) => void = () => {};
    const work = working((data) => heard({ data: structuredClone(data) } as MessageEvent<FromHand>));
    const hand = handOf(nature, {
      ...{ postMessage: work, terminate: () => {} },
      addEventListener: (_, h) => {
        heard = h;
      },
    });
    const names = (lon: number, from: number): unknown[] => {
      const cell = cellAt(fromLonLat([lon, 0]), 5);
      const own = seeds.grow(cell, from, from + 1)?.settings.map((s) => s.id);
      hand.grow({ cell, from, to: from + 1, brief: 0, kept: [], date: from }, (t) => {
        expect(t?.settings.map((s) => s.id)).toEqual(own);
      });
      return own!;
    };
    expect(names(5, -14.5e6)).toEqual(['first', 'first']);
    expect(names(80, -14.5e6)).toEqual(['water', 'water']);
    expect(names(5, -13e6)).toEqual(['long', 'long']);
    expect(hand.busy).toBe(0);
    expect.assertions(7);
  });
});

describe('older times that have to be read first', () => {
  const { shores: _, charts: __, ...some } = nature;
  const today: Nature = {
    ...some,
    ...{ settings: [one('today', {})], shores: { land: [ring], loose: 2500 } },
  };
  const later = (come: () => Promise<Nature>): Nature => ({ ...today, older: { before: -1e6, read: come } });
  const look = (year: number) => ({
    ...{ at: [5, 0] as LonLat, eye: [0, 0, 5e5] as const, fine: 1 / 1000, reach: 4e5, year },
    whole: true,
  });
  it('are read once, and nothing grows there before that', async () => {
    let times = 0;
    const land = new Land(
      later(async () => {
        times++;
        return nature;
      }),
    );
    expect(land.look(look(1000))[0]?.setting.id).toBe('today');
    expect(times).toBe(0);
    // what is there stays until there is something better
    expect(land.look(look(-18e6))[0]?.setting.id).toBe('today');
    expect(land.behind).toBeGreaterThan(0);
    await land.ready(-18e6);
    await land.ready(-18e6);
    expect(times).toBe(1);
    expect(land.look(look(-18e6))[0]?.setting.id).toBe('first');
  });
  it('are left out if they do not come', async () => {
    const land = new Land(later(() => Promise.reject(new Error('no net'))));
    await land.ready(-18e6);
    expect(land.look(look(-18e6))[0]?.setting.id).toBe('today');
  });
  it('are read by a worker as well, which gives the rest in the meantime', async () => {
    const sent: FromHand[] = [];
    let come: (nature: Nature) => void = () => {};
    const waits = new Promise<Nature>((done) => {
      come = done;
    });
    const work = working(
      (answer) => sent.push(answer),
      () => later(() => waits),
    );
    const ask = (id: number, from: number): ToHand => ({
      ...{ id, from, to: from + 1, brief: 0, kept: [], date: from, cell: cellAt(fromLonLat([5, 0]), 6) },
    });
    work({ start: undefined, radius: undefined });
    work(ask(1, -18e6));
    work(ask(2, 1000));
    expect(sent.map((s) => s.id)).toEqual([2]);
    come(nature);
    await waits;
    await Promise.resolve();
    expect(sent.map((s) => s.id)).toEqual([2, 1]);
    expect(sent[1]!.fresh[sent[1]!.own - 1]?.id).toBe('first');
  });
});
