import { type Event, type Gathered, type Globe, type Moment, pointIn, type Vec3 } from '@hkp/contract';
import { away, awayInTime, SIDES } from './box.ts';
import { type Columns, readColumns } from './columns.ts';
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
  type Tree,
} from './files.ts';
import { ballOf, hiddenIn, type Things, thingsOf } from './hidden.ts';
import type { Outline } from './outline.ts';
import { yearsFrom2000 } from './times.ts';
import { type Get, Gone, getFrom, open, Recent } from './wire.ts';

/** An event in plain numbers, and how far round it to look. */
export interface Look {
  readonly in: string;
  /** In metres along the axes of the frame. */
  readonly at: Vec3;
  readonly across: number;
  readonly when: Moment;
  /** So many years before and after the date count as near it. For a picture that is half of what it covers. */
  readonly stretch: number;
  /** Years that go by in a second. What is over in a moment is left out while time runs fast. */
  readonly pace: number;
}
export const lookAt = (e: Event, frame: Globe, { stretch = 0, pace = 0 } = {}): Look => ({
  ...{ in: e.in, at: pointIn(frame, e.at), across: e.across },
  ...{ when: e.when, stretch, pace: Math.abs(pace) },
});

/** One line of the directory: a tile, or a page with more lines. */
export interface Line {
  readonly page: boolean;
  readonly pack: number;
  /** Which of the sorts of the pack a tile holds. */
  readonly sort: number;
  readonly spot: Spot;
  /** How many bytes it takes once it is unpacked. */
  readonly room: number;
  readonly names: number;
  readonly count: number;
  /** How many pieces there are in it and under it. */
  readonly pieces: number;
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
  /** Which of the views is the first that needs it. */
  readonly first: number;
}

/** Which sorts of which packs to look at, from `Block.only`. */
export type Only = ReadonlySet<string>;
export interface Reach {
  /** It stops with an error when a view needs more than this. */
  readonly most?: number;
  readonly only?: Only;
}

/** There is a newer block, and this one can no longer be read. Open the block again. */
export class Outdated extends Error {}

interface Page {
  readonly box: Float32Array;
  readonly lines: readonly Line[];
  used: number;
}

const idOf = (file: string, [n, at]: Spot): string => `${file}.${n}:${at}`;
/** So many pages of the directory are kept. A view needs about ten. */
const PAGES = 512;

/** Everything that has been compiled, read a little at a time. */
export class Block {
  readonly file: BlockFile;
  readonly #get: Get;
  readonly #pages = new Map<string, Page>();
  readonly #tiles = new Map<string, Loaded>();
  readonly #heads = new Recent<PackHead>(256);
  readonly #coming = new Map<string, Promise<void>>();
  readonly #words = new Recent<TileWords>(1024);
  readonly #lists = new Recent<unknown>(256);
  readonly #outlines = new Recent<Outline | undefined>(4096);
  readonly #leaves = new Recent<readonly Kept[]>(256);
  #clock = 0;
  /** What was asked for so far, in bytes and in parts. Neighbours can come in one request. */
  readonly spent = { bytes: 0, parts: 0 };

  constructor(file: BlockFile, get: Get) {
    if (file.format !== FORMAT) throw new Error(`Not a block that this can read: ${file.format}`);
    this.file = file;
    this.#get = get;
  }
  static async open(folder: string): Promise<Block> {
    const get = getFrom(folder);
    return new Block(JSON.parse(new TextDecoder().decode(await get(BLOCK, undefined, { again: true }))), get);
  }

  async #open(
    kind: 'dir' | 'pack',
    name: string,
    [n, ...spot]: Spot,
    stop?: AbortSignal,
  ): Promise<Uint8Array> {
    this.spent.parts++;
    this.spent.bytes += spot[1];
    try {
      return await open(this.#get, [`${name}.${n}.${kind}`, ...spot], stop);
    } catch (e) {
      if (!(e instanceof Gone)) throw e;
      // files are never changed, so one that is gone belongs to an old block. The two must not be mixed
      const now = JSON.parse(new TextDecoder().decode(await this.#get(BLOCK, undefined, { again: true })));
      if (now.directory === this.file.directory) throw e;
      throw new Outdated('There is a newer block. Open it again.');
    }
  }
  async #json<T>(pack: number, spot: Spot): Promise<T> {
    return JSON.parse(new TextDecoder().decode(await this.#open('pack', this.file.packs[pack]!.file, spot)));
  }

  /**
   * What a view needs and does not have yet, with what it would miss most at the front. Give it the events that lie ahead
   * as well, the nearest first. What only they need comes later. It only looks at what is in memory and can be asked in every picture. With `all`, it names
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
        const had = wants.get(id);
        if (!had || worth > had.worth) wants.set(id, { id, line, worth, first: had?.first ?? i });
      });
    });
    return [...wants.values()].sort((a, b) => b.worth / (1 + b.first) - a.worth / (1 + a.first));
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
  only(...sets: readonly string[]): Only {
    return new Set(
      this.file.packs.flatMap(({ sorts }, i) =>
        sorts.flatMap((s, k) => (sets.includes(s.set) ? [`${i}/${k}`] : [])),
      ),
    );
  }

  /**
   * What there is in a view besides what it shows one by one. It is known without fetching anything, as far as the
   * directory and the tiles are here. Whoever keeps tiles elsewhere has to say what is in them.
   */
  gathered(
    view: Look,
    here: (id: string) => Things | undefined = (id) => {
      const t = this.#tiles.get(id);
      return t && thingsOf(t);
    },
  ): readonly Gathered[] {
    const out: Gathered[] = [];
    this.#walk(
      view,
      (id, line) => {
        const things = line.page ? undefined : here(id);
        const { kind } = this.sortOf(line);
        if (things) for (const h of hiddenIn(things, view)) out.push({ ...h, kind, in: view.in });
      },
      (l, box) => {
        const why = l.over < view.pace ? 'over too soon' : 'too small';
        const kind = l.page ? undefined : this.sortOf(l).kind;
        out.push({ why, count: l.pieces, ...ballOf(box), ...(kind && { kind }), in: view.in });
      },
    );
    return out;
  }

  /** Goes down the directory as far as it is here. A page that is missing is something to want as well. */
  #walk(
    view: Look,
    each: (id: string, line: Line, worth: number) => void,
    gather?: (line: Line, box: Float32Array) => void,
  ): void {
    const root = this.file.frames[view.in];
    if (!root) return;
    const [reach, year] = [view.across * 0.75, yearsFrom2000(view.when)];
    const top: Line = {
      ...{ page: true, pack: 0, sort: 0, spot: root, room: 0, names: 0, count: 0, pieces: 0 },
      ...{ rank: Infinity, over: Infinity },
    };
    this.#clock++;
    const go = (line: Line, worth: number): void => {
      const id = idOf(this.file.directory, line.spot);
      const page = this.#pages.get(id);
      // without its page nothing under it can be known, so it comes before any tile of the same worth
      if (!page) {
        each(id, line, worth * 2);
        return;
      }
      page.used = this.#clock;
      page.lines.forEach((l, i) => {
        const hidden = l.rank < view.across || l.over < view.pace;
        if (hidden && !gather) return;
        const far = away(page.box, i, ...view.at);
        const off = awayInTime(page.box, i, year);
        if (far > reach || off > view.stretch) return;
        if (hidden) {
          gather!(l, page.box.subarray(i * SIDES, (i + 1) * SIDES));
          return;
        }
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
      const c = readColumns(await this.#open('dir', this.file.directory, line.spot)).columns;
      const of = (name: string, i: number): number => c[name]![i]!;
      this.#pages.set(id, {
        used: this.#clock,
        box: c.box as Float32Array,
        lines: Array.from(c.rank!, (rank, i) => ({
          ...{ page: of('page', i) === 1, pack: of('pack', i), sort: of('sort', i) },
          ...{ spot: [of('file', i), of('at', i), of('size', i), of('check', i)] as const },
          ...{ room: of('room', i), names: of('names', i), count: of('count', i), pieces: of('pieces', i) },
          ...{ rank, over: of('over', i) },
        })),
      });
      if (this.#pages.size > PAGES) {
        const old = [...this.#pages].sort((a, b) => a[1].used - b[1].used);
        for (const [name] of old.slice(0, PAGES / 4)) this.#pages.delete(name);
      }
      return;
    }
    this.#tiles.set(id, await this.read({ id, line }));
  }
  /** Fetches a tile for somebody who keeps it. It is not kept here. */
  async read({ id, line }: Pick<Want, 'id' | 'line'>, stop?: AbortSignal): Promise<Loaded> {
    const bytes = await this.#open('pack', this.file.packs[line.pack]!.file, line.spot, stop);
    const { head, columns } = readColumns<TileHead>(bytes);
    return { id, pack: line.pack, line, head, columns: columns as Columns as TileColumns };
  }

  /**
   * Fetches all that a view needs, everything on one level at the same time. A page of its own can use this. The engine
   * asks for a little at a time instead.
   */
  async reach(view: Look, { most = 2000, only }: Reach = {}): Promise<readonly Loaded[]> {
    for (let had = 0; ; ) {
      const wants = this.want([view], only && { only });
      if (!wants.length) break;
      had += wants.length;
      if (had > most) throw new Error('There is too much here. Look at less of the space or of the time.');
      await Promise.all(wants.map((w) => this.bring(w)));
    }
    return this.tiles(view, only);
  }

  /** Lets go of a tile, to make room. It is wanted again when a view needs it. */
  drop(id: string): void {
    this.#tiles.delete(id);
    this.#words.drop(id);
  }
  get held(): Iterable<Loaded> {
    return this.#tiles.values();
  }

  // ------------------------------------------------------------------------------------------------ what a piece stands for

  head(pack: number): Promise<PackHead> {
    return this.#heads.get(`${pack}`, () => this.#json(pack, this.file.packs[pack]!.head));
  }
  sortOf({ pack, sort }: Pick<Line, 'pack' | 'sort'>): Sort {
    return this.file.packs[pack]!.sorts[sort]!;
  }
  async aboutOf({ pack, sort }: Pick<Line, 'pack' | 'sort'>): Promise<SetAbout> {
    const { set } = this.sortOf({ pack, sort });
    return (await this.head(pack)).sets.find((s) => s.id === set)!;
  }
  /** What the pieces of a tile are called, and which places they lie in. */
  words({ id, pack, line: { spot, names } }: Loaded): Promise<TileWords> {
    return this.#words.get(id, async () => {
      this.spent.parts++;
      this.spent.bytes += names;
      const file = `${this.file.packs[pack]!.file}.${spot[0]}.pack`;
      return JSON.parse(new TextDecoder().decode(await open(this.#get, [file, spot[1] + spot[2], names])));
    });
  }
  /** Goes down a list that is cut in parts, to the last line whose name is not after `name`. */
  async #down<K extends string | number>(
    pack: number,
    { level, list }: Tree<K>,
    name: K,
  ): Promise<Spot | undefined> {
    for (let [left, here] = [level, list]; ; left--) {
      let [low, high] = [0, here.length - 1];
      while (low < high) {
        const mid = (low + high + 1) >> 1;
        if (here[mid]![0] <= name) low = mid;
        else high = mid - 1;
      }
      const spot = here[low]?.[1];
      if (!left || !spot) return spot;
      here = await this.#list<Tree<K>['list']>(pack, spot);
    }
  }
  #list<T>(pack: number, spot: Spot): Promise<T> {
    return this.#lists.get(`${pack}/${spot[0]}:${spot[1]}`, () => this.#json(pack, spot)) as Promise<T>;
  }
  async record(pack: number, key: number): Promise<Kept> {
    const page = Math.floor(key / PAGE);
    const leaf = await this.#leaves.get(`${pack}/${page}`, async () => {
      const spot = await this.#down(pack, (await this.head(pack)).pages, key);
      return this.#json(pack, spot!);
    });
    return leaf[key % PAGE]!;
  }
  /** The outline of a place, if it has one. */
  outline(name: string, how: 'rough' | 'fine' = 'fine'): Promise<Outline | undefined> {
    return this.#outlines.get(`${how} ${name}`, async () => {
      const r = await this.find(name);
      return r?.outline && this.#json(this.#packOf(name), r.outline[how]);
    });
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
    const id = moved && Object.hasOwn(moved, name) ? moved[name]! : name;
    const spot = await this.#down(pack, ids, id);
    if (!spot) return undefined;
    const list = await this.#list<readonly (readonly [string, number])[]>(pack, spot);
    const key = list.find(([one]) => one === id)?.[1];
    return key === undefined ? undefined : this.record(pack, key);
  }
}
/** The only file whose name stays the same. */
const BLOCK = 'block.json';
