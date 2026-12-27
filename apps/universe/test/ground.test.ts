import { readFile } from 'node:fs/promises';
import { levels } from '@hkp/depths';
import { Land } from '@hkp/grow';
import { describe, expect, it, vi } from 'vitest';
import houses from '../../../packages/nature/src/data/kinds.json';
import { built, type Form, forms } from '../src/ground/houses.ts';
import { gather } from '../src/ground/nature.ts';
import { rules } from '../src/ground/tables.ts';

const root = new URL('../../..', import.meta.url).pathname;
vi.stubGlobal('fetch', async (url: string) => {
  // the fine coasts are not known to the page by name, and lie next to it
  const own = url.replace(/^\/coasts\/(.*)\?.*$/, 'packages/nature/src/data/coasts/$1');
  const file = await readFile(own.startsWith(root) ? own : root + own);
  return { json: () => JSON.parse(file.toString('utf8')), arrayBuffer: () => new Uint8Array(file).buffer };
});

describe('the ground', async () => {
  const known = await gather();
  it('has a scene for every spot at every date since the first land', () => {
    for (const year of [2025, 1752, -3000, -21_000, -3e6, -5e7, -66_049_000, -1.5e8, -5.6e8, -2e9, -3.8e9])
      for (const [lon, lat] of [
        [-75.156, 39.951],
        [25, 0],
        [15, 25],
        [100, 62],
        [-40, 75],
      ] as const)
        expect(known.scene(lon, lat, year)?.say, `${lon} ${lat} ${year}`).toBeTruthy();
  });
  it('goes by the name of a town that begins close by, and not by one that is far off', async () => {
    // the coast close by is asked for the first time that somebody looks
    await vi.waitFor(() => expect(known.scene(12.483, 41.893, 100)?.name).toBe('Rome'), 9000);
    expect(known.scene(12.483, 41.6, 100)?.name).not.toBe('Rome');
    const edge = Array.from({ length: 200 }, (_, i) => 41.893 - i * 0.001);
    const last = edge.filter((lat) => known.scene(12.483, lat, 100)?.name === 'Rome').at(-1)!;
    expect(last).toBeLessThan(41.893 - 0.009);
  });
  it('has a leaf to go into where anything has leaves, and none on ice or before there were plants', () => {
    expect(known.scene(-75.156, 39.951, 1752)?.leaf).toBeDefined();
    expect(known.scene(25, 0, 1500)?.leaf).toBeDefined();
    expect(known.scene(-40, 75, 1500)?.leaf).toBeUndefined();
    expect(known.scene(25, 0, -2e9)?.leaf).toBeUndefined();
  });
  it('is the same whenever it is come back to', async () => {
    const nature = await rules();
    const grown = async () => {
      const land = new Land(nature, {});
      const look = {
        at: [25, 0] as const,
        eye: [0, -300, 300] as const,
        fine: 1 / 700,
        reach: 500,
        year: 1752,
      };
      let tiles = land.look(look);
      for (let i = 0; land.missing && i < 400; i++) {
        await new Promise((r) => setTimeout(r));
        tiles = land.look(look);
      }
      return tiles.map((t) => [t.id, t.things.runs, [...t.things.at.slice(0, 60)]]);
    };
    const first = await grown();
    expect(first.length).toBeGreaterThan(3);
    expect(await grown()).toEqual(first);
  });
});

it('has something to see at every size from the skin of the leaf down to the last level', () => {
  const last = Math.min(...levels.map((l) => l.unit * l.to * 3));
  for (let m = 5e-4; m > last; m /= 1.3)
    expect(
      levels.some((l) => m < (l.unit * l.from) / 2 && m > l.unit * l.to * 2),
      `${m}`,
    ).toBe(true);
});

it('knows how every kind of house is built', () => {
  // these stand as brick or stone houses with chimneys
  const plain = [
    ...['brick-row-house', 'brick-terrace-industrial', 'log-house-pennsylvania'],
    ...['stone-farmhouse-europe', 'stone-farmhouse-pennsylvania'],
  ];
  const homes = houses.filter((k) => k.shape === 'house' || k.shape === 'tent');
  expect(homes.flatMap((k) => (built[k.id] ? [] : k.id)).sort()).toEqual(plain.sort());
  for (const [id, [form, walls, roof]] of Object.entries(built)) {
    const kind = homes.find((k) => k.id === id);
    expect(kind?.colours[walls] && kind.colours[roof], id).toBeTruthy();
    const { corners } = (forms[form] as Form).walls!;
    // it stands on the ground and fits its measure
    for (let i = 0; i < corners.length; i += 14) {
      expect(corners.subarray(i, i + 14).some(Number.isNaN), form).toBe(false);
      expect(corners[i + 1]!, form).toBeGreaterThan(-0.02);
      expect(corners[i + 1]!, form).toBeLessThan(1.02);
    }
  }
});
