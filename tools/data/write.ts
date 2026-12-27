import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Sort } from '@hkp/data';
import { type Contents, makeBlock, makeDirectory, makePack, type Pack, type Pieces } from '@hkp/data/make';
import { hashOfMade, type Made, type Report } from './compile.ts';
import { hashOf } from './rows.ts';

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

/** A set that is ready to be written. A small one waits to share a pack with others. */
export interface Finished {
  readonly id: string;
  readonly locked: Locked;
  readonly proofs: Report['proofs'];
  readonly made?: Made;
  readonly pack?: Pack;
}

export async function finish(made: Made): Promise<Finished> {
  const { id, about, report } = made;
  const all = { id, locked: lockOf(made), proofs: report.proofs };
  return about.pieces < SMALL ? { ...all, made } : { ...all, pack: await makePack(bind([made])) };
}

const lockOf = (made: Made): Locked => ({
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

/** Puts several sets into one, to go into the same pack. */
export function bind(all: readonly Made[]): Contents {
  const [sorts, names, areas] = [[] as Sort[], [] as string[], [] as string[]];
  const records: Made['records'][number][] = [];
  const byFrame = new Map<string, Pieces[]>();
  for (const m of all) {
    const [sort, name, area, key] = [sorts.length, names.length, areas.length, records.length];
    for (const p of m.pieces) {
      const list = byFrame.get(p.frame) ?? [];
      byFrame.set(p.frame, list);
      list.push({
        ...p,
        key: p.key.map((k) => k + key),
        sort: p.sort.map((s) => s + sort),
        name: p.name.map((n) => n + name),
        ...(p.area && { area: p.area.map((a) => (a ? a + area : 0)) }),
      });
    }
    sorts.push(...m.sorts);
    for (const n of m.names) names.push(n);
    for (const a of m.areas) areas.push(a);
    for (const r of m.records) records.push(r);
  }
  const moved = Object.assign({}, ...all.map((m) => m.moved));
  return {
    ...{ sets: all.map((m) => m.about), sorts, names, areas, records },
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
    ...(all.some((p) => p.area) && { area: of((p) => p.area ?? new Uint32Array(p.from.length)) }),
    ...(all.some((p) => p.value) && { value: of((p) => p.value ?? gap(p)) }),
    numbers: Object.fromEntries(words.map((w) => [w, of((p) => p.numbers[w] ?? gap(p))])),
  };
}

export interface Written {
  readonly bytes: number;
  readonly files: number;
  readonly tiles: number;
}

/** Writes the whole block into a folder. Files that are there already have the right name and are left alone. */
export async function writeBlock(out: string, all: readonly Finished[]): Promise<Written> {
  mkdirSync(out, { recursive: true });
  const put = (name: string, bytes: Uint8Array, end: string): string => {
    const file = `${name}.${hashOf(bytes).slice(0, 16)}.${end}`;
    if (!existsSync(join(out, file))) writeFileSync(join(out, file), bytes);
    return file;
  };
  const packs = all.flatMap((f) => (f.pack ? [{ ...f.pack, sets: [f.id] }] : []));
  const small = all.flatMap((f) => (f.made ? [f.made] : []));
  if (small.length) packs.push({ ...(await makePack(bind(small))), sets: small.map((m) => m.id) });
  const entries = packs
    .map(({ bytes, sets, tiles, ...rest }) => {
      const file = put(sets.length === 1 ? sets[0]! : 'small', bytes, 'pack');
      const { head, records, pieces } = rest;
      return { entry: { file, bytes: bytes.length, head, sets, records, pieces }, tiles };
    })
    .sort((a, b) => (a.entry.file < b.entry.file ? -1 : 1));
  const { bytes, frames } = await makeDirectory(entries.map((e) => e.tiles));
  const directory = put('directory', bytes, 'dir');
  const block = makeBlock(
    directory,
    frames,
    entries.map((e) => e.entry),
  );
  writeFileSync(join(out, 'block.json'), JSON.stringify(block));
  const keep = new Set([directory, ...entries.map((e) => e.entry.file)]);
  for (const f of readdirSync(out)) if (OURS.test(f) && !keep.has(f)) rmSync(join(out, f));
  return {
    files: keep.size + 1,
    tiles: entries.reduce((n, e) => n + e.tiles.length, 0),
    bytes: entries.reduce((n, e) => n + e.entry.bytes, bytes.length),
  };
}
