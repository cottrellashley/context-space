import { ENTRIES, type Vec3 } from '@hkp/contract';
import { empty, hold, SIDES } from './box.ts';
import { type Columns, shrink, writeColumns } from './columns.ts';
import { type Cut, cut } from './cut.ts';
import {
  type BlockFile,
  FORMAT,
  type Kept,
  LEAF,
  PAGE,
  type PackEntry,
  type PackHead,
  type SetAbout,
  type Sort,
  type Spot,
  type TileHead,
} from './files.ts';
import type { Outline } from './outline.ts';

/**
 * Any number of pieces of one kind in one frame, as columns. A piece is one thing, or one part of its way, for one stretch
 * of time.
 */
export interface Pieces {
  readonly frame: string;
  /** Which of the sorts of the pack they are. */
  readonly sort: number;
  /** Three for each piece, in metres along the axes of the frame. */
  readonly place: Float64Array;
  /** Where it is at the end of its time, if it moves. */
  readonly by?: Float64Array;
  readonly from: Float64Array;
  readonly to: Float64Array;
  /** How far it reaches from its middle, in metres. */
  readonly radius: Float32Array;
  /** The widest view in which it is there, and the closest if there is one. */
  readonly rank: Float32Array;
  readonly close?: Float32Array;
  readonly over: Float32Array;
  readonly key: Uint32Array;
  readonly role: Uint8Array;
  readonly name: Uint32Array;
  /** The place with an outline that it lies in, counted from 1, or 0. */
  readonly area?: Uint32Array;
  readonly value?: Float32Array;
  readonly numbers: Readonly<Record<string, Float32Array>>;
}

/** What the directory has to know of a tile. */
export interface TileLine {
  readonly frame: string;
  readonly sort: number;
  readonly box: Float64Array;
  readonly rank: number;
  readonly over: number;
  readonly count: number;
  readonly at: number;
  readonly size: number;
  /** How many bytes its names take. They come straight after it. */
  readonly names: number;
}

export interface Pack {
  readonly bytes: Uint8Array;
  readonly head: Spot;
  readonly tiles: readonly TileLine[];
  readonly records: number;
  readonly pieces: number;
}

class Roll {
  readonly parts: Uint8Array[] = [];
  length = 0;
  add(bytes: Uint8Array): Spot {
    const at = this.length;
    this.parts.push(bytes);
    this.length += bytes.length;
    return [at, bytes.length];
  }
  join(): Uint8Array {
    const out = new Uint8Array(this.length);
    let at = 0;
    for (const p of this.parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
}
const json = (v: unknown): Promise<Uint8Array> => shrink(new TextEncoder().encode(JSON.stringify(v)));

export function boxesOf(p: Pieces): Float64Array {
  const n = p.from.length;
  const out = new Float64Array(n * SIDES);
  for (let i = 0; i < n; i++) {
    for (let d = 0; d < 3; d++) {
      const a = p.place[i * 3 + d]!;
      const b = p.by ? p.by[i * 3 + d]! : a;
      out[i * SIDES + d] = Math.min(a, b) - p.radius[i]!;
      out[i * SIDES + 4 + d] = Math.max(a, b) + p.radius[i]!;
    }
    out[i * SIDES + 3] = p.from[i]!;
    out[i * SIDES + 7] = p.to[i]!;
  }
  return out;
}

export interface Contents {
  readonly sets: readonly SetAbout[];
  readonly sorts: readonly Sort[];
  readonly names: readonly string[];
  readonly areas?: readonly string[];
  /** The outlines of records, by their ids. */
  readonly outlines?: ReadonlyMap<string, { readonly rough: Outline; readonly fine: Outline }>;
  readonly pieces: readonly Pieces[];
  /** The records in the order of their keys. */
  readonly records:
    | readonly Kept[]
    | { readonly length: number; page(from: number, to: number): readonly Kept[] };
  /** Names that records had before, and their names now. */
  readonly moved?: Readonly<Record<string, string>>;
}

export async function makePack({
  sets,
  sorts,
  names,
  areas = [],
  outlines,
  pieces,
  records,
  moved,
}: Contents): Promise<Pack> {
  const roll = new Roll();
  roll.add(new TextEncoder().encode(`${FORMAT} pack\n`));
  const tiles: TileLine[] = [];
  let count = 0;
  for (const p of pieces) {
    count += p.from.length;
    const tree = cut({ boxes: boxesOf(p), rank: p.rank, over: p.over }, ENTRIES);
    // the tiles that a view asks for together lie near each other in the file, so they can come in one go
    const line: Cut[] = [tree];
    for (let i = 0; i < line.length; i++) line.push(...line[i]!.under);
    const full = line.filter((c) => c.own.length);
    await inTurn(
      full.length,
      1,
      async (i) => tile(p, full[i]!, names, areas),
      ({ data, words, line }) => {
        const [at, size] = roll.add(data);
        tiles.push({ ...line, at, size, names: roll.add(words)[1] });
      },
    );
  }
  const some = (from: number, to: number): readonly Kept[] =>
    'page' in records ? records.page(from, to) : records.slice(from, to);
  const drawn = new Map<string, NonNullable<Kept['outline']>>();
  const shapes = [...(outlines ?? [])];
  await inTurn(
    shapes.length,
    1,
    async (i) => {
      const [id, { rough, fine }] = shapes[i]!;
      return [id, await json(rough), await json(fine)] as const;
    },
    ([id, rough, fine]) => void drawn.set(id, { rough: roll.add(rough), fine: roll.add(fine) }),
  );
  const pages: Spot[] = [];
  const all: [string, number][] = [];
  await inTurn(
    records.length,
    PAGE,
    (from, to) => {
      const page = some(from, to).map((r) => {
        const outline = drawn.get(r.id);
        return outline ? { ...r, outline } : r;
      });
      page.forEach((r, k) => void all.push([r.id, from + k]));
      return json(page);
    },
    (bytes) => void pages.push(roll.add(bytes)),
  );
  all.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const ids: { first: string; spot: Spot }[] = [];
  await inTurn(
    all.length,
    2048,
    async (from, to) => ({ first: all[from]![0], bytes: await json(all.slice(from, to)) }),
    ({ first, bytes }) => void ids.push({ first, spot: roll.add(bytes) }),
  );
  const head: PackHead = { sets, sorts, pages, ids, ...(moved && { moved }) };
  const spot = roll.add(await json(head));
  return { bytes: roll.join(), head: spot, tiles, records: records.length, pieces: count };
}

/** Does the work on many parts at once, and puts them down in their order. */
async function inTurn<T>(
  length: number,
  step: number,
  work: (from: number, to: number) => Promise<T>,
  put: (done: T) => void,
): Promise<void> {
  const AT_ONCE = 32;
  for (let i = 0; i < length; i += step * AT_ONCE) {
    const some: Promise<T>[] = [];
    for (let k = i; k < Math.min(length, i + step * AT_ONCE); k += step) {
      some.push(work(k, Math.min(length, k + step)));
    }
    for (const done of await Promise.all(some)) put(done);
  }
}

type Ready = {
  readonly data: Uint8Array;
  readonly words: Uint8Array;
  readonly line: Omit<TileLine, 'at' | 'size' | 'names'>;
};
async function tile(
  p: Pieces,
  { own, box }: Cut,
  names: readonly string[],
  areas: readonly string[],
): Promise<Ready> {
  const n = own.length;
  const middle = [0, 1, 2].map((d) => {
    const at = (box[d]! + box[d + 4]!) / 2;
    return Number.isFinite(at) ? at : 0;
  }) as unknown as Vec3;
  const ends = [...own].flatMap((i) => [p.from[i]!, p.to[i]!]).filter(Number.isFinite);
  const epoch = ends.length ? (Math.min(...ends) + Math.max(...ends)) / 2 : 0;
  const pick = <T extends Float32Array | Uint32Array | Uint16Array | Uint8Array>(from: T): T => {
    const out = new (from.constructor as new (n: number) => T)(n);
    for (let k = 0; k < n; k++) out[k] = from[own[k]!]!;
    return out;
  };
  const place = new Float32Array(n * 3);
  const by = p.by && new Float32Array(n * 3);
  const [since, until] = [new Float32Array(n), new Float32Array(n)];
  // words are written once for each tile, and pieces name them by number
  const [said, lies] = [new Map<number, number>(), new Map<number, number>()];
  const numbered = (seen: Map<number, number>, w: number): number => {
    if (!seen.has(w)) seen.set(w, seen.size);
    return seen.get(w)!;
  };
  const [name, area] = [new Uint16Array(n), new Uint16Array(n)];
  own.forEach((i, k) => {
    for (let d = 0; d < 3; d++) {
      place[k * 3 + d] = p.place[i * 3 + d]! - middle[d]!;
      if (by) by[k * 3 + d] = p.by![i * 3 + d]! - middle[d]!;
    }
    since[k] = p.from[i]! - epoch;
    until[k] = p.to[i]! - epoch;
    // what is over in a moment must not be over before it began, once its dates are rounded
    if (until[k]! <= since[k]! && p.to[i]! > p.from[i]!) until[k] = after(since[k]!);
    name[k] = numbered(said, p.name[i]!);
    if (p.area?.[i]) area[k] = numbered(lies, p.area[i]!) + 1;
  });
  const [reach, role] = [pick(p.radius), pick(p.role)];
  const more: Columns = {};
  if (p.value) more.value = pick(p.value);
  for (const [word, all] of Object.entries(p.numbers)) more[word] = pick(all);
  // a column in which nobody of this tile has anything is left out
  for (const [word, all] of Object.entries(more)) if (all.every((v) => Number.isNaN(v))) delete more[word];
  const [widestOf, over, key] = [pick(p.rank), pick(p.over), pick(p.key)];
  const closestOf = p.close && pick(p.close);
  const moves = by?.some((v, k) => v !== place[k]);
  const [half, half2, half3] = [box[4]! - box[0]!, box[5]! - box[1]!, box[6]! - box[2]!];
  const columns: Columns = {
    ...{ place, since, until, widestOf, key, over, name },
    ...(closestOf?.some(Boolean) && { closestOf }),
    ...(reach.some(Boolean) && { radius: reach }),
    ...(role.some(Boolean) && { role }),
    ...(area.some(Boolean) && { area }),
    ...(moves && { by: by! }),
    ...more,
  };
  const radius = Math.hypot(half, half2, half3) / 2;
  const least = (a: Float32Array): number => a.reduce((x, y) => Math.min(x, y));
  const most = (a: Float32Array): number => a.reduce((x, y) => Math.max(x, y));
  const [rank, slow] = [most(widestOf), most(over)];
  const head: TileHead = {
    ...{ frame: p.frame, sort: p.sort, middle, radius: ended(radius), epoch, count: n },
    ...{ closest: closestOf ? least(closestOf) : 0, widest: rank },
    ...{ from: ended(box[3]!), to: ended(box[7]!) },
  };
  const [data, words] = await Promise.all([
    shrink(writeColumns(head, columns)),
    json({
      names: [...said.keys()].map((w) => names[w]!),
      areas: [...lies.keys()].map((a) => areas[a - 1]!),
    }),
  ]);
  return { data, words, line: { frame: p.frame, sort: p.sort, box, count: n, rank, over: slow } };
}

const bits = new DataView(new ArrayBuffer(4));
/** The next number that 32 bits can hold. */
function after(v: number): number {
  if (v === 0) return 1e-9;
  bits.setFloat32(0, v);
  bits.setInt32(0, bits.getInt32(0) + (v > 0 ? 1 : -1));
  return bits.getFloat32(0);
}
const ended = (year: number): number | null => (Number.isFinite(year) ? year : null);

/** One directory over the tiles of all packs, however many there are. */
export async function makeDirectory(
  packs: readonly (readonly TileLine[])[],
): Promise<{ readonly bytes: Uint8Array; readonly frames: Record<string, Spot> }> {
  const roll = new Roll();
  roll.add(new TextEncoder().encode(`${FORMAT} directory\n`));
  const byFrame = new Map<string, { line: TileLine; pack: number }[]>();
  packs.forEach((tiles, pack) => {
    for (const line of tiles) {
      if (!byFrame.has(line.frame)) byFrame.set(line.frame, []);
      byFrame.get(line.frame)!.push({ line, pack });
    }
  });
  const frames: Record<string, Spot> = {};
  for (const [frame, all] of [...byFrame].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    const boxes = new Float64Array(all.length * SIDES);
    all.forEach(({ line }, i) => void boxes.set(line.box, i * SIDES));
    const lot = {
      boxes,
      rank: Float32Array.from(all, (a) => a.line.rank),
      over: Float32Array.from(all, (a) => a.line.over),
    };
    // from the bottom up, because a page has to say where the pages under it are
    const write = async (c: Cut): Promise<Spot> => {
      const under = [];
      for (const u of c.under) under.push({ cut: u, spot: await write(u) });
      const n = c.own.length + under.length;
      const page = {
        box: new Float64Array(n * SIDES),
        rank: new Float32Array(n),
        over: new Float32Array(n),
        count: new Uint32Array(n),
        pack: new Uint32Array(n),
        sort: new Uint16Array(n),
        at: new Float64Array(n),
        size: new Uint32Array(n),
        names: new Uint32Array(n),
        page: new Uint8Array(n),
      };
      const set = (
        i: number,
        box: Float64Array,
        v: Omit<TileLine, 'box' | 'frame'>,
        pack: number,
        is: number,
      ) => {
        page.box.set(box, i * SIDES);
        page.rank[i] = v.rank;
        page.over[i] = v.over;
        page.count[i] = v.count;
        page.pack[i] = pack;
        page.sort[i] = v.sort;
        page.at[i] = v.at;
        page.size[i] = v.size;
        page.names[i] = v.names;
        page.page[i] = is;
      };
      c.own.forEach((k, i) => void set(i, all[k]!.line.box, all[k]!.line, all[k]!.pack, 0));
      under.forEach(({ cut: u, spot: [at, size] }, i) => {
        const tiles = u.count;
        set(
          c.own.length + i,
          u.all,
          { rank: u.rank, over: u.over, count: tiles, sort: 0, at, size, names: 0 },
          0,
          1,
        );
      });
      return roll.add(await shrink(writeColumns({}, page)));
    };
    frames[frame] = await write(cut(lot, LEAF, false));
  }
  return { bytes: roll.join(), frames };
}

export const makeBlock = (
  directory: string,
  frames: Readonly<Record<string, Spot>>,
  packs: readonly PackEntry[],
): BlockFile => ({ format: FORMAT, directory, frames, packs });

/** Round everything in a list of tiles. */
export function around(tiles: readonly TileLine[]): Float64Array {
  const out = empty();
  for (const t of tiles) hold(out, 0, t.box, 0);
  return out;
}
