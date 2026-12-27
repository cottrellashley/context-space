import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Ages, landThen } from '../src/index.ts';

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8'));
const ages: Ages = read('ages.json');
const then = (lon: number, lat: number, ago: number) => landThen(ages, lon, lat, ago)!;

describe('the ground in older ages', () => {
  it('has a whole row of cells everywhere', () => {
    for (const { ago, rows } of ages.ages) {
      expect(rows).toHaveLength(180 / ages.cell);
      for (const row of rows)
        expect(
          row.reduce((a, v, i) => a + (i % 2 ? v : 0), 0),
          `${ago}`,
        ).toBe(360 / ages.cell);
    }
  });
  it('knows what is known of it', () => {
    // India was south of the equator, a sea ran through North America, and the Sahara lay near the south pole
    expect(then(78, 20, 90e6).north[1]).toBeLessThan(-15);
    expect(then(-100, 42, 90e6).kind).toBe('shallow');
    expect(then(5, 24, 440e6).north[1]).toBeLessThan(-55);
    expect(then(-30, 30, 90e6).kind).toBe('deep');
    expect(landThen(ages, 0, 0, 1000)).toBeUndefined();
  });
});
describe('the great rivers', () => {
  const rivers = read('rivers.json');
  it('begin in their own square and have a width', () => {
    for (const [name, parts] of Object.entries<[number, number, number, number[]][]>(rivers.squares)) {
      const [x, y] = name.split(' ').map(Number) as [number, number];
      for (const [kind, wide, whom, line] of parts) {
        expect(rivers.kinds[kind]).toBeDefined();
        expect(rivers.names[whom]).toBeDefined();
        expect(wide).toBeGreaterThanOrEqual(30);
        expect(line.length % 2).toBe(0);
        expect(Math.hypot(line[0]! * rivers.step - x - 2.5, line[1]! * rivers.step - y - 2.5)).toBeLessThan(
          8,
        );
      }
    }
  });
  it('have the Nile at Cairo, about 400 metres wide', () => {
    const near = (rivers.squares['30 25'] as [number, number, number, number[]][]).filter(([, , , l]) => {
      let [x, y, close] = [0, 0, false];
      for (let i = 0; i < l.length; i += 2) {
        [x, y] = [x + l[i]!, y + l[i + 1]!];
        close ||= Math.hypot(x * rivers.step - 31.23, y * rivers.step - 29.95) < 0.1;
      }
      return close;
    });
    expect(near.length).toBeGreaterThan(0);
    expect(Math.max(...near.map((p) => p[1]))).toBeGreaterThan(200);
  });
});
