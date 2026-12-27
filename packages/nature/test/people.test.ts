import { Land, type Nature } from '@hkp/grow';
import { describe, expect, it } from 'vitest';
import kinds from '../src/data/kinds.json' with { type: 'json' };
import livings from '../src/data/livings.json' with { type: 'json' };
import settings from '../src/data/settings.json' with { type: 'json' };
import totals from '../src/data/totals.json' with { type: 'json' };
import ways from '../src/data/ways.json' with { type: 'json' };
import zones from '../src/data/zones.json' with { type: 'json' };
import {
  type People,
  peopled,
  peopledAround,
  rulesFor,
  settingAt,
  type Tables,
  wholeEarth,
  zoneAt,
} from '../src/index.ts';

const t = { settings, kinds, zones } as unknown as Tables;
const p = { livings, ways, totals, kinds } as unknown as People;
const at = (lon: number, lat: number, year: number) => {
  const s = { lon, lat, year, land: true };
  return peopled(p, settingAt(t, s)!, s).setting;
};
const holds = (lon: number, lat: number, year: number) =>
  at(lon, lat, year).patches.flatMap((q) => q.holds.map((h) => h.kind));
const share = (lon: number, lat: number, year: number, cover: string) =>
  at(lon, lat, year).patches.reduce((a, q) => a + (q.cover === cover ? q.share : 0), 0);

describe('how people lived, laid over the land', () => {
  it('has fields by the Nile and next to none in the desert beside it', () => {
    expect(share(31, 30.8, -1300, 'field')).toBeGreaterThan(0.1);
    expect(share(28, 26, -1300, 'field')).toBeLessThan(0.02);
    expect(holds(31, 30.8, -1300)).toContain('nile-mudbrick-house');
  });
  it('has the fields of a region where they were, and herds on the rest', () => {
    // the Gobi, and the valley of the Orkhon where a few did farm
    expect(share(104, 43.5, 1300, 'field')).toBeLessThan(0.001);
    expect(holds(104, 43.5, 1300).filter((k) => /house|farmer/.test(k))).toEqual([]);
    expect(share(102.8, 47.2, 1300, 'field')).toBeLessThan(0.01);
    expect(share(102.8, 47.2, 1300, 'pasture')).toBeGreaterThan(0.2);
    // the middle of Java against the middle of Borneo
    expect(share(110.8, -7.55, 1900, 'field')).toBeGreaterThan(0.2);
    expect(share(114, 0.5, 1900, 'field')).toBeLessThan(0.02);
  });
  it('brings nothing from Europe to the Americas before 1493', () => {
    const late = new Set(
      [...holds(-93.5, 42, 1900), ...holds(-99, 20, 1800)].filter((k) =>
        /colonial|horse|cattle|ranch|church/.test(k),
      ),
    );
    expect(late.size).toBeGreaterThan(3);
    for (let lon = -120; lon < -40; lon += 8)
      for (let lat = -40; lat < 60; lat += 7) {
        if (!zoneAt(t.zones, lon, lat)) continue;
        expect(
          holds(lon, lat, 1400).filter((k) => late.has(k)),
          `${lon} ${lat}`,
        ).toEqual([]);
      }
  });
  it('keeps the land of all covers at one, and no kind twice in a patch', () => {
    for (const year of [-9000, -3000, 100, 1200, 1700, 1850, 1960, 2020])
      for (let lon = -170; lon < 180; lon += 13)
        for (let lat = -55; lat < 75; lat += 9) {
          if (!zoneAt(t.zones, lon, lat)) continue;
          const { patches } = at(lon, lat, year);
          const where = `${lon} ${lat} ${year}`;
          expect(
            patches.reduce((a, q) => a + q.share, 0),
            where,
          ).toBeCloseTo(1, 1);
          for (const q of patches) {
            const list = q.holds.map((h) => h.kind);
            expect(
              list.filter((k, i) => list.indexOf(k) !== i),
              `${where} ${q.cover}`,
            ).toEqual([]);
          }
        }
  });
  it('comes near to the fields of the whole world that HYDE gives', () => {
    // in millions of square kilometres
    for (const [year, known] of [
      [1500, 2.6],
      [1850, 5.8],
      [2000, 15.1],
    ] as const) {
      let sum = 0;
      for (let lat = -58.75; lat < 75; lat += 2.5)
        for (let lon = -178.75; lon < 180; lon += 2.5)
          if (zoneAt(t.zones, lon, lat))
            sum +=
              (share(lon, lat, year, 'field') + share(lon, lat, year, 'orchard')) *
              (2.5 * 111.2) ** 2 *
              Math.cos((lat * Math.PI) / 180);
      expect(sum / 1e6 / known, `${year}`).toBeGreaterThan(0.7);
      expect(sum / 1e6 / known, `${year}`).toBeLessThan(1.3);
    }
  });
  it('leaves a spot that was written for itself as it is', () => {
    expect(at(-75.15, 39.95, 1752).id).toBe('philadelphia-town');
  });
  it('gives what came before and after, one following on the other', () => {
    const all = peopledAround(t, p, { lon: 2.3, lat: 48.8, year: 1320 });
    expect(all).toHaveLength(3);
    expect(all[0]!.setting.to).toBe(all[1]!.setting.from);
    expect(all[1]!.setting.to).toBe(all[2]!.setting.from);
    expect(rulesFor(t, all).settings).toHaveLength(3);
  });
  it('makes the settings of one number of the map when asked, with no gap in time', () => {
    const whole = wholeEarth(t, { people: p });
    const { on, made } = whole.late!;
    expect(on.length).toBeGreaterThan(400);
    for (const code of on.filter((_, i) => i % 25 === 0)) {
      const list = made(code).sort((a, b) => a.from - b.from);
      expect(list[0]!.from).toBe(-9700);
      expect(list.at(-1)!.to).toBe(Number.POSITIVE_INFINITY);
      list.slice(1).forEach((s, i) => void expect(s.from, s.id).toBe(list[i]!.to));
      for (const h of list.flatMap((s) => s.patches.flatMap((q) => q.holds)))
        expect(whole.kinds[h.kind], h.kind).toBeDefined();
    }
  });
  it('can be grown with its people', () => {
    const land = new Land(wholeEarth(t, { people: p }) as Nature);
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++)
      for (let j = 0; j < 30; j++)
        seen.add(land.rules([2.3 + i / 80, 47.8 + j / 80], 1300)?.patch?.cover ?? 'nothing');
    expect([...seen]).toEqual(expect.arrayContaining(['field', 'pasture', 'forest']));
    expect(seen.has('nothing')).toBe(false);
  });
});
