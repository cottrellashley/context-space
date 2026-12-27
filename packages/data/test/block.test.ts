import { type Event, type Globe, onGlobe, upAt } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import {
  Block,
  type Get,
  Gone,
  getWith,
  isAt,
  type Loaded,
  type Look,
  lookAt,
  Outdated,
  type PackEntry,
} from '../src/index.ts';
import { makeBlock, makeDirectory, makePack, type Pieces, type TileLine } from '../src/make.ts';
import { forEngine, Shelves } from '../src/store.ts';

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
async function blockOf(
  ...lots: Pieces[]
): Promise<{ files: ReadonlyMap<string, Uint8Array>; block: (get?: Get) => Block }> {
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
    pack.files.forEach((f, k) => void files.set(`${id}.${k}.pack`, f));
    const { head, sorts } = pack;
    packs.push({
      file: id,
      files: pack.files.length,
      bytes: 0,
      head,
      sorts,
      sets: [id],
      records: n,
      pieces: n,
    });
    lines.push(pack.tiles);
  }
  const directory = await makeDirectory(lines);
  directory.files.forEach((f, k) => void files.set(`directory.${k}.dir`, f));
  const file = makeBlock('directory', directory.frames, packs);
  return { files, block: (get = getWith((name) => files.get(name))) => new Block(file, get) };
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
    // hundreds of thousands of them, so what is wrong is gathered first and looked at once
    const wrong: string[] = [];
    let many = 0;
    for (const v of views.slice(0, 20)) {
      for (const { pack, head, columns: c } of await block().reach(v)) {
        const p = lots[pack]!;
        c.key.forEach((i, k) => {
          many++;
          const off = (d: number): number => c.place[k * 3 + d]! + head.middle[d]! - p.place[i * 3 + d]!;
          if (!(Math.hypot(off(0), off(1), off(2)) < 2)) wrong.push(`the place of ${i}`);
          // the dates may be off by no more than a hundredth of the time that goes by while it is on the screen
          const long = Math.max(p.over[i]!, p.to[i] === Infinity ? 0 : p.to[i]! - p.from[i]!);
          if (!(Math.abs(c.since[k]! + head.epoch - p.from[i]!) < long * 0.01))
            wrong.push(`the date of ${i}`);
          if (c.value![k] !== i) wrong.push(`the value of ${i}`);
          if (!(c.until[k]! > c.since[k]!)) wrong.push(`the end of ${i}`);
        });
      }
    }
    expect(wrong.slice(0, 10)).toEqual([]);
    expect(many).toBeGreaterThan(10_000);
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
      most = Math.max(most, b.spent.parts);
    }
    // 26 tiles hold all of it, and views with a date need fewer
    expect(most).toBeLessThan(40);
  });
});

/** The next number after `v` that 64 bits can hold, or the one before it. */
function beside(v: number, by: 1 | -1): number {
  const bits = new DataView(new ArrayBuffer(8));
  bits.setFloat64(0, v);
  bits.setBigInt64(0, bits.getBigInt64(0) + BigInt(v > 0 ? by : -by));
  return bits.getFloat64(0);
}

it('knows who is there at any date, and to the last digit where one ends and the next begins', async () => {
  // things that follow one another without a gap, all seen from everywhere, in our time and in deep time
  const MANY = 3000;
  const p = some(MANY, 11);
  p.rank.fill(1e9);
  p.over.fill(1e12);
  p.radius.fill(1e7);
  for (let i = 1; i < MANY; i++) if (i % 5) p.from[i] = p.to[i - 1]! < Infinity ? p.to[i - 1]! : p.from[i]!;
  for (let i = 0; i < MANY; i++) p.to[i] = Math.max(p.to[i]!, p.from[i]! + 1 / 365);
  const { block } = await blockOf(p);
  const b = block();
  const all = { in: 'earth', at: [0, 0, 0], across: 4e7, year: 1800, stretch: Infinity, pace: 0 } as const;
  const tiles = await b.reach(all);
  expect(tiles.reduce((n, t) => n + t.head.count, 0)).toBe(MANY);

  const r = chance(4);
  const dates = Array.from({ length: 10_000 }, () => (r() < 0.8 ? 1400 + r() * 700 : -(10 ** (4 + r() * 5))));
  for (let k = 0; k < 1500; k++) {
    const at = p.from[Math.floor(r() * MANY)]!;
    dates.push(at, beside(at, 1), beside(at, -1));
  }
  // both lists in the order of their dates, so that each date needs only a look at how many have begun and ended
  const begins = p.from.slice().sort();
  const ends = p.to.slice().sort();
  const upTo = (list: Float64Array, year: number): number => {
    let [low, high] = [0, list.length];
    while (low < high) {
      const mid = (low + high) >> 1;
      if (list[mid]! <= year) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const wrong = dates.filter((year) => {
    let count = 0;
    for (const t of tiles) for (let i = 0; i < t.head.count; i++) if (isAt(t, i, year)) count++;
    return count !== upTo(begins, year) - upTo(ends, year);
  });
  expect(wrong).toEqual([]);
});

it('says that there is more, where something is too small or over too soon to be shown', async () => {
  const p = some(6000, 21);
  const b = (await blockOf(p)).block();
  const view: Look = { in: 'earth', at: [0, 0, 0], across: 3e7, year: 1700, stretch: 1000, pace: 1e5 };
  const shown = (await b.reach(view)).reduce((n, t) => n + t.head.count, 0);
  const more = b.gathered(view);
  expect(new Set(more.map((m) => m.why))).toEqual(new Set(['too small', 'over too soon']));
  // from the middle of the Earth, with a thousand years to each side, all but deep time is in view
  const now = p.from.filter((from, i) => from <= 2700 && p.to[i]! >= 700).length;
  expect(shown + more.reduce((n, m) => n + m.count, 0)).toBeGreaterThanOrEqual(now);
  expect(more.every((m) => m.sort?.kind === 'thing' && m.radius > 0 && m.to >= m.from)).toBe(true);
});

it('marks everything in a view that it does not show, also what lies in a tile that is here', async () => {
  const p = some(6000, 23);
  const b = (await blockOf(p)).block();
  const shelves = new Shelves(b, new Map([['earth', EARTH]]));
  const r = chance(6);
  let [inTiles, apart] = [0, 0];
  for (let k = 0; k < 60; k++) {
    const at = [r() * 360 - 180, r() * 160 - 80, 0] as const;
    const event: Event = { in: 'earth', at, across: 10 ** (4.5 + r() * 3), when: 1500 + r() * 500 };
    const pace = r() < 0.5 ? 0 : 10 ** (r() * 4 - 2);
    const view = lookAt(event, EARTH, { pace });
    const tiles = await b.reach(view);
    const marks = b.gathered(view);
    // what the engine is told from the tiles that it keeps is the same
    const held = new Map(tiles.map((t) => [t.id, forEngine(t, b.sortOf(t.line))]));
    const told = shelves.gathered(event, pace, held);
    expect(told.map((m) => [m.why, m.count])).toEqual(marks.map((m) => [m.why, m.count]));

    const seen = new Set<number>();
    for (const { head, columns: c } of tiles) {
      for (let i = 0; i < head.count; i++) {
        if (c.widestOf[i]! >= view.across && c.over[i]! >= pace) seen.add(c.value![i]!);
        else inTiles++;
      }
    }
    let missing = 0;
    for (let i = 0; i < p.from.length; i++) {
      if (seen.has(i) || !(p.from[i]! <= view.year && view.year < p.to[i]!)) continue;
      const far = (from: Float64Array, to: ArrayLike<number>): number =>
        Math.hypot(...[0, 1, 2].map((d) => from[i * 3 + d]! - to[d]!));
      if (Math.min(far(p.place, view.at), far(p.by!, view.at)) > p.radius[i]! + view.across / 2) continue;
      missing++;
      const why = p.over[i]! < pace ? 'over too soon' : 'too small';
      const round = marks.some(
        (m) =>
          (m.why === why || m.count > 1) &&
          far(p.place, m.middle) <= m.radius * 1.0001 + 1 &&
          m.from <= view.year &&
          m.to >= view.year,
      );
      expect(round, `${i} is ${why} and has no mark`).toBe(true);
    }
    apart += missing;
    expect(marks.reduce((n, m) => n + m.count, 0)).toBeGreaterThanOrEqual(missing);
  }
  // it is no test if there was nothing to miss
  expect(inTiles).toBeGreaterThan(100);
  expect(apart).toBeGreaterThan(100);
});

it('counts exactly what waits in a tile until the view is closer or time goes slower', async () => {
  // so few that all of them lie in one tile, which the directory can only show as a whole
  const p = some(400, 31);
  p.by?.set(p.place);
  for (let i = 0; i < 400; i++) p.from[i] = 1500 + (i % 300);
  p.to.fill(2000);
  p.rank[0] = 1e9;
  p.over[0] = 1e9;
  const b = (await blockOf(p)).block();
  for (const [across, pace] of [
    [2e7, 0],
    [2e6, 10],
    [3e5, 1000],
  ] as const) {
    const view = lookAt({ in: 'earth', at: [20, 10, 0], across, when: 1700 }, EARTH, { pace });
    const tiles = await b.reach(view);
    expect(tiles.reduce((n, t) => n + t.head.count, 0)).toBe(400);
    const count = { 'over too soon': 0, 'too small': 0 };
    for (let i = 0; i < 400; i++) {
      const far = Math.hypot(...[0, 1, 2].map((d) => p.place[i * 3 + d]! - view.at[d]!)) - p.radius[i]!;
      if (p.from[i]! > 1700 || far > across * 0.75) continue;
      if (p.over[i]! < pace) count['over too soon']++;
      else if (p.rank[i]! < across) count['too small']++;
    }
    const marks = Object.fromEntries(b.gathered(view).map((m) => [m.why, m.count]));
    expect({ 'over too soon': 0, 'too small': 0, ...marks }).toEqual(count);
    if (across > 1e6) expect(count['too small']).toBeGreaterThan(0);
  }
});

it('does not mix an old block with a new one', async () => {
  const { block, files } = await blockOf(some(3000, 1));
  const view: Look = { in: 'earth', at: [6.3e6, 0, 0], across: 2e7, year: 1700, stretch: 50, pace: 0 };
  let now = block().file;
  const left = new Map(files);
  const b = block(async (file, spot) => {
    if (file === 'block.json') return new TextEncoder().encode(JSON.stringify(now));
    return getWith((name) => left.get(name))(file, spot);
  });
  await b.reach({ ...view, across: 3e7 });
  for (const name of [...left.keys()]) if (name.endsWith('.pack')) left.delete(name);
  await expect(b.find('set0/a')).rejects.toBeInstanceOf(Gone);
  now = { ...now, directory: 'another' };
  await expect(b.find('set0/a')).rejects.toBeInstanceOf(Outdated);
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
  // what it costs is known before it is fetched
  expect(wanted[0]).toMatchObject({ needs: [] });
  expect(wanted[0]!.room).toBeGreaterThan(wanted[0]!.bytes);
  tile.since.forEach((v, i) => void expect(tile.until[i]).toBeGreaterThan(v));
  for (const list of Object.values(tile.columns)) expect(list.BYTES_PER_ELEMENT).toBe(4);
  // what was fetched is still named, because only the engine knows what it kept
  expect(ask().map((w) => w.id)).toContain(tile.id);
  expect((await shelves.record(tile.id, tile.key[0]!)).set.id).toBe('set0');
  expect(lookAt(event, EARTH).at[2]).toBeGreaterThan(4e6);
});
