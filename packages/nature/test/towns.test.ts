import { Land } from '@hkp/grow';
import { describe, expect, it } from 'vitest';
import kinds from '../src/data/kinds.json' with { type: 'json' };
import livings from '../src/data/livings.json' with { type: 'json' };
import settings from '../src/data/settings.json' with { type: 'json' };
import totals from '../src/data/totals.json' with { type: 'json' };
import cities from '../src/data/towns.json' with { type: 'json' };
import ways from '../src/data/ways.json' with { type: 'json' };
import zones from '../src/data/zones.json' with { type: 'json' };
import {
  type Cities,
  cityIn,
  cityWide,
  type People,
  type Tables,
  townsOf,
  wholeEarth,
} from '../src/index.ts';

const t = { settings, kinds, zones } as unknown as Tables;
const people = { livings, ways, totals, kinds } as unknown as People;
const known = cities as unknown as Cities;
const all = known.towns;
const houses = new Set(kinds.filter((k) => k.shape === 'house').map((k) => k.id));

describe('how wide a city was', () => {
  it('goes by how many lived in it, who had more room once there were trains', () => {
    // 25,000 on a square kilometre, as if it were round
    expect(cityWide(25_000, 1500)).toBeCloseTo(1128, 0);
    expect(cityWide(100_000, 1500)).toBeCloseTo(2 * cityWide(25_000, 1500));
    expect(cityWide(25_000, 1790)).toBe(cityWide(25_000, -3000));
    expect(cityWide(25_000, 2020)).toBeCloseTo(cityWide(125_000, 1500));
    expect(cityWide(0, 1500)).toBe(0);
  });
  it('is the same for the ground as it is for the globe, in every year', () => {
    const town = { name: 'London', at: [0, 51.5] as const, people: [1700, 550_000, 1900, 6_480_000] };
    const { wide } = townsOf({ towns: [town] }).all[0]!;
    expect(wide.map(([year]) => year)).toEqual([1700, 1800, 1900]);
    for (const [year, metres] of wide) {
      const many = 550_000 * (6_480_000 / 550_000) ** ((year - 1700) / 200);
      expect(metres).toBeCloseTo(cityWide(many, year), 6);
    }
  });
});

describe('the table of the towns', () => {
  it('has the years of each in order, and nothing before it was there', () => {
    expect(all.length).toBeGreaterThan(1600);
    for (const { name, at, people: list } of all) {
      const years = list.filter((_, i) => i % 2 === 0);
      expect(years, name).toEqual([...new Set(years)].sort((a, b) => a - b));
      expect(Math.max(...list.filter((_, i) => i % 2)), name).toBeGreaterThan(500);
      expect(Math.abs(at[0]) <= 180 && Math.abs(at[1]) <= 75, name).toBe(true);
    }
  });
});

describe('what one says of a city', () => {
  const [byzantium] = [all.findIndex((c) => c.name === 'Istanbul')];
  it('is the name that it had then', () => {
    const names = [-50, 1000, 1929, 1930, 2020].map((year) => cityIn(known, byzantium, year).name);
    expect(names).toEqual(['Byzantium', 'Constantinople', 'Constantinople', 'Istanbul', 'Istanbul']);
  });
  it('is how many lived there, also between two years that somebody counted in', () => {
    const at = [0, 0] as const;
    const towns = [{ name: 'One', at, people: [1000, 0, 1100, 10_000, 1200, 40_000, 1300, 0] }];
    const many = (year: number): number => Math.round(cityIn({ towns }, 0, year).people);
    expect([900, 1050, 1100, 1150, 1200, 1250, 1300, 1900].map(many)).toEqual([
      ...[0, 5000, 10_000, 20_000],
      ...[40_000, 20_000, 0, 0],
    ]);
    expect(cityIn(known, byzantium, 550).people).toBeGreaterThan(200_000);
  });
  it('has its old names in the order of their years', () => {
    const before = all.filter((c) => c.old);
    expect(before.length).toBeGreaterThan(200);
    for (const { name, old = [] } of before) {
      const years = old.map(([, until]) => until);
      expect(years, name).toEqual([...new Set(years)].sort((a, b) => a - b));
      expect(old.at(-1)![0], name).not.toBe(name);
    }
  });
});

describe('the ground where a city stood', () => {
  const land = new Land(wholeEarth(t, { people, towns: townsOf(known) }));
  const patch = (at: readonly [number, number], year: number) => land.rules(at, year)?.patch;

  it('is a town with houses at every one of them', () => {
    const without: string[] = [];
    for (const { name, at, people: list } of all.filter((_, i) => i % 12 === 0)) {
      const years = list.filter((_, i) => i % 2 === 0 && list[i + 1]! > 0);
      for (const year of new Set([years[0]!, years[years.length >> 1]!, years.at(-1)!])) {
        const at1 = patch(at, year + 0.5);
        // a river may run through the middle
        if (!at1 || at1.like === 'water') continue;
        if (at1.cover !== 'town' || !at1.holds.some((h) => houses.has(h.kind)))
          without.push(`${name} ${year}`);
      }
    }
    expect(without).toEqual([]);
  });
  it('has the houses of its own place and time', () => {
    const at = (name: string, year: number) => {
      const town = all.find((c) => c.name === name && c.people.some((_, i) => i % 2 && c.people[i]! > 0))!;
      const own = patch(town.at, year)!;
      expect(own.cover, name).toBe('town');
      return own.holds.map((h) => h.kind).filter((k) => houses.has(k));
    };
    const [athens, baghdad] = [at('Athens', -430), at('Baghdad', 900)];
    expect(athens).not.toEqual(baghdad);
    expect(at('Athens', 2020)).not.toEqual(athens);
  });
  it('is only as large as the town was', () => {
    const rome = all.find((c) => c.name === 'Rome')!;
    const covers = (year: number, north: number) =>
      patch([rome.at[0], rome.at[1] + north / 111_200], year)?.cover;
    expect(covers(100, 2000)).toBe('town');
    // a thousand years later cows stood between the ruins there
    expect(covers(1300, 2000)).not.toBe('town');
    expect(covers(1980, 7000)).toBe('town');
  });
});
