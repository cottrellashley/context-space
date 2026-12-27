import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Globe } from '@hkp/contract';
import type { PackEntry, Sort } from '@hkp/data';
import { type Contents, makeBlock, makeDirectory, makePack, type Pack, type Pieces } from '@hkp/data/make';
import { compile, hashOfMade, type Made, type Places, type Report } from './compile.ts';
import { readFrames } from './frames.ts';
import { type Folder, placesOf, readFolders } from './recipe.ts';
import { hashOf } from './rows.ts';
import { readShared } from './words.ts';

/** Sets with fewer pieces than this share one pack, or a view would have to open a file for each of them. */
const SMALL = 4096;
/** Files that this wrote, which have their hash in their name. Nothing else in the folder is ever taken away. */
const OURS = /\.[0-9a-f]{16}\.(pack|dir)$/;

export interface Where {
  /** The folder with a folder for each set. */
  readonly sets: string;
  readonly frames: string;
  /** Files that were fetched. It can be thrown away. */
  readonly cache: string;
}
export const HERE: Where = { sets: 'content/data', frames: 'content/frames', cache: '.cache/data' };

/** What is known of a set after it was compiled. It is kept in `lock.json`, so that a change in it shows in a review. */
export interface Locked {
  /** The hash of the file with the rows, and of all that they came to. */
  readonly source: string;
  readonly is: string;
  readonly rows: number;
  readonly records: number;
  readonly pieces: number;
  readonly left: Report['left'];
}
export type Lock = Readonly<Record<string, Locked>>;

export const lockOf = (made: Made): Locked => ({
  ...{ source: made.source, is: hashOfMade(made).slice(0, 16) },
  ...{ rows: made.report.rows, records: made.about.records, pieces: made.about.pieces },
  left: made.report.left,
});

export const readLock = ({ sets }: Where): Lock => {
  const file = join(sets, 'lock.json');
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
};
export const writeLock = ({ sets }: Where, lock: Lock): void => {
  const sorted = Object.fromEntries(Object.entries(lock).sort(([a], [b]) => (a < b ? -1 : 1)));
  writeFileSync(join(sets, 'lock.json'), `${JSON.stringify(sorted, null, 2)}\n`);
};

/**
 * Compiles sets one after the other, those that others take their places from first. `only` leaves out all but one set
 * and those that it needs. `each` is told of every set as soon as it is done, and of what went wrong with one.
 */
export async function compileAll(
  where: Where,
  each: (folder: Folder, made: Made | Error) => Promise<void> | void,
  only?: string,
): Promise<{ readonly frames: ReadonlyMap<string, Globe> }> {
  const folders = readFolders(where.sets);
  const needed = new Set<string>();
  const need = (id: string): void => {
    const f = folders.find((o) => o.id === id);
    if (!f || needed.has(id)) return;
    needed.add(id);
    placesOf(f.recipe).forEach(need);
  };
  if (only) {
    need(only);
    if (!needed.size) throw new Error(`There is no set "${only}" in ${where.sets}`);
  }
  const places: Places = new Map();
  const [frames, shared] = [readFrames(where.frames), readShared(join(where.sets, 'words.json'))];
  for (const folder of folders) {
    if (only && !needed.has(folder.id)) continue;
    try {
      await each(
        folder,
        await compile(folder, { frames, shared, places, cache: join(where.cache, 'files') }),
      );
    } catch (e) {
      await each(folder, e as Error);
    }
  }
  return { frames };
}

/** Puts several sets into one, to go into the same pack. */
export function bind(all: readonly Made[]): Contents {
  const [sorts, names, records] = [[] as Sort[], [] as string[], [] as Made['records'][number][]];
  const byFrame = new Map<string, Pieces[]>();
  for (const m of all) {
    const [sort, name, key] = [sorts.length, names.length, records.length];
    for (const p of m.pieces) {
      const list = byFrame.get(p.frame) ?? [];
      byFrame.set(p.frame, list);
      list.push({
        ...p,
        key: p.key.map((k) => k + key),
        sort: p.sort.map((s) => s + sort),
        name: p.name.map((n) => n + name),
      });
    }
    sorts.push(...m.sorts);
    for (const n of m.names) names.push(n);
    for (const r of m.records) records.push(r);
  }
  const moved = Object.assign({}, ...all.map((m) => m.moved));
  return {
    ...{ sets: all.map((m) => m.about), sorts, names, records },
    ...(Object.keys(moved).length && { moved }),
    pieces: [...byFrame.values()].map(joined),
  };
}

type Numbers = Float64Array | Float32Array | Uint32Array | Uint16Array | Uint8Array;
function together<T extends Numbers>(lists: readonly T[]): T {
  const out = new (lists[0]!.constructor as new (n: number) => T)(lists.reduce((n, l) => n + l.length, 0));
  let at = 0;
  for (const l of lists) {
    out.set(l, at);
    at += l.length;
  }
  return out;
}
function joined(all: readonly Pieces[]): Pieces {
  if (all.length === 1) return all[0]!;
  const of = <T extends Numbers>(get: (p: Pieces) => T): T => together(all.map(get));
  const gap = (p: Pieces): Float32Array => new Float32Array(p.from.length).fill(Number.NaN);
  const words = [...new Set(all.flatMap((p) => Object.keys(p.numbers)))];
  return {
    ...{ frame: all[0]!.frame, place: of((p) => p.place), from: of((p) => p.from), to: of((p) => p.to) },
    ...(all.some((p) => p.by) && { by: of((p) => p.by ?? p.place) }),
    ...{ radius: of((p) => p.radius), rank: of((p) => p.rank), over: of((p) => p.over) },
    ...(all.some((p) => p.close) && { close: of((p) => p.close ?? new Float32Array(p.from.length)) }),
    ...{ key: of((p) => p.key), sort: of((p) => p.sort), role: of((p) => p.role), name: of((p) => p.name) },
    ...(all.some((p) => p.value) && { value: of((p) => p.value ?? gap(p)) }),
    numbers: Object.fromEntries(words.map((w) => [w, of((p) => p.numbers[w] ?? gap(p))])),
  };
}

export interface Written {
  readonly lock: Lock;
  readonly bytes: number;
  readonly files: number;
  readonly tiles: number;
}

/** Writes the whole block into a folder. Files that are there already have the right name and are left alone. */
export class Writer {
  readonly #out: string;
  readonly #packs: { entry: PackEntry; pack: Pack }[] = [];
  readonly #small: Made[] = [];
  readonly #lock: Record<string, Locked> = {};
  constructor(out: string) {
    this.#out = out;
    mkdirSync(out, { recursive: true });
  }
  async add(made: Made): Promise<void> {
    this.#lock[made.id] = lockOf(made);
    if (made.about.pieces < SMALL) this.#small.push(made);
    else await this.pack(bind([made]));
  }
  async pack(contents: Contents): Promise<void> {
    const pack = await makePack(contents);
    const [name] = contents.sets.length === 1 ? [contents.sets[0]!.id] : ['small'];
    const file = this.#file(name!, pack.bytes, 'pack');
    const { head, records, pieces, bytes } = pack;
    const sets = contents.sets.map((s) => s.id);
    this.#packs.push({
      entry: { file, bytes: bytes.length, head, sets, records, pieces },
      pack: { ...pack, bytes: new Uint8Array() },
    });
  }
  #file(name: string, bytes: Uint8Array, end: string): string {
    const file = `${name}.${hashOf(bytes).slice(0, 16)}.${end}`;
    if (!existsSync(join(this.#out, file))) writeFileSync(join(this.#out, file), bytes);
    return file;
  }
  async finish(): Promise<Written> {
    if (this.#small.length) await this.pack(bind(this.#small));
    this.#packs.sort((a, b) => (a.entry.file < b.entry.file ? -1 : 1));
    const { bytes, frames } = await makeDirectory(this.#packs.map((p) => p.pack.tiles));
    const directory = this.#file('directory', bytes, 'dir');
    const entries = this.#packs.map((p) => p.entry);
    writeFileSync(join(this.#out, 'block.json'), JSON.stringify(makeBlock(directory, frames, entries)));
    const keep = new Set(['block.json', directory, ...entries.map((e) => e.file)]);
    for (const f of readdirSync(this.#out)) if (OURS.test(f) && !keep.has(f)) rmSync(join(this.#out, f));
    return {
      ...{
        lock: this.#lock,
        files: keep.size,
        tiles: this.#packs.reduce((n, p) => n + p.pack.tiles.length, 0),
      },
      bytes: entries.reduce((n, e) => n + e.bytes, bytes.length),
    };
  }
}
