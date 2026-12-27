import { createHash } from 'node:crypto';
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { Worker } from 'node:worker_threads';
import { type Cell, cellName, childrenOf, metres, stretchOf, yearOf } from '@hkp/contract';
import { type FieldAbout, type FieldLine, type Layer, levelFor, type Source } from '@hkp/data';
import { makeFieldDirectory } from '@hkp/data/make';
import { readFrames } from '../data/frames.ts';
import { Builder, type Done, JOBS, type Job } from './builder.ts';
import { Before, put, readFields } from './disk.ts';
import { Sheets } from './net.ts';
import type { FieldFolder, FieldRecipe, Net } from './recipe.ts';
import type { Rules } from './tiles.ts';

/** It is part of what a tile follows from. When tiles come out differently, it has to go up, and all are made anew. */
const WAY = 1;

export interface Places {
  readonly frames: string;
  readonly out: string;
  readonly cache: string;
  /** So many at the same time. 1 does all the work here. */
  readonly workers?: number;
  readonly say?: (text: string) => void;
}

/** The file with the numbers. One that is not here is fetched, and never held in memory as a whole. */
async function fileOf(net: Net, path: string, cache: string): Promise<{ file: string; sha256: string }> {
  const hashOf = async (file: string): Promise<string> => {
    const h = createHash('sha256');
    for await (const part of createReadStream(file)) h.update(part);
    return h.digest('hex');
  };
  if (net.file) {
    const file = join(path, net.file);
    const sha256 = await hashOf(file);
    if (net.sha256 && net.sha256 !== sha256)
      throw new Error(`${net.file} is not the file that the recipe means`);
    return { file, sha256 };
  }
  const file = join(cache, net.sha256!);
  if (!existsSync(file)) {
    mkdirSync(cache, { recursive: true });
    const got = await fetch(net.fetch!);
    if (!got.ok || !got.body) throw new Error(`${net.fetch}: the server says ${got.status}`);
    const h = createHash('sha256');
    const count = new Transform({
      transform(part, _, next) {
        h.update(part);
        next(null, part);
      },
    });
    await pipeline(Readable.fromWeb(got.body as never), count, createWriteStream(`${file}.part`));
    if (h.digest('hex') !== net.sha256) throw new Error(`${net.fetch} is not the file that the recipe means`);
    renameSync(`${file}.part`, file);
  }
  return { file, sha256: net.sha256! };
}

export const rulesOf = (r: FieldRecipe, radius: number): Rules => ({
  ...{ radius, bands: r.bands?.length ?? 1, height: r.of === 'height' && !r.step, light: r.mean === 'light' },
  ...{ off: r.off, step: r.step ?? 0, blend: r.blend ? metres(r.blend) : 0 },
});

/** What was done for one layer. */
export interface Outcome {
  readonly id: string;
  readonly layer: Layer;
  /** How many tiles are new. The others were there and are as they were. */
  readonly fresh: number;
}

/**
 * Builds a field: a map of a whole globe, and those that make it finer in some part. What was built before with the same
 * rules is kept as it is. So the work can begin coarse, and go on where it is worth it.
 */
export async function buildField(
  base: FieldFolder,
  over: readonly FieldFolder[],
  places: Places,
): Promise<readonly Outcome[]> {
  const { out, cache, say = () => undefined } = places;
  const globe = readFrames(places.frames).get(base.recipe.in);
  if (!globe?.radii) throw new Error(`"${base.recipe.in}" is not a globe`);
  const radius = globe.radii[0];
  const had = readFields(out).fields[base.id];
  let lines = had ? Before.lines(out, base.id) : [];
  const layers: Layer[] = [];
  const outcomes: Outcome[] = [];
  let same = true;
  for (const { id, path, recipe } of [base, ...over]) {
    const n = layers.length;
    const rules = rulesOf(recipe, radius);
    if (n && rules.bands !== (base.recipe.bands?.length ?? 1))
      throw new Error(`${id} has other bands than ${base.id}`);
    const { file, sha256 } = await fileOf(recipe.net, path, join(cache, 'files'));
    const { file: _, fetch: __, sha256: ___, ...net } = recipe.net;
    const of = createHash('sha256')
      .update(JSON.stringify([WAY, sha256, net, rules]))
      .digest('hex')
      .slice(0, 16);
    const old = same ? had?.layers[n] : undefined;
    const kept = old?.id === id && old.of === of ? old : undefined;
    // whatever lay over something that is made anew has to be made anew as well
    if (!kept) lines = lines.filter((l) => l.layer < n);
    const sheets = new Sheets(recipe.net, file, join(cache, sha256.slice(0, 16)), radius, rules.light);
    const finest = levelFor(Math.max(recipe.grain ? metres(recipe.grain) : 0, sheets.grain), radius);
    const about = {
      id,
      name: recipe.name,
      source: recipe.source as Source,
      off: recipe.off,
      of,
      ...(recipe.mind && { mind: recipe.mind }),
    };
    if (kept && kept.finest >= finest) {
      layers.push({ ...kept, ...about });
      outcomes.push({ id, layer: layers.at(-1)!, fresh: 0 });
      continue;
    }
    if (kept) lines = lines.filter((l) => l.layer <= n);
    same = false;
    say(
      `${id}: down to level ${finest}, with numbers ${Math.round((1.6 * radius) / 2 ** finest / 256)} m apart`,
    );
    const job: Job = {
      out,
      id,
      layer: n,
      finest,
      rules,
      net: recipe.net,
      file,
      cache: join(cache, sha256.slice(0, 16)),
      lines,
    };
    const done = await runAll(job, places.workers ?? availableParallelism(), sheets, say);
    const fresh = done.length - lines.length;
    lines = done;
    const own = lines.filter((l) => l.layer === n);
    layers.push({ ...about, finest, tiles: own.length, bytes: own.reduce((s, l) => s + l.part[2], 0) });
    outcomes.push({ id, layer: layers.at(-1)!, fresh });
  }
  if (
    !had ||
    !same ||
    had.layers.length !== layers.length ||
    JSON.stringify(had.layers) !== JSON.stringify(layers)
  ) {
    const { recipe: r } = base;
    const span = typeof r.when === 'string' ? [r.when, r.when] : [r.when.from, r.when.to];
    const year = (text: string, end: 0 | 1): number | null =>
      text === '*' ? null : yearOf(stretchOf(text)[end]);
    const root = await makeFieldDirectory(
      lines.filter((l) => l.layer < layers.length),
      (bytes) => put(out, `${base.id}/directory`, bytes, 'dir'),
    );
    const about: FieldAbout = {
      ...{ name: r.name, about: r.about, subjects: r.subjects, in: r.in, radius, of: r.of },
      ...(r.unit && { unit: r.unit }),
      ...{ bands: r.bands ?? [r.of], from: year(span[0]!, 0), to: year(span[1]!, 1), layers, root },
    };
    const all = readFields(out);
    writeFileSync(
      join(out, 'fields.json'),
      JSON.stringify({ ...all, fields: { ...all.fields, [base.id]: about } }),
    );
  }
  return outcomes;
}

/** The globe is cut into parts that know nothing of each other, and each is given to whoever is free. */
async function runAll(
  job: Job,
  workers: number,
  sheets: Sheets,
  say: (text: string) => void,
): Promise<FieldLine[]> {
  const cells = [0, 1, 2, 3, 4, 5].flatMap((face) => {
    let all: Cell[] = [{ face, level: 0, x: 0, y: 0 }];
    for (let l = 0; l < JOBS; l++) all = all.flatMap(childrenOf);
    return all;
  });
  const ready = new Map<string, Done>();
  const builder = new Builder(job, sheets);
  if (workers > 1 && job.finest >= JOBS) {
    const left = [...cells];
    const crew = Array.from({ length: Math.min(workers, cells.length) }, () => {
      const worker = new Worker(new URL('./worker.ts', import.meta.url), { workerData: job });
      return new Promise<void>((ok, fail) => {
        const next = (): void => {
          const cell = left.shift();
          if (cell) worker.postMessage(cell);
          else void worker.terminate().then(() => ok());
        };
        worker.on('error', fail);
        worker.on('message', ({ cell, done }: { cell: Cell; done: Done | undefined }) => {
          ready.set(cellName(cell), done!);
          if (ready.size % 24 === 0) say(`  ${ready.size} of ${cells.length} parts of the globe are done`);
          next();
        });
        next();
      });
    });
    await Promise.all(crew);
  }
  return builder.all(ready);
}

/** Takes away what no field names any more. Only files that this wrote are ever looked at. */
export function sweep(out: string): number {
  const { fields } = readFields(out);
  const keep = new Set<string>();
  for (const id of Object.keys(fields)) for (const f of Before.files(out, id)) keep.add(f);
  let gone = 0;
  for (const f of readdirSync(out, { recursive: true, encoding: 'utf8' })) {
    if (!/\.[0-9a-f]{16}\.(tiles|dir)$/.test(f) || keep.has(f.replaceAll('\\', '/'))) continue;
    rmSync(join(out, f));
    gone++;
  }
  return gone;
}
