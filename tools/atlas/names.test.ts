import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { named } from './cities.ts';
import { namesOf } from './names.ts';

interface Sheet {
  readonly name: readonly string[];
  readonly from: readonly number[];
  readonly to: readonly number[];
}
const folder = new URL('../../public/atlas/cities/', import.meta.url);

describe('what cities were called', () => {
  it('reads the names and their years from one line', () => {
    expect(namesOf('Daliang -225 Kaifeng')).toEqual([
      { name: 'Daliang', from: -Infinity },
      { name: 'Kaifeng', from: -225 },
    ]);
    expect(namesOf('St. Louis')).toEqual([{ name: 'St. Louis', from: -Infinity }]);
  });

  it('cuts a mark in the year of a new name, and lets the city grow on through it', () => {
    const cut = named(
      { from: 1900, to: 2000, across: [100, 400], size: [1000, 4000] },
      namesOf('Tsaritsyn 1925 Stalingrad 1961 Volgograd'),
    );
    expect(cut.map((c) => [c.name, c.from, c.to])).toEqual([
      ['Tsaritsyn', 1900, 1925],
      ['Stalingrad', 1925, 1961],
      ['Volgograd', 1961, 2000],
    ]);
    const sizes = cut.flatMap((c) => c.size ?? []);
    expect(sizes[0]).toBe(1000);
    expect(sizes[5]).toBeCloseTo(4000);
    expect(sizes[1]).toBe(sizes[2]);
    expect(sizes[3]).toBe(sizes[4]);
    expect(sizes[1]).toBeCloseTo(1000 * 4 ** 0.25);
  });

  it('leaves a mark without end as wide as it is', () => {
    const cut = named({ from: 1900, to: Infinity, across: 100 }, namesOf('Tilsit 1946 Sovetsk'));
    expect(cut).toEqual([
      { name: 'Tilsit', from: 1900, to: 1946, across: 100 },
      { name: 'Sovetsk', from: 1946, to: Infinity, across: 100 },
    ]);
  });

  it('has the name of the time on the map', () => {
    const marks = readdirSync(folder)
      .filter((f) => /^\d+\.json$/.test(f))
      .flatMap((f) => {
        const s = JSON.parse(readFileSync(new URL(f, folder), 'utf8')) as Sheet;
        return s.name.map((name, i) => ({ name, from: s.from[i]!, to: s.to[i]! ?? Infinity }));
      });
    const there = (name: string, year: number): boolean =>
      marks.some((m) => m.name === name && m.from <= year && m.to >= year);
    for (const [name, year, not] of [
      ['Sparta', -430, 'Sparti'],
      ['Saigon', 1950, 'Ho Chi Minh City'],
      ['Leningrad', 1950, 'Saint Petersburg'],
      ['Saint Petersburg', 1850, 'Leningrad'],
      ['Buda', 1500, 'Budapest'],
      ['Constantinople', 1000, 'Istanbul'],
      ['Edo', 1750, 'Tokyo'],
      ['Pataliputra', -400, 'Patna'],
      ['Tenochtitlan', 1510, 'Mexico City'],
      ['Chang’an', 700, 'Xi’an'],
      ['Bombay', 1900, 'Mumbai'],
    ] as const) {
      expect(there(name, year), `${name} in ${year}`).toBe(true);
      expect(there(not, year), `${not} in ${year}`).toBe(false);
    }
  });
});
