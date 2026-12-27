import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type CoastMap, type CoastSquare, coastAt } from '../src/index.ts';

const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8'));
const map: CoastMap = read('coasts');
const all = new Map<string, CoastSquare>();
map.rows.forEach((row, y) => {
  [...row].forEach((c, x) => void (c === 'x' && all.set(`${y}-${x}`, read(`coasts/${y}-${x}`))));
});
const nameAt = (lon: number, lat: number): [number, number] => [
  Math.floor((90 - lat) / map.cell),
  Math.floor((lon + 180) / map.cell),
];
const at = (lon: number, lat: number): 'sea' | 'land' | 'lake' => {
  const [y, x] = nameAt(lon, lat);
  const square = all.get(`${y}-${x}`);
  const is = square ? coastAt(map, square, lon, lat) : +(map.rows[y]![x] === '#');
  return is === 0 ? 'sea' : is === 1 ? 'land' : 'lake';
};

interface Lake {
  readonly name: string;
  readonly at: readonly [number, number];
  readonly size: number;
  readonly water: 'salt' | 'fresh';
  readonly box?: readonly [number, number, number, number];
  readonly made?: number;
  readonly source: string;
}
describe('the names of the lakes', () => {
  const lakes: Lake[] = read('lakes');
  // reservoirs.py adds them, and some of those are narrow, or lie on the map as several lakes
  const listed = (l: Lake) => ['gdat-2023', 'natural-earth-lakes'].includes(l.source) || 'listed' in l;
  it('are at spots that lie well inside a lake', () => {
    for (const { name, at: spot } of lakes) expect(at(...spot), name).toBe('lake');
    for (const { name, at: spot } of lakes.filter((l) => !listed(l)))
      for (const [dx, dy] of [
        [0, 0],
        [0.01, 0],
        [-0.01, 0],
        [0, 0.01],
        [0, -0.01],
      ] as const)
        expect(at(spot[0] + dx, spot[1] + dy), name).toBe('lake');
    for (const lake of lakes)
      for (const other of lakes)
        if (other !== lake && other.name === lake.name)
          expect(listed(lake) || listed(other), lake.name).toBe(true);
  });
  it('have the size of their outline, which no other lake near them has', () => {
    for (const lake of lakes) {
      const { name, at: spot, size, box } = lake;
      const [y, x] = nameAt(...spot);
      const square = all.get(`${y}-${x}`)!;
      const own = square.lakes[(coastAt(map, square, ...spot) >> 1) - 1]!;
      expect(own[0], name).toBe(size);
      // lakes.test.ts looks at how near another is
      if (box || listed(lake)) continue;
      const near = square.lakes.filter(([other]) => other === size);
      expect(near.length, name).toBe(1);
    }
    // names that share an outline each have a box
    for (const lake of lakes)
      if (!listed(lake) && lakes.some((l) => l.size === lake.size && l !== lake && !listed(l)))
        expect(lake.box, lake.name).toBeDefined();
  });
  it('have a source, and a box round their own spot where one lake has several names', () => {
    const sources = read('sources');
    for (const { name, at: spot, box, source } of lakes) {
      expect(sources[source], name).toBeDefined();
      if (!box) continue;
      const own = lakes.filter(
        (l) => l.box && spot[0] > l.box[0] && spot[1] > l.box[1] && spot[0] < l.box[2] && spot[1] < l.box[3],
      );
      expect(own.map((l) => l.name)).toEqual([name]);
    }
  });
});

describe('the fine coasts', () => {
  it('have small islands and narrow water where they are', () => {
    const land = {
      ...{ alcatraz: [-122.423, 37.8267], 'opera house in Sydney': [151.2153, -33.8575] },
      ...{ manhattan: [-73.97, 40.78], ventnor: [-1.21, 50.6], 'an island in Lake Victoria': [32.25, -0.4] },
      ...{ 'the rock of Gibraltar': [-5.343, 36.135], 'the south pole': [0, -89.95] },
    };
    const sea = {
      ...{ 'the Golden Gate': [-122.4783, 37.8175], 'the harbour of Sydney': [151.225, -33.852] },
      ...{ 'the Hudson': [-74.012, 40.76], 'the Solent': [-1.35, 50.78], 'the Bosporus': [29.055, 41.085] },
    };
    const lake = { Geneva: [6.5, 46.43], Victoria: [33, -1], Baikal: [107.9, 53.4], Superior: [-87, 47.8] };
    for (const [is, places] of Object.entries({ land, sea, lake }))
      for (const [name, [lon, lat]] of Object.entries(places)) expect(at(lon!, lat!), name).toBe(is);
  });
  it('fit together: whoever crosses a square comes to what the next one begins with', () => {
    const wrong: string[] = [];
    const near = 0.0003;
    const kind = (n: number) => (n > 1 ? 2 : n);
    for (const [name, square] of all) {
      const [y, x] = name.split('-').map(Number) as [number, number];
      const [west, south] = [-180 + x * map.cell, 90 - (y + 1) * map.cell];
      for (const [dx, dy, lon, lat] of [
        [1, 0, west + map.cell - 1e-9, south + near],
        [0, -1, west + near, south + map.cell - 1e-9],
      ] as const) {
        if (y + dy < 0) continue;
        const next = all.get(`${y + dy}-${(x + dx) % 72}`);
        const over = [dx ? ((lon + 180 + 2e-9) % 360) - 180 : lon, dy ? lat + 2e-9 : lat] as const;
        const then = next ? coastAt(map, next, ...over) : +(map.rows[y + dy]![(x + dx) % 72] === '#');
        if (kind(coastAt(map, square, lon, lat)) !== kind(then)) wrong.push(`${name} to ${dx},${dy}`);
      }
    }
    // in the north-east of Greenland a shore runs along the border itself, for a hundred metres right at a corner
    expect(wrong).toEqual(['2-32 to 0,-1']);
  });
  it('have as much land as there is, and keep it on the left', () => {
    let [land, first] = [0, 0];
    for (let lat = -89.5; lat < 90; lat++)
      for (let lon = -179.5; lon < 180; lon += 2)
        if (at(lon, lat) === 'land') land += 2 * 111.2 ** 2 * Math.cos((lat * Math.PI) / 180);
    // 149 million square kilometres, with the shelves of ice of Antarctica and without the lakes
    expect(land / 1e6).toBeGreaterThan(145);
    expect(land / 1e6).toBeLessThan(151);
    for (const [name, { lines }] of [...all].filter((_, i) => i % 40 === 0)) {
      for (const [of, p] of lines.slice(0, 5)) {
        const [dx, dy] = [p[2]!, p[3]!];
        const long = Math.hypot(dx, dy);
        const middle = [p[0]! + dx / 2, p[1]! + dy / 2] as const;
        const [y, x] = name.split('-').map(Number) as [number, number];
        const spot = [middle[0] - (dy / long) * 0.2, middle[1] + (dx / long) * 0.2].map((v) => v * map.step);
        if (nameAt(spot[0]!, spot[1]!).join() !== `${y},${x}` || of !== 1) continue;
        first += at(spot[0]!, spot[1]!) === 'land' ? 1 : -1;
      }
    }
    expect(first).toBeGreaterThan(80);
  });
  it('say of each square whether it has a file', () => {
    expect(existsSync(new URL('../src/data/coasts/0-0.json', import.meta.url))).toBe(false);
    expect(all.size).toBeGreaterThan(1000);
    expect(map.rows).toHaveLength(36);
  });
});
