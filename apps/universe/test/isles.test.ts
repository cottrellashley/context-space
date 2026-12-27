import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sources } from '../../../packages/assets/src/sources.ts';
import { type Held, islesOf, isletsOf } from '../src/isles.ts';
import { area, inside, steps } from '../src/shapes.ts';

const DATA = new URL('../../../packages/assets/src/history/data/', import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(new URL(name, DATA), 'utf8'));
const isles = islesOf(read('islands.json'));

/** What the nations of a file had, with their names in place of numbers. */
function map(file: string) {
  const data = read(file);
  const lines: number[][] = data.lines.map((l: number[]) => steps(l, data.step));
  const names: string[] = [];
  const held: Held[] = data.spans.map(
    (s: { polity: string; from: number; to: number; rings: number[][] }, id: number) => {
      names.push(s.polity);
      const rings = s.rings.map((r) =>
        r.flatMap((l) => {
          const line = lines[l < 0 ? ~l : l]!;
          const points = line.flatMap((v, i) => (i % 2 ? [] : [[v, line[i + 1]!]]));
          return (l < 0 ? points.reverse() : points).slice(0, -1).flat();
        }),
      );
      return { id, from: s.from, to: s.to, rings };
    },
  );
  const some = isletsOf(held, isles);
  return (lon: number, lat: number, year: number): string[] => [
    ...new Set(
      some
        .filter((s) => s.from <= year && s.to > year && s.rings.some((r) => inside(r, lon, lat)))
        .map((s) => names[s.id]!),
    ),
  ];
}

describe('the islands that the maps of the nations leave out', () => {
  it('belong to whoever has the main land of their country', () => {
    const now = map('borders-15.json');
    expect(now(27.15, 35.55, 2020)).toEqual(['third-hellenic-republic']);
    expect(now(-90.43, -1.29, 2020)).toEqual(['republic-of-ecuador']);
    // on both sides of the edge of the map
    for (const lon of [179.7, -179.7]) {
      expect(now(lon, 71.2, 2020)).toEqual(['russian-federation']);
      expect(now(lon, 71.2, 1980)).toEqual(['union-of-soviet-socialist-republics']);
    }
  });
  it('are nobody’s before our time, but for the tip of Siberia', () => {
    const then = map('borders-12.json');
    expect(then(27.15, 35.55, 1880)).toEqual([]);
    expect(then(-175, 66.5, 1880)).toHaveLength(1);
  });
  it('name where they come from, with the terms', () => {
    for (const id of read('islands.json').sources) expect(sources[id]?.licence, id).toBeDefined();
  });
  it('each have an outline with land on its left, and a spot of their own', () => {
    for (const { rings, seats } of isles)
      rings.forEach((r, i) => {
        expect(Math.max(...r.map((v) => Math.abs(v)))).toBeLessThanOrEqual(180.0001);
        expect(area(r)).toBeGreaterThan(0);
        expect(inside(r, ...seats[i]!)).toBe(true);
      });
  });
  it('stay with a nation while its main land changes its shape', () => {
    const box = [0, 0, 10, 0, 10, 10, 0, 10];
    const held: Held[] = [
      { id: 7, from: 1900, to: 1980, rings: [box] },
      { id: 8, from: 1980, to: 9999, rings: [box] },
      { id: 9, from: 1900, to: 1940, rings: [box] },
      { id: 7, from: 1980, to: 1981, rings: [] },
      { id: 8, from: 1970, to: 1980, rings: [box] },
    ];
    const isle = { since: 1950, at: [5, 5] as const, rings: [[20, 0, 21, 0, 21, 1]], seats: [] };
    expect(isletsOf(held, [isle]).map(({ id, from, to }) => [id, from, to])).toEqual([
      [7, 1950, 1980],
      [8, 1970, 9999],
    ]);
  });
});
