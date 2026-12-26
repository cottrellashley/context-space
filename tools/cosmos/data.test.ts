import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sources } from '../../packages/assets/src/sources.ts';

const assets = ['universe', 'galaxy', 'solar-system', 'sun', 'earth', 'moon', 'life'];
const read = (file: string) =>
  JSON.parse(readFileSync(new URL(`../../packages/assets/src/${file}`, import.meta.url), 'utf8'));
const moments = new Map<string, any>(
  assets.flatMap((a) => read(`${a}/data/moments.json`).moments.map((m: any) => [`${a}/${m.id}`, m])),
);
const at = (id: string): number => {
  const found = moments.get(id);
  if (!found) throw new Error(`There is no ${id}`);
  return found.at;
};
/** An amount at a moment, straight from one point to the next. */
const amount = (asset: string, name: string, ago: number): number => {
  const { keys } = read(`${asset}/data/curves.json`).curves[name];
  const i = keys.findIndex((k: any) => k[0] >= ago);
  if (i <= 0) return i ? keys.at(-1)[1] : keys[0][1];
  const [[a, v], [b, w]] = [keys[i - 1], keys[i]];
  return v + ((w - v) * (ago - a)) / (b - a);
};

describe.each(assets)('the data of the journey: %s', (asset) => {
  it('names only sources that are in the list, and uses all that it names', () => {
    for (const file of ['curves.json', 'moments.json']) {
      const data = read(`${asset}/data/${file}`);
      const used = JSON.stringify({ ...data, sources: [] });
      for (const id of data.sources) {
        expect(sources[id], `${file}: ${id}`).toBeDefined();
        expect(used, `${file}: ${id}`).toContain(`"${id}"`);
      }
    }
  });

  it('has curves in order of time, and a source for all that is not a guess', () => {
    for (const [name, curve] of Object.entries<any>(read(`${asset}/data/curves.json`).curves)) {
      expect(curve.keys.length, name).toBeGreaterThan(1);
      curve.keys.forEach(([ago, value, source, sure]: any, i: number) => {
        if (i) expect(ago, `${name} at ${ago}`).toBeGreaterThan(curve.keys[i - 1][0]);
        if (sure !== 'guess') expect(source, `${name} at ${ago}`).toBeTruthy();
        if (curve.between === 'log') expect(value, `${name} at ${ago}`).toBeGreaterThan(0);
      });
    }
  });

  it('has moments with their own names, in order, that end after they begin and say one thing', () => {
    const { moments } = read(`${asset}/data/moments.json`);
    expect(new Set(moments.map((m: any) => m.id)).size).toBe(moments.length);
    moments.forEach((m: any, i: number) => {
      if (i) expect(m.at, m.id).toBeLessThanOrEqual(moments[i - 1].at);
      expect(m.at, m.id).toBeGreaterThanOrEqual(m.until);
      expect(m.say.match(/\.(\s|$)/g), m.id).toHaveLength(1);
      expect(m.dispute ?? '', m.id).not.toMatch(/[a-z]-\d{4}/);
      if (m.sure !== 'guess') expect(m.source, m.id).toBeTruthy();
    });
  });
});

describe('the order of the journey', () => {
  it('goes from the first atoms to the first cities as the evidence has it', () => {
    const order = [
      'universe/first-atoms',
      'universe/first-stars',
      'galaxy/clumps',
      'galaxy/thin-disc',
      'solar-system/cloud',
      'solar-system/first-solids',
      'solar-system/jupiter-core',
      'solar-system/gas-gone',
      'solar-system/instability',
      'earth/contact',
      'earth/rock-vapour-sky',
      'earth/first-rain',
      'moon/south-pole-aitken',
      'moon/imbrium',
      'life/stromatolites',
      'earth/plate-tectonics',
      'life/oxygen-rises',
      'life/cambrian',
      'life/dinosaurs-end',
      'life/people',
      'life/farming',
      'life/first-cities',
    ].map(at);
    expect(order).toEqual([...order].sort((a, b) => b - a));
  });

  it('has the collision before every scar that can be dated on the Moon', () => {
    for (const b of read('moon/data/basins.json').basins) {
      expect(b.at, b.name).toBeLessThan(at('earth/contact'));
      expect(b.range[0], b.name).toBeGreaterThanOrEqual(b.range[1]);
      expect(sources[b.place], b.name).toBeDefined();
    }
  });

  it('has lava until the rain, and a sea after it', () => {
    const rain = at('earth/first-rain');
    expect(amount('earth', 'surfaceTemperature', rain + 1e6)).toBeGreaterThan(1000);
    expect(amount('earth', 'surfaceTemperature', rain - 2e6)).toBeLessThan(300);
    expect(amount('earth', 'oceanCover', rain + 1e6)).toBe(0);
    expect(amount('earth', 'oceanCover', rain - 2e6)).toBeGreaterThan(0.8);
  });

  it('has a Moon that only ever draws away, near the start of its life', () => {
    const { keys } = read('moon/data/curves.json').curves.distance;
    const early = keys.filter((k: any) => k[0] > 1e9).map((k: any) => k[1]);
    expect(early).toEqual([...early].sort((a, b) => b - a));
  });

  it('was made by scripts that are here', () => {
    for (const f of ['curves.ts', 'evidence/cosmos.json', '../earth/evidence/early.json'])
      expect(existsSync(new URL(f, import.meta.url)), f).toBe(true);
  });
});
