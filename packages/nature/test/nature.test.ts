import { Land, type Nature } from '@hkp/grow';
import { describe, expect, it } from 'vitest';
import kinds from '../src/data/kinds.json' with { type: 'json' };
import settings from '../src/data/settings.json' with { type: 'json' };
import steps from '../src/data/steps.json' with { type: 'json' };
import zones from '../src/data/zones.json' with { type: 'json' };
import { rulesFor, settingAt, type Tables, zoneAt } from '../src/index.ts';
import type { Step } from '../src/types.ts';

const t = { settings, kinds, zones } as unknown as Tables;
const at = (lon: number, lat: number, year: number, land?: boolean) =>
  settingAt(t, { lon, lat, year, ...(land === undefined ? {} : { land }) });
const holds = (lon: number, lat: number, year: number) =>
  at(lon, lat, year)!.setting.patches.flatMap((p) => p.holds.map((h) => h.kind));

describe('what there would be at a place at a date', () => {
  it('has something for every place and date', () => {
    const years = [
      -4.4e9, -3e9, -2e9, -7e8, -6e8, -5e8, -4e8, -3e8, -2e8, -1e8, -66_049_000, -5e7, -1e7, -3e6, -1e5,
      -5000, 2000,
    ];
    for (const year of years)
      for (let lat = -88; lat < 90; lat += 16)
        for (let lon = -175; lon < 180; lon += 50)
          for (const land of [true, false]) {
            if (year > -9700 && land && !zoneAt(t.zones, lon, lat)) continue;
            expect(at(lon, lat, year, land), `${lon} ${lat} ${year} ${land}`).toBeDefined();
          }
  });
  it('takes the smallest one that fits', () => {
    expect(at(-75.15, 39.95, 1752)?.setting.id).toBe('philadelphia-town');
    expect(at(-75.4, 40.1, 1752)?.setting.id).toBe('delaware-valley-colonial');
    expect(at(-75.15, 39.95, -66_051_000)?.setting.id).toBe('appalachia-coast-late-cretaceous');
    expect(at(-75.15, 39.95, -66_049_500)?.setting.id).toBe('after-the-impact');
  });
  it('knows the kinds of country', () => {
    const of = (lon: number, lat: number) => zoneAt(t.zones, lon, lat)?.zone;
    expect([of(-62, -4), of(35, -2.5), of(10, 25), of(100, 65), of(-40, 72), of(-30, 30)]).toEqual([
      'rainforest',
      'savanna',
      'desert',
      'taiga',
      'ice',
      undefined,
    ]);
  });
  it('keeps the animals of one part of the world out of the others, and those of one time out of another', () => {
    const [africa, australia] = [holds(35, -2.5, 1500), holds(133, -15, 1500)];
    expect(australia).toContain('red-kangaroo');
    expect(africa).not.toContain('red-kangaroo');
    expect(holds(176, -39.5, 1300)).toContain('moa');
    expect(holds(176, -39.5, 1800)).not.toContain('moa');
  });
  it('keeps cod in the north Atlantic and the giant clam out of it', () => {
    expect(holds(-40, 50, 1500)).toContain('cod-atlantic');
    expect(holds(-20, -45, 1500)).not.toContain('cod-atlantic');
    expect(holds(-40, 10, 1500)).not.toContain('giant-clam');
    expect(holds(80, 5, 1500)).toContain('giant-clam');
  });
  it('has its winter in July in the south', () => {
    const heat = at(145, -37, 1500)!.setting.climate.heat;
    expect(heat[6]).toBeLessThan(heat[0]!);
  });
  it('can be grown', () => {
    for (const year of [1752, -66_051_000]) {
      const rules: Nature = rulesFor(t, at(-75.15, 39.95, year)!);
      expect(new Land(rules, { radius: 6_371_000 })).toBeDefined();
    }
  });
});

describe('what things are made of', () => {
  const all = new Map((steps as unknown as Step[]).map((s) => [s.id, s]));
  it('goes from what can be held to the Planck length, and always gets smaller', () => {
    for (const s of all.values()) {
      if (s.level !== 'thing') continue;
      let here = s;
      while (here.parts.length) {
        const next = all.get(here.parts.find((p) => p.way)!.of)!;
        expect(next.across[0], `${here.id} to ${next.id}`).toBeLessThan(here.across[1]);
        here = next;
      }
      expect(here.id).toBe('planck-length');
    }
  });
});
