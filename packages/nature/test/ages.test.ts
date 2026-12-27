import { Land } from '@hkp/grow';
import { describe, expect, it } from 'vitest';
import today from '../../assets/src/earth/data/today.json' with { type: 'json' };
import { type Ages, landIn, landThen, OLDER, settingAt, type Tables, wholeEarth } from '../src/index.ts';

const file = async (name: string) => (await import(`../src/data/${name}.json`)).default;
const ages: Ages = await file('ages');
const t = {
  ...{ settings: await file('settings'), kinds: await file('kinds'), zones: await file('zones') },
} as Tables;
const land = new Land(wholeEarth(t, { coasts: today, ages }));
const id = (lon: number, lat: number, year: number): string | undefined =>
  land.rules([lon, lat], year)?.setting.id;

/** Spots all over the Earth, of which the map says the same as of all cells round them. */
const clear = (ago: number, many: number) =>
  Array.from({ length: many }, (_, k) => [
    ((k * 0.618034) % 1) * 360 - 180,
    Math.asin((((k * 0.7548777) % 1) * 2 - 1) * 0.93) * 57.29,
  ]).flatMap(([lon, lat]) => {
    const own = landThen(ages, lon!, lat!, ago)!;
    const same = [-2, -1, 0, 1, 2].every((x) =>
      [-2, -1, 0, 1, 2].every((y) => {
        const next = landThen(ages, lon! + x, lat! + y, ago)!;
        return next.north[0] === own.north[0] && (next.kind === 'land') === (own.kind === 'land');
      }),
    );
    return same ? [{ lon: lon!, lat: lat!, own }] : [];
  });

it('can say of every square at once whether it was land', () => {
  const n = ages.ages.findIndex((a) => a.ago > 85e6);
  const { ago } = ages.ages[n]!;
  const land = landIn(ages, n);
  const [wide, tall] = [360 / ages.cell, 180 / ages.cell];
  expect(land).toHaveLength(wide * tall);
  for (let k = 0; k < land.length; k += 37) {
    const [lon, lat] = [((k % wide) + 0.5) * ages.cell - 180, 90 - (Math.floor(k / wide) + 0.5) * ages.cell];
    expect(!!land[k], `${lon} ${lat}`).toBe(landThen(ages, lon, lat, ago)!.kind === 'land');
  }
});

describe('the whole Earth in older ages', () => {
  it('has the seas that came and went over the land', () => {
    // a sea went over the middle of North America, and one over the Sahara
    expect([-120e6, -90e6, -70e6, -10e6, 1500].map((y) => id(-99, 39, y)!.includes('sea'))).toEqual([
      ...[false, true, false, false, false],
    ]);
    expect([-120e6, -90e6, -10e6].map((y) => id(16, 20, y)!.includes('sea'))).toEqual([false, true, false]);
  });
  // none of these is a time in which one sort of land turns into the next
  it.each([10, 40, 80, 120, 170, 220, 320, 370, 410, 520, 600, 900, 1500])(
    'has what the tables have for a spot %d million years ago',
    (millions) => {
      const ago = millions * 1e6;
      const spots = clear(ago, 600);
      expect(spots.length).toBeGreaterThan(60);
      for (const { lon, lat, own } of spots) {
        const laid = (own.north[0] + own.north[1]) / 2;
        const year = -ago;
        const found = settingAt(t, { lon, lat, year, laid, land: own.kind === 'land' })!;
        expect(id(lon, lat, year)?.split('/')[0], `${lon} ${lat}`).toBe(found.setting.id);
      }
    },
  );
  it('keeps the old coast of Philadelphia, though the map is too coarse for it', () => {
    for (const year of [-67.5e6, -66.1e6]) {
      expect(id(-75.15, 39.95, year)).toBe('appalachia-coast-late-cretaceous');
      expect(id(-74.9, 39.75, year)).toMatch(/sea|shelf/);
    }
    expect(id(-75.15, 39.95, -66.04e6)).toBe('after-the-impact');
  });
  it('has nothing of a later age before the impact', () => {
    for (let k = 0; k < 60; k++)
      expect(id(-76 - (k % 10) / 3, 41 + k / 60, -66.051e6)).toMatch(/late-cretaceous|cretaceous-sea/);
  });
  it('is not needed after the last of them', () => {
    const without = new Land(wholeEarth(t, { coasts: today }));
    for (let k = 0; k < 80; k++) {
      const at = [((k * 0.618034) % 1) * 360 - 180, ((k * 0.7548777) % 1) * 150 - 75] as const;
      for (const year of [OLDER + 1000, -20_000, 1500])
        expect(land.rules(at, year)?.setting.id.split('/')[0]).toBe(
          without.rules(at, year)?.setting.id.split('/')[0],
        );
    }
  });
});
