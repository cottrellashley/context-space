import {
  type Ahead,
  between,
  DAY,
  type Event,
  type Globe,
  isMet,
  later,
  type Moment,
  moment,
  onDate,
  onGlobe,
  order,
  secondsLater,
  upAt,
} from '@hkp/contract';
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
  momentIn,
  momentsOf,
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
    from: momentsOf(Array.from(from, moment)),
    to: momentsOf(Array.from(to, moment)),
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
    const n = p.key.length;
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
  const [from, to] = [between(v.when, momentIn(p.from, i)), between(v.when, momentIn(p.to, i))];
  if (from > v.stretch || to < -v.stretch) return false;
  const t = to === Infinity ? 0 : Math.min(1, Math.max(0, -from / (to - from)));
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
    const i = Math.floor(r() * lot.key.length);
    const when = later(momentIn(lot.from, i), r() * 5);
    return {
      ...{ in: 'earth', at: [lot.place[i * 3]!, lot.place[i * 3 + 1]!, lot.place[i * 3 + 2]!], across, when },
      ...{ stretch: k % 2 ? 0 : 10, pace: k % 5 ? 0 : 1 },
    };
  });

  it('misses nothing that is there, however it was cut', async () => {
    let found = 0;
    for (const v of views) {
      const tiles = await block().reach(v);
      lots.forEach((p, pack) => {
        const keys = keysOf(tiles, pack);
        for (let i = 0; i < p.key.length; i++) {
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
          const [from, to] = [momentIn(p.from, i), momentIn(p.to, i)];
          const long = Math.max(p.over[i]!, to.day === Infinity ? 0 : between(from, to));
          const since = secondsLater({ day: head.epoch, second: 0 }, c.since[k]!);
          if (!(Math.abs(between(from, since)) < long * 0.01)) wrong.push(`the date of ${i}`);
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

// Things that follow one another without a gap, all seen from everywhere. In deep time they begin and end with a day, and
// in our time with a thousandth of a second. A tile that holds a billion years cannot tell so little apart.
it.each([
  ['a minute, when some of it is in deep time', 60, 0.2],
  ['a thousandth of a second in our time', 0.001, 0],
])('knows who is there at any date, to %s', async (_, close, deep) => {
  const MANY = 2000;
  const r = chance(4);
  const date = (): Moment => {
    const year = r() < deep ? -(10 ** (4 + r() * 5)) : 1400 + r() * 700;
    const { day, second } = moment(year);
    return { day, second: deep ? 0 : second };
  };
  const p = some(MANY, 11);
  p.rank.fill(1e9);
  p.over.fill(1e12);
  p.radius.fill(1e7);
  const [from, to] = [[] as Moment[], [] as Moment[]];
  for (let i = 0; i < MANY; i++) {
    from.push(i % 5 ? to[i - 1]! : date());
    to.push(secondsLater(from[i]!, deep ? DAY * Math.ceil(r() * 40_000) : r() * 1e9));
  }
  const { block } = await blockOf({ ...p, from: momentsOf(from), to: momentsOf(to) });
  const b = block();
  const all: Look = {
    in: 'earth',
    at: [0, 0, 0],
    across: 4e7,
    when: onDate(1800),
    stretch: Infinity,
    pace: 0,
  };
  const tiles = await b.reach(all);
  expect(tiles.reduce((n, t) => n + t.head.count, 0)).toBe(MANY);

  const dates = Array.from({ length: 3000 }, date);
  for (let k = 0; k < 700; k++) {
    const at = from[Math.floor(r() * MANY)]!;
    dates.push(at, secondsLater(at, close), secondsLater(at, -close));
  }
  // both lists in their order, so that each date needs only a look at how many have begun and ended
  const [begins, ends] = [from.toSorted(order), to.toSorted(order)];
  const upTo = (list: readonly Moment[], when: Moment): number => {
    let [low, high] = [0, list.length];
    while (low < high) {
      const mid = (low + high) >> 1;
      if (order(list[mid]!, when) <= 0) low = mid + 1;
      else high = mid;
    }
    return low;
  };
  const wrong = dates.filter((when) => {
    let count = 0;
    for (const t of tiles) for (let i = 0; i < t.head.count; i++) if (isAt(t, i, when)) count++;
    return count !== upTo(begins, when) - upTo(ends, when);
  });
  expect(wrong).toEqual([]);
});

it('says that there is more, where something is too small or over too soon to be shown', async () => {
  const p = some(6000, 21);
  const b = (await blockOf(p)).block();
  const view: Look = {
    in: 'earth',
    at: [0, 0, 0],
    across: 3e7,
    when: onDate(1700),
    stretch: 1000,
    pace: 1e5,
  };
  const shown = (await b.reach(view)).reduce((n, t) => n + t.head.count, 0);
  const more = b.gathered(view);
  expect(new Set(more.map((m) => m.why))).toEqual(new Set(['too small', 'over too soon']));
  // from the middle of the Earth, with a thousand years to each side, all but deep time is in view
  const now = Array.from(p.key).filter(
    (i) => p.from.day[i]! <= onDate(2700).day && p.to.day[i]! >= onDate(700).day,
  ).length;
  expect(shown + more.reduce((n, m) => n + m.count, 0)).toBeGreaterThanOrEqual(now);
  expect(more.every((m) => m.kind === 'thing' && m.radius > 0 && order(m.from, m.to) <= 0)).toBe(true);
});

it('marks everything in a view that it does not show, also what lies in a tile that is here', async () => {
  const p = some(6000, 23);
  const b = (await blockOf(p)).block();
  const shelves = new Shelves(b, new Map([['earth', EARTH]]));
  const r = chance(6);
  let [inTiles, apart] = [0, 0];
  for (let k = 0; k < 60; k++) {
    const at = [r() * 360 - 180, r() * 160 - 80, 0] as const;
    const event: Event = { in: 'earth', at, across: 10 ** (4.5 + r() * 3), when: moment(1500 + r() * 500) };
    const pace = r() < 0.5 ? 0 : 10 ** (r() * 4 - 2);
    const ahead: Ahead = { event, pace, shutter: r() < 0.5 ? 0 : pace / 30, in: 0 };
    const half = ahead.shutter / 2;
    const covers = [later(event.when, -half), later(event.when, half)] as const;
    const view = lookAt(event, EARTH, { pace, stretch: half });
    const tiles = await b.reach(view);
    const marks = b.gathered(view);
    // what the engine is told from the tiles that it keeps is the same
    const held = new Map(tiles.map((t) => [t.id, forEngine(t, b.sortOf(t.line))]));
    const told = shelves.gathered(ahead, held);
    expect(told.map((m) => [m.why, m.count])).toEqual(marks.map((m) => [m.why, m.count]));

    const seen = new Set<number>();
    for (const { head, columns: c } of tiles) {
      for (let i = 0; i < head.count; i++) {
        if (c.widestOf[i]! >= view.across && c.over[i]! >= pace) seen.add(c.value![i]!);
        else inTiles++;
      }
    }
    let missing = 0;
    for (let i = 0; i < p.key.length; i++) {
      const [from, to] = [momentIn(p.from, i), momentIn(p.to, i)];
      if (seen.has(i) || !isMet(from, to, covers)) continue;
      const far = (from: Float64Array, to: ArrayLike<number>): number =>
        Math.hypot(...[0, 1, 2].map((d) => from[i * 3 + d]! - to[d]!));
      if (Math.min(far(p.place, view.at), far(p.by!, view.at)) > p.radius[i]! + view.across / 2) continue;
      missing++;
      const why = p.over[i]! < pace ? 'over too soon' : 'too small';
      const round = marks.some(
        (m) =>
          (m.why === why || m.count > 1) &&
          far(p.place, m.middle) <= m.radius * 1.0001 + 1 &&
          order(m.from, from) <= 0 &&
          order(m.to, to) >= 0,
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
  for (let i = 0; i < 400; i++) p.from.day[i] = onDate(1500 + (i % 300)).day;
  p.from.second.fill(0);
  p.to.day.fill(0);
  p.to.second.fill(0);
  p.rank[0] = 1e9;
  p.over[0] = 1e9;
  const b = (await blockOf(p)).block();
  for (const [across, pace] of [
    [2e7, 0],
    [2e6, 10],
    [3e5, 1000],
  ] as const) {
    const view = lookAt({ in: 'earth', at: [20, 10, 0], across, when: onDate(1700) }, EARTH, { pace });
    const tiles = await b.reach(view);
    expect(tiles.reduce((n, t) => n + t.head.count, 0)).toBe(400);
    const count = { 'over too soon': 0, 'too small': 0 };
    for (let i = 0; i < 400; i++) {
      const far = Math.hypot(...[0, 1, 2].map((d) => p.place[i * 3 + d]! - view.at[d]!)) - p.radius[i]!;
      if (p.from.day[i]! > onDate(1700).day || far > across * 0.75) continue;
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
  const view: Look = {
    in: 'earth',
    at: [6.3e6, 0, 0],
    across: 2e7,
    when: onDate(1700),
    stretch: 50,
    pace: 0,
  };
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
  const known = some(500, 5);
  // each was there for certain from a day after it began until a day before it was over
  const surely = [...known.key].flatMap((i) => [
    secondsLater(momentIn(known.from, i), DAY),
    secondsLater(momentIn(known.to, i), -DAY),
  ]);
  const p = { ...known, surely: momentsOf(surely) };
  const { block } = await blockOf(p);
  const shelves = new Shelves(block(), new Map([['earth', EARTH]]));
  const event: Event = { in: 'earth', at: [10, 50, 0], across: 2e6, when: onDate(1800) };
  const ask = () => shelves.want([{ event, pace: 0, shutter: 0, in: 0 }]);
  // the directory comes first, on its own
  expect(ask()).toEqual([]);
  let wanted = ask();
  for (let i = 0; i < 50 && !wanted.length; i++) {
    await new Promise((ok) => setTimeout(ok, 10));
    wanted = ask();
  }
  expect(wanted.length).toBeGreaterThan(0);
  const tile = await shelves.fetch(wanted[0]!.id, new AbortController().signal);
  expect(tile).toMatchObject({ set: 'set0', kind: 'thing', in: 'earth' });
  expect(tile.epoch).toEqual({ day: Math.round(tile.epoch.day), second: 0 });
  expect(tile.place.length).toBe(tile.count * 3);
  // what it costs is known before it is fetched
  expect(wanted[0]).toMatchObject({ in: 0, needs: [] });
  expect(wanted[0]!.room).toBeGreaterThan(wanted[0]!.bytes);
  tile.since.forEach((v, i) => void expect(tile.until[i]).toBeGreaterThan(v));
  tile.since.forEach((v, i) => {
    expect(Math.abs(tile.surely![i * 2]! - v - DAY)).toBeLessThan(10);
    if (tile.until[i]! < Infinity)
      expect(Math.abs(tile.surely![i * 2 + 1]! - tile.until[i]! + DAY)).toBeLessThan(10);
  });
  for (const list of Object.values(tile.columns)) expect(list.BYTES_PER_ELEMENT).toBe(4);
  // what was fetched is still named, because only the engine knows what it kept
  expect(ask().map((w) => w.id)).toContain(tile.id);
  expect((await shelves.record(tile.id, tile.key[0]!)).set.id).toBe('set0');
  expect(lookAt(event, EARTH).at[2]).toBeGreaterThan(4e6);
});
