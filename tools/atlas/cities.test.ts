import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Contents, Sheet } from '../../packages/finder/src/index.ts';
import type { Cities } from '../../packages/nature/src/towns.ts';
import { agreed, turnOf } from './cities.ts';
import { lifeOf } from './towns.ts';

const read = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
const { towns } = read<Cities>('../../packages/nature/src/data/towns.json');
const folder = '../../public/atlas/cities/';
const { count } = read<Contents>(`${folder}contents.json`);
const marks = readdirSync(new URL(folder, import.meta.url))
  .filter((f) => /^\d+\.json$/.test(f))
  .flatMap((f) => {
    const s = read<Sheet>(`${folder}${f}`);
    return s.id.map((id, i) => ({
      ...{ id, name: s.name[i]!, from: s.from[i]!, to: s.to[i] ?? Number.POSITIVE_INFINITY },
      at: [s.at[i * 2]!, s.at[i * 2 + 1]!] as const,
      many: s.size?.[i * 2] ?? 0,
    }));
  });
/** How many lived in a town of the table in a year. */
function livedIn({ people }: Cities['towns'][number], year: number): number {
  const i = people.findLastIndex((y, k) => k % 2 === 0 && y <= year);
  if (i < 0) return 0;
  const [from, a, to, b] = people.slice(i, i + 4) as [number, number, number | undefined, number];
  if (to === undefined) return a;
  const part = (year - from) / (to - from);
  return a && b ? a * (b / a) ** part : a + (b - a) * part;
}
const metres = (a: readonly [number, number], b: readonly [number, number]): number =>
  Math.hypot((a[0] - b[0]) * Math.cos((a[1] * Math.PI) / 180), a[1] - b[1]) * 111_200;

describe('how many people lived in a city', () => {
  it('meets two books that do not agree half way, in every year that either of them has', () => {
    const [one, other] = [
      new Map([
        [1000, [100]],
        [1100, [400]],
      ]),
      new Map([[1050, [50]]]),
    ];
    const { years, people } = agreed([one, other]);
    expect(years).toEqual([1000, 1050, 1100]);
    // the first book has 200 for the year in between
    [100, 100, 400].forEach((n, i) => void expect(people[i]).toBeCloseTo(n));
  });
  it('does not take a city of our own time back into the years when it was small', () => {
    expect(turnOf(1300, 1970)).toBe(1850);
    expect(turnOf(1750, 2020)).toBe(1900);
    expect(turnOf(900, 1400)).toBe(1250);
    expect(lifeOf({ years: [1600, 1950], people: [30_000, 500_000] })).toEqual([
      [1570, 0],
      [1600, 30_000],
      [1850, 30_000],
      [1950, 500_000],
    ]);
  });
  it('knows nothing of a city that nobody counted for a thousand years', () => {
    expect(lifeOf({ years: [100, 1300], people: [75_000, 25_000] })).toEqual([
      [70, 0],
      [100, 75_000],
      [250, 75_000],
      [300, 0],
      [1270, 0],
      [1300, 25_000],
      [1450, 25_000],
      [1500, 0],
    ]);
  });
  it('begins in the year that a record has for it', () => {
    const years = lifeOf({ years: [1750, 1800, 1850], people: [13_000, 40_000, 123_000] }, 1682);
    // it grew by equal shares, so the year in between says nothing new
    expect(years).toEqual([
      [1682, 500],
      [1750, 13_000],
      [1850, 123_000],
    ]);
  });
});

describe('the marks on the globe and the towns on the ground', () => {
  it('are of as many people in the same places', () => {
    expect(marks.length).toBe(count);
    const off: string[] = [];
    let asked = 0;
    for (const { name, from, at, many } of marks) {
      if (!many || from === null) continue;
      asked++;
      // the mark of a record stands in its own place, which may be the other end of the town
      const near = towns.filter((t) => Math.abs(t.at[1] - at[1]) < 0.3 && metres(t.at, at) < 25_000);
      if (!near.some((t) => Math.abs(Math.log(livedIn(t, from) / many)) < 0.09))
        off.push(`${name} ${from}: ${many}, not ${near.map((t) => `${t.name} ${livedIn(t, from)}`)}`);
    }
    expect(asked).toBeGreaterThan(10_000);
    expect(off).toEqual([]);
  });
  it.each([
    ['Córdoba', -4.78, 37.89],
    ['Allentown', -75.49, 40.61],
    ['Majapahit', 112.39, -7.54],
    ['Barrow-in-Furness', -3.23, 54.11],
    ['Mönchengladbach', 6.44, 51.19],
    ['Djenné', -4.55, 13.91],
    ['Hippo Regius', 7.75, 36.88],
    ['Chittorgarh', 74.65, 24.89],
    ['Garhgaon', 94.75, 26.94],
    ['Huining', 126.97, 45.5],
    ['Kalyani', 76.95, 17.87],
    ['Bolghar', 49.06, 54.98],
    ['Mrauk U', 93.19, 20.59],
    ['Rochefort', -0.97, 45.94],
  ] as const)('have %s where it is', (name, lon, lat) => {
    const near = (at: readonly [number, number]) => metres(at, [lon, lat]) < 5000;
    expect(marks.some((m) => m.name === name && near(m.at))).toBe(true);
    expect(towns.some((t) => t.name === name && near(t.at))).toBe(true);
  });
  it('have two cities of one name in their own places', () => {
    const kish = marks.filter((m) => m.name === 'Kish');
    expect(kish.filter((m) => m.from < 500).every((m) => m.at[1] > 32)).toBe(true);
    expect(kish.filter((m) => m.from > 500).every((m) => m.at[1] < 27)).toBe(true);
    expect(new Set(kish.map((m) => m.id)).size).toBe(2);
  });
});
