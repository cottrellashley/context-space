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
  /** How wide the river is that runs nearest to a spot, and how far away it is, in kilometres. */
  const nearest = (lon: number, lat: number): { wide: number; far: number } => {
    let best = { wide: 0, far: Infinity };
    const flat = Math.cos((lat * Math.PI) / 180);
    for (const parts of Object.values<[number, number, number, number[]][]>(rivers.squares))
      for (const [, wide, , line] of parts) {
        let [x, y] = [line[0]! * rivers.step - lon, line[1]! * rivers.step - lat];
        if (Math.hypot(x, y) > 12) continue;
        for (let i = 2; i < line.length; i += 2) {
          const [dx, dy] = [line[i]! * rivers.step, line[i + 1]! * rivers.step];
          const [ax, bx] = [x * flat, dx * flat];
          const along = Math.min(1, Math.max(0, -(ax * bx + y * dy) / (bx * bx + dy * dy || 1)));
          const far = Math.hypot(ax + bx * along, y + dy * along) * 111.2;
          if (far < best.far) best = { wide, far };
          [x, y] = [x + dx, y + dy];
        }
      }
    return best;
  };
  it('run by the great cities that stand on them', () => {
    for (const [name, lon, lat] of [
      ['Rome', 12.47, 41.89],
      ['Florence', 11.25, 43.77],
      ['Seville', -6.0, 37.39],
      ['Prague', 14.41, 50.08],
      ['Moscow', 37.62, 55.75],
      ['Frankfurt', 8.68, 50.11],
      ['Babylon', 44.42, 32.54],
      ['Luoyang', 112.45, 34.62],
      ['Lahore', 74.31, 31.58],
      ['Bangkok', 100.49, 13.75],
      ['Ayutthaya', 100.57, 14.35],
      ['Shanghai', 121.49, 31.23],
    ] as const)
      expect(nearest(lon, lat).far, name).toBeLessThan(6);
  });
  it('get wider on their way, as the Thames does', () => {
    const [oxford, bridge, mouth] = [nearest(-1.26, 51.74), nearest(-0.088, 51.508), nearest(0.4, 51.46)];
    expect(oxford.wide).toBeLessThan(80);
    expect(bridge.wide).toBeGreaterThan(180);
    expect(bridge.wide).toBeLessThan(320);
    expect(mouth.wide).toBeGreaterThan(600);
  });
  it('know when a lake that they run through was made', () => {
    const made = (square: string): Set<number> =>
      new Set(rivers.squares[square].filter((p: number[]) => p.length === 7).map((p: number[]) => p[5]));
    // Lake Nasser, and the reservoirs of the Dnieper
    expect(made('30 20')).toContain(1970);
    // Lake Assad, Itaipu and Tucuruí, which the coasts don't have, and Lake Mead and Bratsk, which they do
    const others = { '35 35': 1974, '-55 -25': 1984, '-50 -5': 1984, '-115 35': 1935, '100 50': 1964 };
    for (const [square, year] of Object.entries(others)) expect(made(square), square).toContain(year);
    for (const year of [1932, 1956, 1964]) expect([...made('30 45'), ...made('35 45')]).toContain(year);
    for (const [kind, , , , , ...more] of Object.values<number[][]>(rivers.squares).flat())
      expect(more.length).toBe(['lake', 'arm'].includes(rivers.kinds[kind!]) ? 2 : 0);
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
