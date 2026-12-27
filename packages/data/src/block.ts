import { type Event, type Globe, pointIn, type Vec3, yearOf } from '@hkp/contract';
import { away, awayInTime } from './box.ts';
import { type Columns, grow, readColumns } from './columns.ts';
import {
  type BlockFile,
  FORMAT,
  type Kept,
  PAGE,
  type PackEntry,
  type PackHead,
  type SetAbout,
  type Sort,
  type Spot,
  type TileColumns,
  type TileHead,
  type TileWords,
} from './files.ts';
import type { Outline } from './outline.ts';

/** An event in plain numbers, and how far round it to look. */
export interface Look {
  readonly in: string;
  /** In metres along the axes of the frame. */
  readonly at: Vec3;
  readonly across: number;
  readonly year: number;
  /** So many years before and after the date count as near it. */
  readonly stretch: number;
  /** Years that go by in a second. What is over in a moment is left out while time runs fast. */
  readonly pace: number;
}
export const lookAt = (e: Event, frame: Globe, { stretch = 0, pace = 0 } = {}): Look => ({
  ...{ in: e.in, at: pointIn(frame, e.at), across: e.across },
  ...{ year: yearOf(e.when), stretch, pace: Math.abs(pace) },
});

/** One line of the directory: a tile, or a page with more lines. */
export interface Line {
  readonly page: boolean;
  readonly pack: number;
  /** Which of the sorts of the pack a tile holds. */
  readonly sort: number;
  readonly spot: Spot;
  readonly names: number;
  readonly count: number;
  readonly rank: number;
  readonly over: number;
}

/** A tile that is here, as it is in its file. */
export interface Loaded {
  readonly id: string;
  readonly pack: number;
  readonly line: Line;
  readonly head: TileHead;
  readonly columns: TileColumns;
}

/** Something to fetch, and how much a view would miss it. */
export interface Want {
  readonly id: string;
  readonly line: Line;
  readonly worth: number;
}

/** Which sorts of which packs to look at, from `Block.only`. */
export type Only = ReadonlySet<string>;
export interface Reach {
  /** So many requests at the same time. */
  readonly atOnce?: number;
  /** It stops with an error when a view needs more than this. */
  readonly most?: number;
  readonly only?: Only;
}

export type Get = (file: string, spot?: Spot, stop?: AbortSignal) => Promise<Uint8Array>;

/** Fetches parts of files that lie in one folder. A server that cannot send a part sends all of it, once. */
export function getFrom(folder: string): Get {
  const whole = new Map<string, Promise<Uint8Array>>();
  return async (file, spot, stop) => {
    const kept = await whole.get(file);
    if (kept && spot) return kept.subarray(spot[0], spot[0] + spot[1]);
    const answer = await fetch(`${folder}/${file}`, {
      ...(spot && { headers: { Range: `bytes=${spot[0]}-${spot[0] + spot[1] - 1}` } }),
      ...(stop && { signal: stop }),
    });
    if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
    const bytes = new Uint8Array(await answer.arrayBuffer());
    if (!spot || answer.status === 206) return bytes;
    whole.set(file, Promise.resolve(bytes));
    return bytes.subarray(spot[0], spot[0] + spot[1]);
  };
}

interface Page {
  readonly box: Float64Array;
  readonly lines: readonly Line[];
}

const idOf = (file: string, [at]: Spot): string => `${file}:${at}`;

/** Everything that has been compiled, read a little at a time. */
export class Block {
  readonly file: BlockFile;
  readonly #get: Get;
  readonly #pages = new Map<string, Page>();
  readonly #tiles = new Map<string, Loaded>();
  readonly #heads = new Map<number, Promise<PackHead>>();
  readonly #coming = new Map<string, Promise<void>>();
  readonly #words = new Map<string, Promise<TileWords>>();
  readonly #lists = new Map<string, Promise<readonly (readonly [string, number])[]>>();
  readonly #outlines = new Map<string, Promise<Outline | undefined>>();
  readonly #leaves = new Map<string, Promise<readonly Kept[]>>();
  /** What has come over the line so far, in bytes and in requests. */
  readonly spent = { bytes: 0, requests: 0 };

  constructor(file: BlockFile, get: Get) {
    if (file.format !== FORMAT) throw new Error(`Not a block that this can read: ${file.format}`);
    this.file = file;
    this.#get = get;
  }
  static async open(folder: string): Promise<Block> {
    const get = getFrom(folder);
    return new Block(JSON.parse(new TextDecoder().decode(await get('block.json'))), get);
  }

  async #fetch(file: string, spot: Spot, stop?: AbortSignal): Promise<Uint8Array> {
    this.spent.requests++;
    this.spent.bytes += spot[1];
    return this.#get(file, spot, stop);
  }

  /**
   * What a view needs and does not have yet, with what it would miss most at the front. Give it the events that lie ahead
   * as well, the nearest first. It only looks at what is in memory and can be asked in every picture. With `all`, it names
   * the tiles that are here as well.
   */
  want(
    views: readonly Look[],
    { all = false, only }: { readonly all?: boolean; readonly only?: Only } = {},
  ): readonly Want[] {
    const wants = new Map<string, Want>();
    views.forEach((view, i) => {
      this.#walk(view, (id, line, worth) => {
        if (!all && this.#tiles.has(id)) return;
        if (only && !line.page && !only.has(`${line.pack}/${line.sort}`)) return;
        const w = worth / (1 + i);
        if (w > (wants.get(id)?.worth ?? 0)) wants.set(id, { id, line, worth: w });
      });
    });
    return [...wants.values()].sort((a, b) => b.worth - a.worth);
  }

  /** The tiles that a view reaches and that are here. */
  tiles(view: Look, only?: Only): readonly Loaded[] {
    const out: Loaded[] = [];
    this.#walk(view, (id, line) => {
      const t = this.#tiles.get(id);
      if (t && (!only || only.has(`${line.pack}/${line.sort}`))) out.push(t);
    });
    return out;
  }
  /** Leaves out all sets but these. The tiles of others are then not even fetched. */
  async only(...sets: readonly string[]): Promise<Only> {
    const packs = this.file.packs.flatMap((p, i) => (p.sets.some((s) => sets.includes(s)) ? [i] : []));
    const all = await Promise.all(packs.map(async (i) => [i, (await this.head(i)).sorts] as const));
    return new Set(
      all.flatMap(([i, sorts]) => sorts.flatMap((s, k) => (sets.includes(s.set) ? [`${i}/${k}`] : []))),
    );
  }

  /** Goes down the directory as far as it is here. A page that is missing is something to want as well. */
  #walk(view: Look, each: (id: string, line: Line, worth: number) => void): void {
    const root = this.file.frames[view.in];
    if (!root) return;
    const reach = view.across * 0.75;
    const top: Line = {
      page: true,
      pack: 0,
      sort: 0,
      spot: root,
      names: 0,
      count: 0,
      rank: Infinity,
      over: Infinity,
    };
    const go = (line: Line, worth: number): void => {
      const id = idOf(this.file.directory, line.spot);
      const page = this.#pages.get(id);
      // without its page nothing under it can be known, so it comes before any tile of the same worth
      if (!page) {
        each(id, line, worth * 2);
        return;
      }
      page.lines.forEach((l, i) => {
        if (l.rank < view.across || l.over < view.pace) return;
        const far = away(page.box, i, ...view.at);
        const off = awayInTime(page.box, i, view.year);
        if (far > reach || off > view.stretch) return;
        const w = Math.min(4, l.rank / view.across) / (1 + far / reach) / (1 + off / (view.stretch || 1));
        if (l.page) go(l, w);
        else each(idOf(this.file.packs[l.pack]!.file, l.spot), l, w);
      });
    };
    go(top, 8);
  }

  /** Fetches something that was wanted. Asking twice does no harm. */
  bring({ id, line }: Want): Promise<void> {
    const known = this.#coming.get(id);
    if (known) return known;
    const coming = this.#bring(id, line).finally(() => this.#coming.delete(id));
    this.#coming.set(id, coming);
    return coming;
  }
  async #bring(id: string, line: Line): Promise<void> {
    if (line.page) {
      const c = readColumns(await grow(await this.#fetch(this.file.directory, line.spot))).columns;
      const of = (name: string, i: number): number => c[name]![i]!;
      this.#pages.set(id, {
        box: c.box as Float64Array,
        lines: Array.from(c.rank!, (rank, i) => ({
          page: of('page', i) === 1,
          pack: of('pack', i),
          sort: of('sort', i),
          spot: [of('at', i), of('size', i)],
          names: of('names', i),
          count: of('count', i),
          rank,
          over: of('over', i),
        })),
      });
      return;
    }
    this.#tiles.set(id, await this.read({ id, line }));
  }
  /** Fetches a tile for somebody who keeps it. It is not kept here. */
  async read({ id, line }: Pick<Want, 'id' | 'line'>, stop?: AbortSignal): Promise<Loaded> {
    const bytes = await this.#fetch(this.file.packs[line.pack]!.file, line.spot, stop);
    const { head, columns } = readColumns<TileHead>(await grow(bytes));
    return { id, pack: line.pack, line, head, columns: columns as Columns as TileColumns };
  }

  /** Fetches all that a view needs. A page of its own can use this. The engine asks for a little at a time instead. */
  async reach(view: Look, { atOnce = 8, most = 2000, only }: Reach = {}): Promise<readonly Loaded[]> {
    for (let had = 0; ; ) {
      const wants = this.want([view], only && { only }).slice(0, atOnce);
      if (!wants.length) break;
      await Promise.all(wants.map((w) => this.bring(w)));
      had += wants.length;
      if (had > most) throw new Error('There is too much here. Look at less of the space or of the time.');
    }
    return this.tiles(view, only);
  }

  /** Lets go of a tile, to make room. It is wanted again when a view needs it. */
  drop(id: string): void {
    this.#tiles.delete(id);
    this.#words.delete(id);
  }
  get held(): Iterable<Loaded> {
    return this.#tiles.values();
  }

  // ------------------------------------------------------------------------------------------------ what a piece stands for

  head(pack: number): Promise<PackHead> {
    let head = this.#heads.get(pack);
    if (!head) {
      const { file, head: spot } = this.file.packs[pack]!;
      head = this.#fetch(file, spot)
        .then(grow)
        .then(parse<PackHead>);
      this.#heads.set(pack, head);
    }
    return head;
  }
  async sortOf({ pack, sort }: Line): Promise<Sort & { readonly about: SetAbout }> {
    const head = await this.head(pack);
    const one = head.sorts[sort]!;
    return { ...one, about: head.sets.find((s) => s.id === one.set)! };
  }
  /** What the pieces of a tile are called, and which places they lie in. */
  words(tile: Loaded): Promise<TileWords> {
    let words = this.#words.get(tile.id);
    if (!words) {
      const { spot, names } = tile.line;
      const file = this.file.packs[tile.pack]!.file;
      words = this.#fetch(file, [spot[0] + spot[1], names])
        .then(grow)
        .then(parse<TileWords>);
      this.#words.set(tile.id, words);
    }
    return words;
  }
  async record(pack: number, key: number): Promise<Kept> {
    const page = Math.floor(key / PAGE);
    const at = `${pack}/${page}`;
    let leaf = this.#leaves.get(at);
    if (!leaf) {
      const { pages } = await this.head(pack);
      leaf = this.#fetch(this.file.packs[pack]!.file, pages[page]!)
        .then(grow)
        .then(parse<readonly Kept[]>);
      this.#leaves.set(at, leaf);
    }
    return (await leaf)[key % PAGE]!;
  }
  /** The outline of a place, if it has one. */
  outline(name: string, how: 'rough' | 'fine' = 'fine'): Promise<Outline | undefined> {
    const at = `${how} ${name}`;
    let outline = this.#outlines.get(at);
    if (!outline) {
      outline = this.find(name).then(async (r) => {
        if (!r?.outline) return undefined;
        const { file } = this.file.packs[this.#packOf(name)]!;
        return parse<Outline>(await grow(await this.#fetch(file, r.outline[how])));
      });
      this.#outlines.set(at, outline);
    }
    return outline;
  }
  #packOf(name: string): number {
    const set = name.slice(0, name.indexOf('/'));
    return this.file.packs.findIndex((p: PackEntry) => p.sets.includes(set));
  }
  /** Finds a record by its name, such as `battles/q48965466`. */
  async find(name: string): Promise<Kept | undefined> {
    const pack = this.#packOf(name);
    if (pack < 0) return undefined;
    const { ids, moved } = await this.head(pack);
    const id = moved?.[name] ?? name;
    let [low, high] = [0, ids.length - 1];
    while (low < high) {
      const mid = (low + high + 1) >> 1;
      if (ids[mid]!.first <= id) low = mid;
      else high = mid - 1;
    }
    const spot = ids[low]?.spot;
    if (!spot) return undefined;
    const at = `${pack}/${low}`;
    let list = this.#lists.get(at);
    if (!list) {
      list = this.#fetch(this.file.packs[pack]!.file, spot)
        .then(grow)
        .then(parse<readonly (readonly [string, number])[]>);
      this.#lists.set(at, list);
    }
    const key = (await list).find(([name]) => name === id)?.[1];
    return key === undefined ? undefined : this.record(pack, key);
  }
}
const parse = <T>(bytes: Uint8Array): T => JSON.parse(new TextDecoder().decode(bytes)) as T;
