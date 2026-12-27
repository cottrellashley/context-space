import { ENTRIES, order, type Vec3 } from '@hkp/contract';
import { SIDES } from './box.ts';
import { type Columns, shrink, writeColumns } from './columns.ts';
import { type Cut, cut } from './cut.ts';
import {
  type BlockFile,
  FILE,
  FORMAT,
  type Kept,
  LEAF,
  PAGE,
  type PackEntry,
  type PackHead,
  ROOT,
  type SetAbout,
  type Sort,
  type Spot,
  type TileHead,
  type Tree,
} from './files.ts';
import type { Outline } from './outline.ts';
import { outward } from './round.ts';
import { type Moments, momentIn, secondsFrom, written, yearsFrom2000 } from './times.ts';
import { endOf } from './wire.ts';

export { makeFieldDirectory } from './make-field.ts';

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
  readonly from: Moments;
  readonly to: Moments;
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
  /** Two for each piece: from when to when it was there for certain, if that is not all of its time. */
  readonly surely?: Moments;
  /** Why it has no value, or 0. */
  readonly gap?: Uint8Array;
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
  readonly spot: Spot;
  /** How many bytes it takes once it is unpacked. */
  readonly room: number;
  /** How many bytes its names take. They come straight after it. */
  readonly names: number;
}

export interface Pack {
  readonly files: readonly Uint8Array[];
  readonly head: Spot;
  readonly tiles: readonly TileLine[];
  readonly sorts: readonly Sort[];
  readonly records: number;
  readonly pieces: number;
}

/** Puts parts one after the other into files. No part goes over the end of a file. */
class Roll {
  readonly #title: Uint8Array;
  readonly #files: Uint8Array[][] = [];
  #length = FILE;
  constructor(title: string) {
    this.#title = new TextEncoder().encode(`${FORMAT} ${title}\n`);
  }
  /** What belongs together comes in one call, so that it is not torn apart. */
  add(...parts: readonly Uint8Array[]): readonly Spot[] {
    const size = parts.reduce((n, p) => n + p.length, 0);
    if (size > FILE / 2) throw new Error(`One part has ${size} bytes, which is too large for a file`);
    if (this.#length + size > FILE) {
      this.#files.push([this.#title]);
      this.#length = this.#title.length;
    }
    return parts.map((p) => {
      this.#files.at(-1)!.push(p);
      this.#length += p.length;
      return [this.#files.length - 1, this.#length - p.length, p.length, endOf(p)[0]];
    });
  }
  /** Puts a list down, and lists of its parts if it is long. */
  async tree<K extends string | number>(list: readonly (readonly [K, Spot])[]): Promise<Tree<K>> {
    for (let [level, all] = [0, list]; ; level++) {
      if (all.length <= WIDE) return { level, list: all };
      const next: [K, Spot][] = [];
      for (let i = 0; i < all.length; i += WIDE) {
        next.push([all[i]![0], this.add(await json(all.slice(i, i + WIDE)))[0]!]);
      }
      all = next;
    }
  }
  join(): readonly Uint8Array[] {
    return this.#files.map((parts) => {
      const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
      let at = 0;
      for (const p of parts) {
        out.set(p, at);
        at += p.length;
      }
      return out;
    });
  }
}
/** The most lines in a list that is not cut in parts. */
const WIDE = 512;
const json = (v: unknown): Promise<Uint8Array> => shrink(new TextEncoder().encode(JSON.stringify(v)));

export function boxesOf(p: Pieces): Float64Array {
  const n = p.key.length;
  const out = new Float64Array(n * SIDES);
  for (let i = 0; i < n; i++) {
    for (let d = 0; d < 3; d++) {
      const a = p.place[i * 3 + d]!;
      const b = p.by ? p.by[i * 3 + d]! : a;
      out[i * SIDES + d] = Math.min(a, b) - p.radius[i]!;
      out[i * SIDES + 4 + d] = Math.max(a, b) + p.radius[i]!;
    }
    out[i * SIDES + 3] = yearsFrom2000(momentIn(p.from, i));
    out[i * SIDES + 7] = yearsFrom2000(momentIn(p.to, i));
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
  const roll = new Roll('pack');
  const tiles: TileLine[] = [];
  let count = 0;
  for (const p of pieces) {
    count += p.key.length;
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
        const [spot, names] = roll.add(data, words);
        tiles.push({ ...line, spot: spot!, room: endOf(data)[1], names: names![2] });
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
    ([id, ...both]) => {
      const [rough, fine] = roll.add(...both);
      drawn.set(id, { rough: rough!, fine: fine! });
    },
  );
  const pages: [number, Spot][] = [];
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
    (bytes) => void pages.push([pages.length * PAGE, roll.add(bytes)[0]!]),
  );
  all.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const ids: [string, Spot][] = [];
  await inTurn(
    all.length,
    2048,
    async (from, to) => [all[from]![0], await json(all.slice(from, to))] as const,
    ([first, bytes]) => void ids.push([first, roll.add(bytes)[0]!]),
  );
  const head: PackHead = {
    ...{ sets, pages: await roll.tree(pages), ids: await roll.tree(ids) },
    ...(moved && { moved }),
  };
  const [spot] = roll.add(await json(head));
  return { files: roll.join(), head: spot!, tiles, sorts, records: records.length, pieces: count };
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
  readonly line: Omit<TileLine, 'spot' | 'room' | 'names'>;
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
  const [from, to] = [Array.from(own, (i) => momentIn(p.from, i)), Array.from(own, (i) => momentIn(p.to, i))];
  const ends = [...from, ...to].filter((m) => Number.isFinite(m.day)).sort(order);
  // things that have hours count from their own day if they all have the same one, such as the first of all
  const epoch = ends.length ? Math.floor((ends[0]!.day + ends.at(-1)!.day) / 2) : 0;
  const pick = <T extends Float32Array | Uint32Array | Uint16Array | Uint8Array>(from: T): T => {
    const out = new (from.constructor as new (n: number) => T)(n);
    for (let k = 0; k < n; k++) out[k] = from[own[k]!]!;
    return out;
  };
  const place = new Float32Array(n * 3);
  const by = p.by && new Float32Array(n * 3);
  const [since, until] = [new Float64Array(n), new Float64Array(n)];
  const surely = p.surely && new Float64Array(n * 2);
  let [doubt, gaps] = [false, false];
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
    since[k] = secondsFrom(epoch, from[k]!);
    until[k] = secondsFrom(epoch, to[k]!);
    if (surely) {
      surely[k * 2] = secondsFrom(epoch, momentIn(p.surely!, i * 2));
      surely[k * 2 + 1] = secondsFrom(epoch, momentIn(p.surely!, i * 2 + 1));
      doubt ||= surely[k * 2] !== since[k] || surely[k * 2 + 1] !== until[k];
    }
    gaps ||= !!p.gap?.[i];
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
    ...(doubt && { surely: surely! }),
    ...(gaps && { gap: pick(p.gap!) }),
    ...more,
  };
  const radius = Math.hypot(half, half2, half3) / 2;
  const least = (a: Float32Array): number => a.reduce((x, y) => Math.min(x, y));
  const most = (a: Float32Array): number => a.reduce((x, y) => Math.max(x, y));
  const [rank, slow] = [most(widestOf), most(over)];
  const head: TileHead = {
    ...{
      frame: p.frame,
      sort: p.sort,
      middle,
      radius: Number.isFinite(radius) ? radius : null,
      epoch,
      count: n,
    },
    ...{ closest: closestOf ? least(closestOf) : 0, widest: rank },
    from: written(from.reduce((a, b) => (order(b, a) < 0 ? b : a))),
    to: written(to.reduce((a, b) => (order(b, a) > 0 ? b : a))),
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

/** One line of the directory: a tile, or a page with more lines. */
interface DirectoryLine extends Omit<TileLine, 'frame'> {
  readonly page: 0 | 1;
  readonly pack: number;
  /** How many pieces there are in it and under it. */
  readonly pieces: number;
}

/**
 * One directory over the tiles of all packs. All that a page says of the pages under it is on the page itself, so a reader
 * goes from one level to the next in one trip, however many pages that takes. Two levels do for half a million tiles.
 */
export async function makeDirectory(
  packs: readonly (readonly TileLine[])[],
): Promise<{ readonly files: readonly Uint8Array[]; readonly frames: Record<string, Spot> }> {
  const roll = new Roll('directory');
  const byFrame = new Map<string, DirectoryLine[]>();
  packs.forEach((tiles, pack) => {
    for (const { frame, ...line } of tiles) {
      if (!byFrame.has(frame)) byFrame.set(frame, []);
      byFrame.get(frame)!.push({ ...line, page: 0, pack, pieces: line.count });
    }
  });
  const frames: Record<string, Spot> = {};
  for (const [frame, tiles] of [...byFrame].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    let lines: readonly DirectoryLine[] = tiles;
    while (lines.length > ROOT) {
      const lot = {
        boxes: new Float64Array(lines.length * SIDES),
        rank: Float32Array.from(lines, (l) => l.rank),
        over: Float32Array.from(lines, (l) => l.over),
      };
      lines.forEach((l, i) => void lot.boxes.set(l.box, i * SIDES));
      // what lies close together comes close together, so that neighbours can be fetched in one go
      const pages: Cut[] = [];
      const visit = (c: Cut): void => {
        if (c.own.length) pages.push(c);
        c.under.forEach(visit);
      };
      visit(cut(lot, LEAF, false));
      const above: DirectoryLine[] = [];
      for (const { own, box } of pages) {
        const all = Array.from(own, (i) => lines[i]!);
        const bytes = await shrink(writeColumns({}, pageOf(all)));
        above.push({
          ...{ page: 1, pack: 0, sort: 0, box, spot: roll.add(bytes)[0]!, room: endOf(bytes)[1], names: 0 },
          ...{ rank: Math.max(...all.map((l) => l.rank)), over: Math.max(...all.map((l) => l.over)) },
          ...{ count: all.length, pieces: all.reduce((n, l) => n + l.pieces, 0) },
        });
      }
      lines = above;
    }
    frames[frame] = roll.add(await shrink(writeColumns({}, pageOf(lines))))[0]!;
  }
  return { files: roll.join(), frames };
}

function pageOf(lines: readonly DirectoryLine[]): Columns {
  const n = lines.length;
  const box = new Float32Array(n * SIDES);
  // boxes are written with 32 bits, and may only grow by that
  lines.forEach((l, i) => {
    for (let d = 0; d < SIDES; d++) box[i * SIDES + d] = outward(l.box[d]!, d < 4 ? -1 : 1);
  });
  const whole = (of: (l: DirectoryLine) => number): Uint32Array => Uint32Array.from(lines, of);
  return {
    box,
    rank: Float32Array.from(lines, (l) => l.rank),
    over: Float32Array.from(lines, (l) => l.over),
    ...{ count: whole((l) => l.count), pieces: whole((l) => l.pieces), room: whole((l) => l.room) },
    ...{ pack: Uint16Array.from(lines, (l) => l.pack), sort: Uint16Array.from(lines, (l) => l.sort) },
    ...{ file: whole((l) => l.spot[0]), at: whole((l) => l.spot[1]), size: whole((l) => l.spot[2]) },
    ...{ check: whole((l) => l.spot[3]), names: whole((l) => l.names) },
    page: Uint8Array.from(lines, (l) => l.page),
  };
}

export const makeBlock = (
  directory: string,
  frames: Readonly<Record<string, Spot>>,
  packs: readonly PackEntry[],
): BlockFile => ({ format: FORMAT, directory, frames, packs });
