import { createHash } from 'node:crypto';
import { readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { type Cell, cellName, childrenOf, metres } from '@hkp/contract';
import {
  type FieldAbout,
  type FieldLine,
  type Layer,
  levelFor,
  type Source,
  type Written,
  written,
} from '@hkp/data';
import { makeFieldDirectory } from '@hkp/data/make';
import { readFrames } from '../data/frames.ts';
import { Builder, type Done, JOBS, type Job } from './builder.ts';
import { Before, put, readFields } from './disk.ts';
import { fileOf } from './fetch.ts';
import { Sheets } from './net.ts';
import { type FieldFolder, type FieldRecipe, MADE, spanOf } from './recipe.ts';
import type { Rules } from './tiles.ts';

/** It is part of what a tile follows from. When tiles come out differently, it has to go up, and all are made anew. */
const WAY = 1;

/**
 * The finest level can be this much coarser than the source. One more level would take four times the room, and would say
 * hardly anything that is new.
 */
const NEAR = 1.2;

export interface Places {
  readonly frames: string;
  readonly out: string;
  readonly cache: string;
  /** So many at the same time. 1 does all the work here. */
  readonly workers?: number;
  readonly say?: (text: string) => void;
}

export const rulesOf = (r: FieldRecipe, radius: number): Rules => ({
  ...{ radius, bands: r.bands?.length ?? 1, height: r.of === 'height' && !r.step, light: r.mean === 'light' },
  ...{ off: r.off, step: r.step ?? 0, blend: r.blend ? metres(r.blend) : 0 },
  // only where it is so, because what a tile is made from decides whether it has to be made again
  ...(r.mean === 'nearest' && { nearest: true }),
});

/** So many steps fit into the 16 bits of a graphics chip. Heights may take larger ones there, but names may not. */
const CHIP = 65_532;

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
    for (const k of ['of', 'unit', 'bands', 'step', 'mean', 'in'] as const) {
      if (`${recipe[k]}` !== `${base.recipe[k]}`) throw new Error(`${id} has another "${k}" than ${base.id}`);
    }
    const folder = recipe.net.made ? join(cache, MADE) : path;
    const { file, sha256 } = await fileOf(recipe.net, folder, join(cache, 'files'));
    const { file: _, fetch: __, sha256: ___, made: ____, ...net } = recipe.net;
    const of = createHash('sha256')
      // what lies over another goes over into it at its edge, so it follows from that one as well
      .update(JSON.stringify([WAY, sha256, net, rules, layers.map((l) => [l.of, l.finest])]))
      .digest('hex')
      .slice(0, 16);
    const old = same ? had?.layers[n] : undefined;
    const kept = old?.id === id && old.of === of ? old : undefined;
    // whatever lay over something that is made anew has to be made anew as well
    if (!kept) lines = lines.filter((l) => l.layer < n);
    const sheets = new Sheets(recipe.net, file, join(cache, sha256.slice(0, 16)), rules);
    const finest = levelFor(Math.max(recipe.grain ? metres(recipe.grain) : 0, sheets.grain * NEAR), radius);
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
    if (rules.nearest && own.some((l) => (l.most - l.least) / rules.step > CHIP))
      throw new Error(
        `${id}: its numbers are too far apart for a graphics chip. Count them from 0, one by one.`,
      );
    layers.push({ ...about, finest, tiles: own.length, bytes: own.reduce((s, l) => s + l.part[2], 0) });
    outcomes.push({ id, layer: layers.at(-1)!, fresh });
  }
  const { recipe: r } = base;
  const [from, to] = spanOf(r).map(written) as [Written, Written];
  const kept = had && same && JSON.stringify(had.layers) === JSON.stringify(layers);
  const root = kept
    ? had.root
    : await makeFieldDirectory(
        lines.filter((l) => l.layer < layers.length),
        (bytes) => put(out, `${base.id}/directory`, bytes, 'dir'),
      );
  const about: FieldAbout = {
    ...{ name: r.name, about: r.about, subjects: r.subjects, in: r.in, radius, of: r.of },
    ...(r.unit && { unit: r.unit }),
    ...{ bands: r.bands ?? [r.of], from, to, layers, root },
    ...(r.mean && { mean: r.mean }),
    ...(r.changes && { changes: r.changes }),
  };
  if (JSON.stringify(had) !== JSON.stringify(about)) {
    const all = readFields(out);
    // it takes the place of the old one in one go, so that nobody reads half of it
    const next = join(out, `fields.json.${process.pid}.part`);
    writeFileSync(next, JSON.stringify({ ...all, fields: { ...all.fields, [base.id]: about } }));
    renameSync(next, join(out, 'fields.json'));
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
    const crew = Array.from(
      { length: Math.min(workers, cells.length) },
      () => new Worker(new URL('./worker.ts', import.meta.url), { workerData: job }),
    );
    const work = (worker: Worker): Promise<void> =>
      new Promise((ok, fail) => {
        const next = (): void => {
          const cell = left.shift();
          if (cell) worker.postMessage(cell);
          else ok();
        };
        worker.on('error', fail);
        worker.on('message', ({ cell, done }: { cell: Cell; done: Done | undefined }) => {
          ready.set(cellName(cell), done!);
          if (ready.size % 24 === 0) say(`  ${ready.size} of ${cells.length} parts of the globe are done`);
          next();
        });
        next();
      });
    try {
      await Promise.all(crew.map(work));
    } finally {
      // if one of them fails, the others have nothing more to do either
      await Promise.all(crew.map((w) => w.terminate()));
    }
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
