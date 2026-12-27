import { readFileSync } from 'node:fs';
import { Land, type LonLat, type Nature, WATER } from '@hkp/grow';
import { describe, expect, it } from 'vitest';
import { riversOf, wholeEarth } from '../src/index.ts';

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8'));
const coasts = JSON.parse(
  readFileSync(new URL('../../assets/src/earth/data/today.json', import.meta.url), 'utf8'),
);
const tables = { settings: read('settings.json'), kinds: read('kinds.json'), zones: read('zones.json') };

describe('the known rivers', () => {
  const rivers = riversOf(read('rivers.json'));
  const land = new Land(wholeEarth(tables, { coasts, rivers }) as Nature);
  /** How much of the ground round a spot is under water, by the points of the net. */
  const wet = (at: LonLat, across: number, year: number): number => {
    const look = { at, eye: [0, 0, across] as const, fine: 1 / 400, reach: across / 2, year, whole: true };
    const all = land.look(look).flatMap(({ ground }) => [...ground.bank]);
    return all.filter((bank) => bank < 0).length / all.length;
  };

  it('run where they really do, as wide as they are', () => {
    // the Amazon below Manaus is about three kilometres wide, and the Nile at Luxor some 700 metres
    expect(wet([-59.0, -3.27], 9000, 2020)).toBeGreaterThan(0.2);
    expect(wet([32.63, 25.7], 4000, 2020)).toBeGreaterThan(0.08);
    // no water in the desert beside it
    expect(wet([31.6, 24.9], 30_000, 2020)).toBe(0);
  });
  it('are not wider before a dam than they were', () => {
    const { lines } = rivers;
    const held = lines.filter((l) => 'before' in l && l.before);
    expect(held.length).toBeGreaterThan(500);
    for (const { before, wide } of held) expect((before as { wide: number }).wide).toBeLessThanOrEqual(wide);
  });
  it('get wide in the year of their dam, if that is known', () => {
    const part = (more: readonly number[]) => [1, 9000, 0, [30_000, 20_000, 200, 0, 200, 0], 2, ...more];
    const lines = [[], [0, 0], [1964, 700]].map((more) => {
      const free = [0, 500, 0, [30_400, 20_000, 200, 0, 200, 0], 2];
      const all = { step: 0.001, kinds: ['river', 'lake'], names: ['Nile'] };
      return riversOf({ ...all, squares: { '1-1': [part(more), free] } } as never).lines[0]!;
    });
    const before = lines.map((l) => 'before' in l && l.before);
    expect(before).toEqual([
      { until: 1930, wide: 500 },
      { until: 1930, wide: 500 },
      // where it runs into the lake it is as wide as the river that comes from there
      { until: 1964, wide: 700, ends: [700, 500] },
    ]);
  });
  it('widen evenly from the middle of one part to the middle of the next', () => {
    const free = (wide: number, from: number, long: number) => [0, wide, 0, [from, 0, long, 0], 2];
    const all = { step: 0.001, kinds: ['river'], names: ['Thames'] };
    const parts = [free(100, 0, 300), free(200, 300, 100), free(80, 400, 200)];
    const { lines } = riversOf({ ...all, squares: { '0-0': parts } } as never);
    const near = (all: readonly number[] | undefined) => all?.map((v) => Math.round(v * 10) / 10);
    // the first part is three times as long as the second, so most of the way to that one's middle lies in the first
    expect(lines.map((l) => near(l.ends))).toEqual([
      [100, 175],
      [175, 160],
      [160, 80],
    ]);
    expect(lines.every((l) => l.of.wide === 100 || l.of.wide === 80)).toBe(true);
  });
  it('are equally wide on both sides of every place where two parts meet', () => {
    const { squares } = read('rivers.json') as {
      squares: Record<string, [number, number, number, number[], number][]>;
    };
    const ends = new Map<string, number[]>();
    Object.values(squares)
      .flat()
      .forEach(([, , , points, river], n) => {
        const { wide, ends: own = [wide, wide], before } = rivers.lines[n]!;
        if (before) return;
        const at = [0, 0];
        points.forEach((v, i) => {
          at[i % 2]! += v;
          if (i !== 1 && i !== points.length - 1) return;
          const key = `${river} ${at}`;
          ends.set(key, [...(ends.get(key) ?? []), own[i === 1 ? 0 : 1]]);
        });
      });
    const pairs = [...ends.values()].filter((all) => all.length === 2) as [number, number][];
    expect(pairs.length).toBeGreaterThan(20_000);
    for (const [a, b] of pairs) expect(a).toBeCloseTo(b, 6);
  });
  it('run through a lake as they did before its dam, without its arms', () => {
    const arms = rivers.lines.filter((l) => 'before' in l && l.before!.wide === 0);
    const there = rivers.lines.filter((l) => !arms.includes(l));
    expect(arms.length).toBeGreaterThan(400);
    // from Khartoum to Cairo, from point to point of the lines that were there before there was a Lake Nasser
    const next = new Map<string, Set<string>>();
    const spot = (x: number, y: number): string => `${Math.round(x * 1000)} ${Math.round(y * 1000)}`;
    for (const { line } of there)
      for (let i = 2; i < line.length; i += 2) {
        const [a, b] = [spot(line[i - 2]!, line[i - 1]!), spot(line[i]!, line[i + 1]!)];
        for (const [p, q] of [
          [a, b],
          [b, a],
        ] as const)
          next.set(p, (next.get(p) ?? new Set()).add(q));
      }
    const near = (lon: number, lat: number): string =>
      [...next.keys()].reduce((best, k) => {
        const far = (p: string): number => {
          const [x, y] = p.split(' ').map(Number) as [number, number];
          return Math.hypot(x / 1000 - lon, y / 1000 - lat);
        };
        return far(k) < far(best) ? k : best;
      });
    const seen = new Set([near(32.5, 15.8)]);
    for (const p of seen) for (const q of next.get(p) ?? []) seen.add(q);
    expect(seen.has(near(31.23, 29.9))).toBe(true);
    // an arm of that lake is water now, and was dry land
    const { line } = arms.find(
      (l) => Math.hypot(l.line[0]! - 32.4, l.line[1]! - 22.6) < 0.5 && l.wide > 500,
    )!;
    const end: LonLat = [line.at(-2)!, line.at(-1)!];
    const start: LonLat = [line[0]!, line[1]!];
    const free = seen.has(spot(...start)) ? end : start;
    expect(wet(free, 1500, 1990)).toBeGreaterThan(0.1);
    expect(wet(free, 1500, 1900)).toBe(0);
  });
  it('come in place of the made-up ones only for as long as the map of today holds', () => {
    const at: LonLat = [-59.0, -3.27];
    const known = land.look({ at, eye: [0, 0, 9000], fine: 1 / 400, reach: 4000, year: 2020, whole: true });
    const old = land.look({ at, eye: [0, 0, 9000], fine: 1 / 400, reach: 4000, year: -100e6, whole: true });
    const widest = (tiles: typeof known): number => Math.max(...tiles.flatMap((t) => [...t.ground.half]));
    expect(widest(known)).toBeGreaterThan(900);
    expect(widest(old)).toBeLessThan(600);
  });
  it('are whole, and never lie on the same side as the one that they run into', () => {
    const { squares, names } = read('rivers.json') as {
      squares: Record<string, [number, number, number, number[], number][]>;
      names: string[];
    };
    const parts = Object.values(squares).flat();
    const long = new Map<string, number>();
    rivers.lines.forEach(({ of }, n) => {
      const name = names[parts[n]![2]]!;
      long.set(name, Math.max(long.get(name) ?? 0, of.long));
    });
    for (const [name, least] of Object.entries({
      Nile: 2000,
      Amazonas: 1500,
      Yangtze: 3000,
      Rhine: 700,
      Mississippi: 1800,
    }))
      expect(long.get(name)! / 1000, name).toBeGreaterThan(least);
    // of all the places where one of them ends in another, there are few where the two could not be told apart
    const ends = new Map<string, Set<number>>();
    for (const [, , , points, river] of parts) {
      const at = [0, 0];
      points.forEach((v, i) => {
        at[i % 2]! += v;
        if (i === 1 || i === points.length - 1)
          ends.set(at.join(), (ends.get(at.join()) ?? new Set()).add(river));
      });
    }
    const meet = [...ends.values()].filter((all) => all.size === 2);
    const alike = meet.filter((all) => new Set([...all].map((n) => n % 2)).size === 1);
    expect(meet.length).toBeGreaterThan(1000);
    expect(alike.length / meet.length).toBeLessThan(0.05);
  });
  it('make a strip of the desert green, and leave the rest of it dry', () => {
    const people = {
      ...{ livings: read('livings.json'), ways: read('ways.json') },
      ...{ totals: read('totals.json'), kinds: tables.kinds },
    };
    const peopled = new Land(wholeEarth(tables, { coasts, rivers, people }) as Nature);
    const fields = (at: LonLat, year: number): number => {
      const { setting } = peopled.rules(at, year)!;
      return setting.patches.find((p) => p.cover === 'field')?.share ?? 0;
    };
    // by the Nile south of Cairo, and forty kilometres east of it
    expect(peopled.rules([31.25, 29.5], 1300)!.setting.id).toMatch(/^zone-wet-grass\/Egypt/);
    expect(fields([31.25, 29.5], 1300)).toBeGreaterThan(0.4);
    expect(peopled.rules([31.7, 29.5], 1300)!.setting.id).toMatch(/^zone-desert\/Egypt/);
    expect(fields([31.7, 29.5], 1300)).toBeLessThan(0.01);
    // the same land before anybody farmed there
    expect(fields([31.25, 29.5], -9000)).toBe(0);
  });
  it('leave no tree standing in the water', () => {
    const at: LonLat = [-59.0, -3.27];
    let standing = 0;
    const tiles = land.look({ at, eye: [0, 0, 9000], fine: 1 / 400, reach: 4500, year: 2020, whole: true });
    for (const { things, ground } of tiles) {
      expect(ground.patch.some((p) => p === WATER || p >= 0)).toBe(true);
      for (const { kind, first, count } of things.runs) {
        if (
          !tables.kinds.some((k: { id: string; shape: string }) => k.id === kind && k.shape === 'broadleaf')
        )
          continue;
        for (let i = first; i < first + count; i++) {
          const [x, y] = [things.at[i * 3]!, things.at[i * 3 + 1]!];
          let [near, k] = [Infinity, 0];
          for (let n = 0; n < ground.n ** 2; n++) {
            const far = Math.hypot(ground.at[n * 3]! - x, ground.at[n * 3 + 1]! - y);
            if (far < near) [near, k] = [far, n];
          }
          if (ground.bank[k]! < -near - 80) standing++;
        }
      }
    }
    expect(standing).toBe(0);
  });
});
