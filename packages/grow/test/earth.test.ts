import { describe, expect, it } from 'vitest';
import { cellAt, frameAt, fromLonLat, inFrame, type LonLat, outOf, toLonLat } from '../src/cells.ts';
import { type FromHand, handOf, type Post, type ToHand, working } from '../src/hands.ts';
import { flows, Land, type Look, type Nature, RIVERS, type Setting } from '../src/index.ts';
import { Seeds } from '../src/seeds.ts';
import { Shore, Shored } from '../src/shore.ts';
import { nature as small } from '../src/testing/nature.ts';

const RADIUS = 6.371e6;
const [NORTH, SOUTH, SEA] = [1, 2, 9];
/** An island 20 degrees wide with a lake in it, on a map that only knows it in steps of 10 degrees. */
const ISLAND = [-10, 40, -10, 60, 10, 60, 10, 40];
const LAKE = [-3, 48, -3, 52, 3, 52, 3, 48];
const land = (id: string, on: number, cover: string, river: number): Setting => ({
  ...{ id, relief: [0, 200], where: { chart: 'country', on: [on] } },
  patches: [
    ...(river ? ([{ cover: 'river', like: 'water', share: river, wide: 40, holds: [] }] as const) : []),
    { cover, share: 1, wide: 900, holds: [{ kind: 'oak', many: 3000 }] },
  ],
});
const nature: Nature = {
  kinds: small.kinds,
  settings: [
    land('north', NORTH, 'forest', 0.02),
    land('south', SOUTH, 'heath', 0),
    {
      ...{ id: 'sea', relief: [0, 0], where: { chart: 'country', on: [SEA] } },
      patches: [{ cover: 'sea', like: 'water', share: 1, wide: 5000, holds: [{ kind: 'deer', many: 1 }] }],
    },
  ],
  charts: [
    {
      ...{ name: 'country', cell: 10, sea: [SEA] },
      rows: Array.from({ length: 18 }, (_, y) =>
        y === 3 || y === 4 ? [SEA, 17, y === 3 ? NORTH : SOUTH, 2, SEA, 17] : [SEA, 36],
      ),
    },
  ],
  shores: { land: [ISLAND], lakes: [LAKE], loose: 2500 },
};
const seeds = new Seeds(nature);
const id = (at: LonLat): string | undefined => seeds.rules(at, 1500)?.setting.id;
const patch = (at: LonLat): string | undefined => seeds.rules(at, 1500)?.patch?.cover;

describe('the shores', () => {
  const all = new Shored(nature.shores!);
  const inland = (at: LonLat): number => new Shore(all, fromLonLat(at), 0).inland(fromLonLat(at));

  it('say what is land, what is sea and what is a lake, at any place', () => {
    expect([inland([8, 58]), inland([-8, 42])].map(Math.sign)).toEqual([1, 1]);
    expect([inland([12, 50]), inland([170, 0]), inland([0, 90]), inland([0, -90])].map(Math.sign)).toEqual([
      -1, -1, -1, -1,
    ]);
    const p = fromLonLat([0, 50]);
    const lake = new Shore(all, p, 0);
    expect(lake.inland(p)).toBeLessThan(0);
    expect(lake.lake).toBe(true);
  });
  it('wind, but not far from their lines, and are the same from any distance', () => {
    let [least, most] = [Infinity, -Infinity];
    for (let lat = 41; lat < 59; lat += 0.05) {
      // so far from the line of the island the shore begins there
      let [a, b] = [-10.2, -9.8];
      const [near, far] = [900, 80_000].map((wide) => new Shore(all, fromLonLat([-10, lat]), wide));
      for (let i = 0; i < 24; i++) {
        const lon = (a + b) / 2;
        const p = fromLonLat([lon, lat]);
        const here = near!.inland(p) > 0;
        expect(far!.inland(p) > 0).toBe(here);
        if (here) b = lon;
        else a = lon;
      }
      const off = (a + 10) * 111_195 * Math.cos((lat * Math.PI) / 180);
      [least, most] = [Math.min(least, off), Math.max(most, off)];
    }
    expect(most - least).toBeGreaterThan(1200);
    expect(Math.max(most, -least)).toBeLessThan(2500);
  });
  it('do not end where a map ends', () => {
    const pole = [180, -80, 120, -75, 60, -75, 0, -75, -60, -75, -120, -75, -180, -80, -180, -90, 180, -90];
    const cut = new Shored({ land: [pole], loose: 0 });
    const spot = (at: LonLat): number => new Shore(cut, fromLonLat(at), 0).inland(fromLonLat(at));
    expect([spot([179.9, -88]), spot([-179.9, -88]), spot([0, -89.9])].map(Math.sign)).toEqual([1, 1, 1]);
    // the seam is no shore
    expect(spot([180, -88])).toBeGreaterThan(3000);
    expect(spot([180, -70])).toBeLessThan(0);
  });
});

describe('a map of the kinds of country', () => {
  it('gives every spot its setting, and lets the shore decide what is land', () => {
    expect([id([5, 57]), id([5, 44]), id([30, 50])]).toEqual(['north', 'south', 'sea']);
    // the map has only sea here, and the lines have land
    expect(id([-9.6, 41])).toBe('south');
    expect(id([-10.4, 41])).toBe('sea');
    expect([id([0, 50]), patch([0, 50])]).toEqual([id([0, 50]), undefined]);
    expect(['north', 'south']).toContain(id([0, 50]));
  });
  it('has borders that wind, with nothing left out between two of them', () => {
    const north = [0, 0, 0];
    for (let i = 0; i < 600; i++) {
      const here = id([-9 + (i % 200) * 0.03 + (i % 200 > 100 ? 12 : 0), 49.2 + Math.floor(i / 200) * 0.8]);
      expect(['north', 'south']).toContain(here);
      north[Math.floor(i / 200)]! += +(here === 'north');
    }
    expect(north[0]).toBeLessThan(north[1]!);
    expect(north[1]).toBeLessThan(north[2]!);
  });
  it('puts nothing into the sea, a lake or a river, and not onto the beach', () => {
    for (const [lon, lat] of [
      [-10, 45],
      [-3, 50.4],
      [6, 57],
    ] as const) {
      const tile = seeds.grow(cellAt(fromLonLat([lon, lat]), 10), 1500, 1500.1)!;
      const { at, runs } = tile.things;
      const frame = frameAt(fromLonLat(tile.at));
      let trees = 0;
      for (const { kind, first, count } of runs) {
        if (kind !== 'oak') continue;
        for (let i = first; i < first + count; i++) {
          const spot = toLonLat(outOf(frame, at[i * 3]!, at[i * 3 + 1]!, RADIUS));
          expect(['forest', 'heath']).toContain(patch(spot));
          trees++;
        }
      }
      expect(trees).toBeGreaterThan(5);
    }
  });
  it('lets rivers run where none is written down, as much of them as the rules say', () => {
    let wet = 0;
    const many = 24_000;
    for (let i = 0; i < many; i++) {
      const at: LonLat = [-8 + ((i * 0.618034) % 1) * 16, 53 + ((i * 0.7548777) % 1) * 6];
      if (patch(at) === 'river') wet++;
    }
    expect(wet / many).toBeGreaterThan(0.014);
    expect(wet / many).toBeLessThan(0.027);
    expect(patch([5, 44])).toBe('heath');
  });
  it('has the middle of a river where the numbers of a tile change their sign', () => {
    const tile = seeds.grow(cellAt(fromLonLat([6, 57]), 9), 1500, 1501)!;
    const { n, aside, half, at } = tile.ground;
    let crossed = 0;
    for (let k = 0; k < n * n - 1; k++) {
      if (k % n === n - 1) continue;
      const [a, b] = [aside[k * 4 + 1]!, aside[k * 4 + 5]!];
      if (a >= 0 === b >= 0 || Math.abs(a - b) > 4000) continue;
      const u = a / (a - b);
      const spot = [0, 1].map((c) => at[k * 3 + c]! * (1 - u) + at[k * 3 + 3 + c]! * u) as [number, number];
      const there = toLonLat(outOf(frameAt(fromLonLat(tile.at)), ...spot, RADIUS));
      // it can be off by the bend of the river between two points of the net
      if (patch(there) === 'river') crossed++;
      expect(half[k * 4 + 1]).toBeGreaterThan(10);
    }
    expect(crossed).toBeGreaterThan(5);
    // brooks are left out from far off, and the largest ones are not
    expect(flows(2, 1000)).toBe(0);
    expect(flows(0, 1000)).toBeGreaterThan(0.9);
    expect(RIVERS).toHaveLength(4);
  });
});

describe('hands beside the page', () => {
  /** What a worker does, only here and when it is told to. */
  function stand(): Post & { work(): number } {
    const heard: ((e: MessageEvent<FromHand>) => void)[] = [];
    const wait: ToHand[] = [];
    const work = working((data) => {
      for (const h of heard) h({ data: structuredClone(data) } as MessageEvent<FromHand>);
    });
    return {
      postMessage: (m) => void wait.push(structuredClone(m)),
      addEventListener: (_, h) => void heard.push(h),
      terminate: () => undefined,
      work: () => {
        const many = wait.length;
        for (const m of wait.splice(0)) work(m);
        return many;
      },
    };
  }
  const look: Look = { at: [6, 57], eye: [0, 0, 3000], fine: 1 / 900, reach: 9000, year: 1500 };

  it('grow the very same land', () => {
    const worker = stand();
    const far = new Land(nature, { hands: [handOf(nature, worker)] });
    const near = new Land(nature);
    for (let i = 0; i < 200; i++) {
      far.look(look);
      if (!worker.work()) break;
    }
    const plain = (tiles: ReturnType<Land['look']>) => tiles.map((t) => ({ ...t, since: 0 }));
    const here = near.look({ ...look, whole: true });
    expect(near.missing).toBe(0);
    expect(here.length).toBeGreaterThan(3);
    expect(plain(far.look(look))).toEqual(plain(here));
    expect(far.look(look)[0]!.setting).toEqual(nature.settings[0]);
    expect(far.rules(look.at, 1500)?.setting.id).toBe('north');
  });
  it('are not asked for more than they can do, nor for the same twice', () => {
    const worker = stand();
    const hand = handOf(nature, worker);
    const far = new Land(nature, { hands: [hand] });
    for (let i = 0; i < 5; i++) far.look(look);
    expect(hand.busy).toBe(2);
    worker.work();
    expect(hand.busy).toBe(0);
  });
});

it('knows how far a spot is from the frame of a tile', () => {
  const at = fromLonLat([6, 57]);
  const [x, y] = inFrame(frameAt(at), outOf(frameAt(at), 120, -40, RADIUS), RADIUS);
  expect([x, y].map(Math.round)).toEqual([120, -40]);
});
