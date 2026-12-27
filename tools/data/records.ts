import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  boundsOf,
  type Globe,
  moment,
  type Point,
  pointIn,
  type Record as Thing,
  yearOf,
} from '@hkp/contract';
import { type Kept, ROLES, type SetAbout, type Sort, type Source } from '@hkp/data';
import type { Pieces } from '@hkp/data/make';
import type { Made } from './compile.ts';
import { hashOf } from './rows.ts';
import { missing, type Shared } from './words.ts';

/** A work that a record can name as its source. What is only cited needs no licence. */
export type Work = Omit<Source, 'url' | 'licence'> & Partial<Pick<Source, 'url' | 'licence'>>;
export type Works = Readonly<Record<string, Work>>;

export const readWorks = (file: string): Works =>
  existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Works) : {};

/** Every record that somebody wrote by hand: a file with the regions of one thing, in any folder. */
export function readRecords(root: string): readonly Thing[] {
  if (!existsSync(root)) return [];
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.json'));
  return files.sort().flatMap((f) => {
    const data = JSON.parse(readFileSync(join(root, f), 'utf8')) as Partial<Thing>;
    return data.regions && data.id ? [data as Thing] : [];
  });
}

/**
 * Puts things that were written by hand beside the sets, so that a palace is found next to the harvest of its year. The
 * part of an id before the slash is the set that they belong to.
 */
export function fromRecords(
  things: readonly Thing[],
  { frames, shared, works }: { frames: ReadonlyMap<string, Globe>; shared: Shared; works: Works },
): readonly Made[] {
  const bySet = Map.groupBy(things, (t) => t.id.slice(0, t.id.indexOf('/')));
  return [...bySet]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([set, own]) => {
      const sorted = [...own].sort((a, b) => (a.id < b.id ? -1 : 1));
      const [sorts, records, rows] = [[] as Sort[], [] as Kept[], [] as Row[]];
      sorted.forEach((t, key) => {
        try {
          if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(t.id)) throw new Error('its id is not of the form set/name');
          if (sorted[key + 1]?.id === t.id) throw new Error('there are two of them');
          if (!Object.hasOwn(shared.kinds, t.kind))
            throw new Error(missing('kinds', t.kind, Object.keys(shared.kinds)));
          if (!sorts.some((s) => s.kind === t.kind)) sorts.push({ set, kind: t.kind });
          const sort = sorts.findIndex((s) => s.kind === t.kind);
          for (const { role, region } of t.regions) {
            const frame = frames.get(region.in);
            if (!frame) throw new Error(`there is no frame "${region.in}"`);
            const b = boundsOf(region, frame);
            const all = {
              frame: region.in,
              sort,
              key,
              role: ROLES.indexOf(role),
              closest: b.closest,
              widest: b.widest,
            };
            const [from, to, over] = [yearOf(b.from), yearOf(b.to), Math.min(3e38, b.over)];
            const own = { ...all, over, name: key };
            if ('along' in region.place) {
              // each part of a path is a piece of its own, or the whole of it would count as being everywhere on it
              const keys = region.place.along.map(
                ([m, p]) => [yearOf(moment(m)), pointIn(frame, p as Point)] as const,
              );
              const radius = b.radius - far(b.middle, keys);
              const ends = [[from, keys[0]![1]] as const, ...keys, [to, keys.at(-1)![1]] as const];
              for (let i = 0; i + 1 < ends.length; i++) {
                const [[t0, at], [t1, by]] = [ends[i]!, ends[i + 1]!];
                if (t1 > t0)
                  rows.push({
                    ...own,
                    at,
                    by,
                    radius: Math.max(0, radius),
                    from: Math.max(from, t0),
                    to: Math.min(to, t1),
                  });
              }
            } else rows.push({ ...own, at: b.middle, radius: b.radius, from, to });
          }
          records.push({
            ...{ id: t.id, kind: t.kind, name: t.name, sure: t.sure },
            ...(t.about && { say: t.about }),
            ...(t.tags && { tags: t.tags }),
            sources: t.sources.map((s) => {
              const [name, at] = typeof s === 'string' ? [s] : [s.source, s.where];
              const work = Object.hasOwn(works, name) ? works[name] : undefined;
              if (!work) throw new Error(`its source "${name}" is not in content/sources.json`);
              return { ...work, ...(at && { at }) };
            }),
            where: [],
          });
        } catch (e) {
          throw new Error(`${t.id}: ${(e as Error).message}`);
        }
      });
      const pieces = [...Map.groupBy(rows, (r) => `${r.frame} ${r.sort}`).values()].map(toPieces);
      const count = pieces.reduce((n, p) => n + p.from.length, 0);
      const about: SetAbout = {
        ...{ id: set, name: set, about: '', subjects: [], records: records.length, pieces: count },
      };
      return {
        ...{
          id: set,
          about,
          sorts,
          names: sorted.map((t) => t.name),
          areas: [],
          outlines: new Map(),
          pieces,
          records,
        },
        source: hashOf(new TextEncoder().encode(JSON.stringify(sorted))),
        report: { rows: sorted.length, left: {}, proofs: [] },
      };
    });
}
type Vec = readonly [number, number, number];
const far = (m: Vec, keys: readonly (readonly [number, Vec])[]): number =>
  Math.max(...keys.map(([, p]) => Math.hypot(p[0] - m[0], p[1] - m[1], p[2] - m[2])));

interface Row {
  readonly frame: string;
  readonly sort: number;
  readonly key: number;
  readonly role: number;
  readonly name: number;
  readonly at: Vec;
  readonly by?: Vec;
  readonly radius: number;
  readonly from: number;
  readonly to: number;
  readonly closest: number;
  readonly widest: number;
  readonly over: number;
}
function toPieces(rows: readonly Row[]): Pieces {
  return {
    ...{ frame: rows[0]!.frame, sort: rows[0]!.sort, numbers: {} },
    place: Float64Array.from(rows.flatMap((r) => r.at)),
    ...(rows.some((r) => r.by) && { by: Float64Array.from(rows.flatMap((r) => r.by ?? r.at)) }),
    ...{ from: Float64Array.from(rows, (r) => r.from), to: Float64Array.from(rows, (r) => r.to) },
    ...{ radius: Float32Array.from(rows, (r) => r.radius), rank: Float32Array.from(rows, (r) => r.widest) },
    ...{ close: Float32Array.from(rows, (r) => r.closest), over: Float32Array.from(rows, (r) => r.over) },
    ...{ key: Uint32Array.from(rows, (r) => r.key), role: Uint8Array.from(rows, (r) => r.role) },
    name: Uint32Array.from(rows, (r) => r.name),
  };
}
