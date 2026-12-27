import { readFileSync } from 'node:fs';
import { Land, type Nature } from '@hkp/grow';
import { describe, expect, it } from 'vitest';
import { greyOf, heightsOf, wholeEarth } from '../src/index.ts';

const file = (name: string) => readFileSync(new URL(`../src/data/${name}`, import.meta.url));
const read = (name: string) => JSON.parse(file(name).toString('utf8'));
const coasts = JSON.parse(
  readFileSync(new URL('../../assets/src/earth/data/today.json', import.meta.url), 'utf8'),
);

describe('the heights of the land', async () => {
  const { wide, high, grey } = await greyOf(new Uint8Array(file('heights.png')));
  const heights = heightsOf(read('heights.json'), grey, read('lines.json'));
  const of = (map: ArrayLike<number>, cell: number, lon: number, lat: number): number =>
    map[Math.floor((90 - lat) / cell) * (360 / cell) + Math.floor((lon + 180) / cell)]!;

  it('are read from the picture as they are', () => {
    expect([wide, high]).toEqual([1440, 1440]);
    expect(of(heights.mean, 0.25, 88, 33)).toBeGreaterThan(4500);
    expect(of(heights.mean, 0.25, 4.9, 52.4)).toBeLessThan(10);
    expect(of(heights.rough, 0.25, 7.7, 46)).toBeGreaterThan(400);
    expect(of(heights.mean, 0.25, -40, 30)).toBe(0);
  });
  it('have trees that end below the rock, and snow above it, at any place', () => {
    const [grass, rock, snow] = heights.above;
    for (let k = 0; k < grass.from.length; k++) {
      expect(grass.from[k]!).toBeLessThan(rock.from[k]!);
      expect(rock.from[k]!).toBeLessThan(snow.from[k]!);
    }
    expect(of(snow.from, 5, 8, 47)).toBeGreaterThan(2500);
    expect(of(snow.from, 5, 8, 47)).toBeLessThan(3300);
    expect(of(snow.from, 5, 20, 78)).toBeLessThan(700);
  });

  const nature: Nature = wholeEarth(
    { settings: read('settings.json'), kinds: read('kinds.json'), zones: read('zones.json') },
    coasts,
    undefined,
    heights,
  );
  const land = new Land(nature);
  const grown = (lon: number, lat: number, across: number, year: number) => {
    const look = { at: [lon, lat] as const, eye: [0, 0, across] as const, fine: 1 / 300, reach: across / 2 };
    const all = land.look({ ...look, year, whole: true }).flatMap(({ ground: { at } }) => {
      return Array.from({ length: at.length / 3 }, (_, k) => at[k * 3 + 2]!);
    });
    const mean = all.reduce((a, b) => a + b, 0) / all.length;
    return { mean, least: Math.min(...all), most: Math.max(...all) };
  };
  it('are those of the land that is grown, with mountains where there are any', () => {
    const [alps, plain] = [grown(7.7, 46, 60_000, 2020), grown(5.5, 52.3, 60_000, 2020)];
    expect(alps.most).toBeGreaterThan(3500);
    expect(alps.least).toBeLessThan(1800);
    // over a whole range they are as high as the map says
    const steps = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
    const cells = steps.flatMap((x) => steps.map((y) => of(heights.mean, 0.25, -106 + x, 39.5 + y)));
    const known = cells.reduce((a, b) => a + b, 0) / cells.length;
    expect(Math.abs(grown(-106, 39.5, 200_000, 2020).mean / known - 1)).toBeLessThan(0.15);
    expect(plain.most).toBeLessThan(120);
  });
  it('put snow on what is higher than its line, and nothing of it below', () => {
    const at = [7.7, 46] as const;
    const tiles = land.look({
      at,
      eye: [0, 0, 40_000],
      fine: 1 / 300,
      reach: 20_000,
      year: 2020,
      whole: true,
    });
    const line = of(heights.above[2].from, 5, 7.7, 46);
    let [snow, wrong] = [0, 0];
    for (const { ground, above } of tiles)
      ground.patch.forEach((part, k) => {
        const high = ground.at[k * 3 + 2]!;
        const white = part <= -5 && above[-5 - part]!.made === 'snow';
        if (white) snow++;
        if (white ? high < line - 700 : part >= 0 && high > line + 700) wrong++;
      });
    expect(snow).toBeGreaterThan(200);
    expect(wrong).toBe(0);
  });
  it('do not count in an age when the land lay otherwise', () => {
    expect(grown(7.7, 46, 60_000, -100e6).most).toBeLessThan(1000);
  });
});
