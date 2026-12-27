import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { Worker } from 'node:worker_threads';
import { compile, type Made, type Places, type Tools } from './compile.ts';
import { readFrames } from './frames.ts';
import { type Folder, placesOf, readFolders } from './recipe.ts';
import { fromRecords, readRecords, readWorks } from './records.ts';
import { readShared } from './words.ts';
import { type Finished, finish, type Where } from './write.ts';

/** Compiles sets, and those that they take their places from before them. */
export class Shop {
  readonly folders: readonly Folder[];
  readonly #where: Where;
  readonly #tools: Tools;
  readonly #made = new Map<string, Promise<Made>>();

  constructor(where: Where) {
    this.#where = where;
    this.folders = readFolders(where.sets);
    this.#tools = {
      ...{ frames: readFrames(where.frames), shared: readShared(join(where.sets, 'words.json')) },
      ...{ places: new Map() as Places, called: {}, cache: join(where.cache, 'files') },
      ...(where.copies && { copies: where.copies }),
    };
  }
  folder(id: string): Folder {
    const f = this.folders.find((o) => o.id === id);
    if (!f) throw new Error(`There is no set "${id}" in ${this.#where.sets}`);
    return f;
  }
  /** The sets that this one takes places from. */
  before({ id, recipe }: Folder): readonly Folder[] {
    return placesOf(recipe).flatMap((p) => this.folders.filter((f) => f.id === p && f.id !== id));
  }
  make(id: string): Promise<Made> {
    let made = this.#made.get(id);
    if (!made) {
      const f = this.folder(id);
      made = (async () => {
        for (const b of this.before(f)) await this.make(b.id);
        return compile(f, this.#tools);
      })();
      this.#made.set(id, made);
    }
    return made;
  }

  /**
   * A name for all that a compiled set follows from: its folder, those of the sets it takes places from, the shared
   * words, the frames, and the compiler itself. As long as none of them changes, there is nothing to compile.
   */
  key(f: Folder): string {
    const h = createHash('sha256').update(tools());
    const add = (file: string): void => void h.update(file).update(readFileSync(file));
    for (const { path } of [f, ...this.before(f)]) {
      for (const name of readdirSync(path).sort()) add(join(path, name));
    }
    const { sets, frames } = this.#where;
    if (existsSync(join(sets, 'words.json'))) add(join(sets, 'words.json'));
    if (existsSync(frames)) for (const name of readdirSync(frames).sort()) add(join(frames, name));
    return h.digest('hex').slice(0, 32);
  }
}

let own: string | undefined;
/** The hash of the programs that compile. */
function tools(): string {
  if (own) return own;
  const h = createHash('sha256');
  const root = join(import.meta.dirname, '../..');
  for (const folder of ['tools/data', 'packages/data/src', 'packages/contract/src']) {
    for (const f of readdirSync(join(root, folder)).sort()) {
      if (f.endsWith('.ts')) h.update(readFileSync(join(root, folder, f)));
    }
  }
  own = h.digest('hex');
  return own;
}

/** Finished sets, kept from one time to the next. */
class Shelf {
  readonly #at: string;
  constructor({ cache }: Where) {
    this.#at = join(cache, 'made');
    mkdirSync(this.#at, { recursive: true });
  }
  get(key: string): Finished | undefined {
    const file = join(this.#at, key);
    return existsSync(file) ? (deserialize(readFileSync(file)) as Finished) : undefined;
  }
  put(key: string, done: Finished): void {
    const file = join(this.#at, key);
    writeFileSync(`${file}.part`, serialize(done));
    renameSync(`${file}.part`, file);
  }
}

/** What a set came to, or what is wrong with it. */
export interface Outcome {
  readonly folder: Folder;
  readonly done?: Finished;
  readonly wrong?: string;
}

/** Compiles every set that has changed, several at once, and gives them back in the order of the alphabet. */
export async function finishAll(where: Where, only?: string): Promise<readonly Outcome[]> {
  const [shop, shelf] = [new Shop(where), new Shelf(where)];
  const folders = (only ? [shop.folder(only)] : [...shop.folders]).sort((a, b) => (a.id < b.id ? -1 : 1));
  const out = new Map<string, Outcome>();
  const todo: { folder: Folder; key: string }[] = [];
  for (const folder of folders) {
    const key = shop.key(folder);
    const done = shelf.get(key);
    if (done) out.set(folder.id, { folder, done });
    else todo.push({ folder, key });
  }
  // the one that took longest to read before goes first, so that nobody waits for it at the end
  const long = ({ folder: { recipe } }: (typeof todo)[number]): number => ('fetch' in recipe.rows ? 1 : 0);
  todo.sort((a, b) => long(b) - long(a));
  const hands = Math.min(todo.length, Math.max(1, availableParallelism() - 1));
  await Promise.all(
    Array.from({ length: hands }, async () => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { workerData: where });
      for (let job = todo.shift(); job; job = todo.shift()) {
        const { folder, key } = job;
        worker.postMessage(folder.id);
        const [answer] = (await once(worker, 'message')) as [Omit<Outcome, 'folder'>];
        if (answer.done) shelf.put(key, answer.done);
        out.set(folder.id, { folder, ...answer });
      }
      await worker.terminate();
    }),
  );
  return folders.map((f) => out.get(f.id)!);
}

/** The things that were written by hand, ready to be written. There are few of them, so they are done anew each time. */
export async function finishRecords(where: Where): Promise<readonly Finished[]> {
  if (!where.assets || !where.works) return [];
  const [frames, shared] = [readFrames(where.frames), readShared(join(where.sets, 'words.json'))];
  const made = fromRecords(readRecords(where.assets), { frames, shared, works: readWorks(where.works) });
  return Promise.all(made.map(finish));
}

/** One set, from its folder to what will be written. */
export const work = async (shop: Shop, id: string): Promise<Omit<Outcome, 'folder'>> => {
  try {
    return { done: await finish(await shop.make(id)) };
  } catch (e) {
    return { wrong: (e as Error).message };
  }
};
