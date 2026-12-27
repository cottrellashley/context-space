import { readFileSync } from 'node:fs';
import { Land, type LonLat, type Nature, WATER } from '@hkp/grow';
import { describe, expect, it } from 'vitest';
import { riversOf, wholeEarth } from '../src/index.ts';

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8'));
const coasts = JSON.parse(
  readFileSync(new URL('../../assets/src/earth/data/today.json', import.meta.url), 'utf8'),
);
const tables = { settings: read('settings.json'), kinds: read('kinds.json'), zones: read('zones.json') };

describe('the known rivers', () => {
  const rivers = riversOf(read('rivers.json'));
  const land = new Land(wholeEarth(tables, { coasts, rivers }) as Nature);
  /** How much of the ground round a spot is under water, by the points of the net. */
  const wet = (at: LonLat, across: number, year: number): number => {
    const look = { at, eye: [0, 0, across] as const, fine: 1 / 400, reach: across / 2, year, whole: true };
    const all = land.look(look).flatMap(({ ground }) => [...ground.bank]);
    return all.filter((bank) => bank < 0).length / all.length;
  };

  it('run where they really do, as wide as they are', () => {
    // the Amazon below Manaus is about three kilometres wide, and the Nile at Luxor some 700 metres
    expect(wet([-59.0, -3.27], 9000, 2020)).toBeGreaterThan(0.2);
    expect(wet([32.63, 25.7], 4000, 2020)).toBeGreaterThan(0.08);
    // no water in the desert beside it
    expect(wet([31.6, 24.9], 30_000, 2020)).toBe(0);
  });
  it('are not wider before a dam than they were', () => {
    const { lines } = rivers;
    const held = lines.filter((l) => 'before' in l && l.before);
    expect(held.length).toBeGreaterThan(500);
    for (const { before, wide } of held) expect((before as { wide: number }).wide).toBeLessThanOrEqual(wide);
  });
  it('come in place of the made-up ones only for as long as the map of today holds', () => {
    const at: LonLat = [-59.0, -3.27];
    const known = land.look({ at, eye: [0, 0, 9000], fine: 1 / 400, reach: 4000, year: 2020, whole: true });
    const old = land.look({ at, eye: [0, 0, 9000], fine: 1 / 400, reach: 4000, year: -100e6, whole: true });
    const widest = (tiles: typeof known): number => Math.max(...tiles.flatMap((t) => [...t.ground.half]));
    expect(widest(known)).toBeGreaterThan(900);
    expect(widest(old)).toBeLessThan(600);
  });
  it('leave no tree standing in the water', () => {
    const at: LonLat = [-59.0, -3.27];
    let standing = 0;
    const tiles = land.look({ at, eye: [0, 0, 9000], fine: 1 / 400, reach: 4500, year: 2020, whole: true });
    for (const { things, ground } of tiles) {
      expect(ground.patch.some((p) => p === WATER || p >= 0)).toBe(true);
      for (const { kind, first, count } of things.runs) {
        if (
          !tables.kinds.some((k: { id: string; shape: string }) => k.id === kind && k.shape === 'broadleaf')
        )
          continue;
        for (let i = first; i < first + count; i++) {
          const [x, y] = [things.at[i * 3]!, things.at[i * 3 + 1]!];
          let [near, k] = [Infinity, 0];
          for (let n = 0; n < ground.n ** 2; n++) {
            const far = Math.hypot(ground.at[n * 3]! - x, ground.at[n * 3 + 1]! - y);
            if (far < near) [near, k] = [far, n];
          }
          if (ground.bank[k]! < -near - 80) standing++;
        }
      }
    }
    expect(standing).toBe(0);
  });
});
