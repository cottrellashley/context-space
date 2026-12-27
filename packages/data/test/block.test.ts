import { type Event, type Globe, onGlobe, upAt } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { Block, type Loaded, type Look, lookAt, type PackEntry, type Spot } from '../src/index.ts';
import { makeBlock, makeDirectory, makePack, type Pieces, type TileLine } from '../src/make.ts';
import { Shelves } from '../src/store.ts';

const EARTH: Globe & { radii: readonly [number, number] } = { radii: [6378137, 6356752.314245] };

/** Always the same numbers, so that a test that fails today fails tomorrow. */
function chance(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** Things all over the Earth and all over time, some large, some that move, some without an end. */
function some(n: number, seed: number, sort = 0): Pieces {
  const r = chance(seed);
  const [place, by] = [new Float64Array(n * 3), new Float64Array(n * 3)];
  const [from, to] = [new Float64Array(n), new Float64Array(n)];
  const list = (): Float32Array => new Float32Array(n);
  const [radius, rank, over, value] = [list(), list(), list(), list()];
  for (let i = 0; i < n; i++) {
    const [lon, lat] = [r() * 360 - 180, Math.asin(r() * 2 - 1) * 57.29];
    place.set(onGlobe(upAt(lon, lat), EARTH.radii, 0), i * 3);
    by.set(r() < 0.2 ? onGlobe(upAt(lon + 1, lat), EARTH.radii, 0) : place.subarray(i * 3, i * 3 + 3), i * 3);
    // a tenth of them in deep time, where 32 bits do not reach from one end to the other
    const ago = r() < 0.1 ? 10 ** (4 + r() * 5) : 0;
    from[i] = ago ? -ago : 1500 + r() * 500;
    to[i] = r() < 0.05 ? Infinity : from[i]! + r() * Math.max(40, ago / 50);
    radius[i] = r() < 0.1 ? r() * 5e5 : 0;
    rank[i] = 10 ** (3 + r() * 4.5);
    over[i] = ago / 50 + 10 ** (r() * 6 - 2);
    value[i] = i;
  }
  const numbers = {};
  const key = Uint32Array.from({ length: n }, (_, i) => i);
  const name = Uint32Array.from({ length: n }, (_, i) => i % 7);
  return {
    frame: 'earth',
    sort,
    place,
    by,
    from,
    to,
    radius,
    rank,
    over,
    key,
    name,
    role: new Uint8Array(n),
    value,
    numbers,
  };
}

const NAMES = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
async function blockOf(...lots: Pieces[]): Promise<{ block: () => Block; bytes: number }> {
  const files = new Map<string, Uint8Array>();
  const packs: PackEntry[] = [];
  const lines: (readonly TileLine[])[] = [];
  for (const [i, p] of lots.entries()) {
    const id = `set${i}`;
    const n = p.from.length;
    const pack = await makePack({
      sets: [
        {
          id,
          name: id,
          about: '',
          subjects: [],
          source: { title: '', url: '', licence: '' },
          records: n,
          pieces: n,
        },
      ],
      sorts: [{ set: id, kind: 'thing' }],
      names: NAMES,
      pieces: [p],
      records: Array.from({ length: n }, (_, k) => ({
        ...{
          id: `${id}/${(n - k).toString(36)}`,
          kind: 'thing',
          name: NAMES[k % 7]!,
          sure: 'measured' as const,
          where: [],
        },
      })),
    });
    files.set(id, pack.bytes);
    packs.push({ file: id, bytes: 0, head: pack.head, sets: [id], records: n, pieces: n });
    lines.push(pack.tiles);
  }
  const { bytes, frames } = await makeDirectory(lines);
  files.set('directory', bytes);
  const get = async (file: string, spot?: Spot): Promise<Uint8Array> =>
    spot ? files.get(file)!.subarray(spot[0], spot[0] + spot[1]) : files.get(file)!;
  return { block: () => new Block(makeBlock('directory', frames, packs), get), bytes: bytes.length };
}

/** Whether a piece is there in a view, worked out from the numbers that went in. */
function thereIn(p: Pieces, i: number, v: Look): boolean {
  if (p.rank[i]! < v.across || p.over[i]! < v.pace) return false;
  if (p.from[i]! - v.stretch > v.year || p.to[i]! + v.stretch < v.year) return false;
  const t =
    p.to[i] === Infinity ? 0 : Math.min(1, Math.max(0, (v.year - p.from[i]!) / (p.to[i]! - p.from[i]!)));
  const d = [0, 1, 2].map(
    (k) => p.place[i * 3 + k]! + (p.by![i * 3 + k]! - p.place[i * 3 + k]!) * t - v.at[k]!,
  );
  return Math.hypot(...d) - p.radius[i]! < v.across / 2;
}
const keysOf = (tiles: readonly Loaded[], pack: number): Set<number> =>
  new Set(tiles.filter((t) => t.pack === pack).flatMap((t) => [...t.columns.key]));

describe('a block', async () => {
  const lots = [some(12_000, 1), some(3000, 2), some(40, 3)];
  const { block } = await blockOf(...lots);
  const r = chance(9);
  const views = Array.from({ length: 60 }, (_, k): Look => {
    const [lot, across] = [lots[k % 3]!, 10 ** (3.5 + r() * 4)];
    const i = Math.floor(r() * lot.from.length);
    const year = lot.from[i]! + r() * 5;
    return {
      ...{ in: 'earth', at: [lot.place[i * 3]!, lot.place[i * 3 + 1]!, lot.place[i * 3 + 2]!], across, year },
      ...{ stretch: k % 2 ? 0 : 10, pace: k % 5 ? 0 : 1 },
    };
  });

  it('misses nothing that is there, however it was cut', async () => {
    let found = 0;
    for (const v of views) {
      const tiles = await block().reach(v);
      lots.forEach((p, pack) => {
        const keys = keysOf(tiles, pack);
        for (let i = 0; i < p.from.length; i++) {
          if (!thereIn(p, i, v)) continue;
          found++;
          if (!keys.has(i)) expect.fail(`${i} of set ${pack} is missing at ${JSON.stringify(v)}`);
        }
      });
    }
    expect(found).toBeGreaterThan(200);
  });

  it('keeps places and dates as they were, near and in deep time', async () => {
    for (const v of views.slice(0, 20)) {
      for (const { pack, head, columns: c } of await block().reach(v)) {
        const p = lots[pack]!;
        c.key.forEach((i, k) => {
          const near = [0, 1, 2].map((d) => c.place[k * 3 + d]! + head.middle[d]! - p.place[i * 3 + d]!);
          expect(Math.hypot(...near)).toBeLessThan(2);
          // the dates may be off by no more than a hundredth of the time that goes by while it is on the screen
          const long = Math.max(p.over[i]!, p.to[i] === Infinity ? 0 : p.to[i]! - p.from[i]!);
          expect(Math.abs(c.since[k]! + head.epoch - p.from[i]!)).toBeLessThan(long * 0.01);
          expect(c.value![k]).toBe(i);
          expect(c.until[k]! > c.since[k]!).toBe(true);
        });
      }
    }
  });

  it('finds a record by its name, and by its place in a tile', async () => {
    const b = block();
    expect((await b.find('set1/a'))?.name).toBe(NAMES[(3000 - 10) % 7]);
    expect(await b.find('set1/zzzz')).toBeUndefined();
    expect(await b.find('nothing/a')).toBeUndefined();
    const [tile] = await b.reach(views[0]!);
    const { names } = await b.words(tile!);
    const record = await b.record(tile!.pack, tile!.columns.key[0]!);
    expect(names[tile!.columns.name![0]!]).toBe(record.name);
    expect((await b.sortOf(tile!.line)).set).toBe(record.id.split('/')[0]);
  });

  it('fetches little', async () => {
    let most = 0;
    for (const v of views) {
      const b = block();
      await b.reach({ ...v, stretch: 0 });
      most = Math.max(most, b.spent.requests);
    }
    // 26 tiles hold all of it, and views with a date need fewer
    expect(most).toBeLessThan(40);
  });
});

it('gives the engine what the contract asks for', async () => {
  const p = some(500, 5);
  const { block } = await blockOf(p);
  const shelves = new Shelves(block(), new Map([['earth', EARTH]]));
  const event: Event = { in: 'earth', at: [10, 50, 0], across: 2e6, when: 1800 };
  const ask = () => shelves.want([{ event, pace: 0, in: 0 }]);
  // the directory comes first, on its own
  expect(ask()).toEqual([]);
  let wanted = ask();
  for (let i = 0; i < 50 && !wanted.length; i++) {
    await new Promise((ok) => setTimeout(ok, 10));
    wanted = ask();
  }
  expect(wanted.length).toBeGreaterThan(0);
  const tile = await shelves.fetch(wanted[0]!.id, new AbortController().signal);
  expect(tile.set).toBe('set0');
  expect(tile.place.length).toBe(tile.count * 3);
  for (const list of Object.values(tile.columns)) expect(list.BYTES_PER_ELEMENT).toBe(4);
  // what was fetched is still named, because only the engine knows what it kept
  expect(ask().map((w) => w.id)).toContain(tile.id);
  expect((await shelves.record(tile.id, tile.key[0]!)).set.id).toBe('set0');
  expect(lookAt(event, EARTH).at[2]).toBeGreaterThan(4e6);
});
