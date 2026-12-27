import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Sort } from '@hkp/data';
import { type Contents, makeBlock, makeDirectory, makePack, type Pack, type Pieces } from '@hkp/data/make';
import { hashOfMade, type Made, type Report } from './compile.ts';

/** Sets with fewer pieces than this share one pack, or a view would have to open a file for each of them. */
const SMALL = 4096;
/** Files that this wrote, which have their hash in their name. Nothing else in the folder is ever taken away. */
const OURS = /\.[0-9a-f]{16}(\.\d+)?\.(pack|dir)$/;

export interface Where {
  /** Things that were written by hand, and the works that they name. */
  readonly assets?: string;
  readonly works?: string;
  /** The folder with a folder for each set. */
  readonly sets: string;
  readonly frames: string;
  /** Files that were fetched. It can be thrown away. */
  readonly cache: string;
  /** Our own copies of the files that are fetched. `npm run data -- copies` says what they are. */
  readonly copies?: string;
}
export const HERE: Where = {
  assets: 'content/assets',
  works: 'content/sources.json',
  sets: 'content/data',
  frames: 'content/frames',
  cache: '.cache/data',
  copies: 'https://github.com/cottrellashley/context-space/releases/download/sources',
};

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

/** Puts several sets side by side, to go into the same pack. */
export function bind(all: readonly Made[]): Contents {
  const [sorts, names, areas] = [[] as Sort[], [] as string[], [] as string[]];
  const records: Made['records'][number][] = [];
  const pieces: Pieces[] = [];
  for (const m of all) {
    const [sort, name, area, key] = [sorts.length, names.length, areas.length, records.length];
    for (const p of m.pieces) {
      pieces.push({
        ...{ ...p, sort: p.sort + sort, key: p.key.map((k) => k + key), name: p.name.map((n) => n + name) },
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
    ...{ sets: all.map((m) => m.about), sorts, names, areas, pieces, records },
    outlines: new Map(all.flatMap((m) => [...m.outlines])),
    ...(Object.keys(moved).length && { moved }),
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
  const keep = new Set<string>();
  /** Writes the files of a pack, and gives back what their names begin with. */
  const put = (name: string, files: readonly Uint8Array[], end: string): string => {
    const hash = createHash('sha256');
    for (const f of files) hash.update(f);
    const first = `${name}.${hash.digest('hex').slice(0, 16)}`;
    files.forEach((bytes, i) => {
      const file = `${first}.${i}.${end}`;
      keep.add(file);
      if (!existsSync(join(out, file))) writeFileSync(join(out, file), bytes);
    });
    return first;
  };
  const sizeOf = (files: readonly Uint8Array[]): number => files.reduce((n, f) => n + f.length, 0);
  const packs = all.flatMap((f) => (f.pack ? [{ ...f.pack, sets: [f.id] }] : []));
  const small = all.flatMap((f) => (f.made ? [f.made] : []));
  if (small.length) packs.push({ ...(await makePack(bind(small))), sets: small.map((m) => m.id) });
  const entries = packs
    .map(({ files, sets, tiles, ...rest }) => {
      const file = put(sets.length === 1 ? sets[0]! : 'small', files, 'pack');
      return { entry: { file, files: files.length, bytes: sizeOf(files), sets, ...rest }, tiles };
    })
    .sort((a, b) => (a.entry.file < b.entry.file ? -1 : 1));
  const { files, frames } = await makeDirectory(entries.map((e) => e.tiles));
  const directory = put('directory', files, 'dir');
  const block = makeBlock(
    directory,
    frames,
    entries.map((e) => e.entry),
  );
  writeFileSync(join(out, 'block.json'), JSON.stringify(block));
  for (const f of readdirSync(out)) if (OURS.test(f) && !keep.has(f)) rmSync(join(out, f));
  return {
    files: keep.size + 1,
    tiles: entries.reduce((n, e) => n + e.tiles.length, 0),
    bytes: entries.reduce((n, e) => n + e.entry.bytes, sizeOf(files)),
  };
}
