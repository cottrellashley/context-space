import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  alongPath,
  boundsOf,
  type Globe,
  type Moment,
  metres,
  moment,
  order,
  secondsBetween,
  secondsLater,
  type Record as Thing,
  type Vec3,
} from '@hkp/contract';
import { type Kept, momentsOf, ROLES, type SetAbout, type Sort, type Source } from '@hkp/data';
import type { Pieces } from '@hkp/data/make';
import { apart, earliest, latest, type Made, PART } from './compile.ts';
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
            const own = { ...all, over: Math.min(3e38, b.over), name: key };
            const { from, to } = b;
            const sure = b.surely ?? [from, to];
            if ('along' in region.place) {
              // each part of a path is a piece of its own, or the whole of it would count as being everywhere on it
              const { place } = region;
              const at = (m: Moment): Vec3 => alongPath(place, frame, m).at;
              const dates = place.along.map(([m]) => latest(from, earliest(to, moment(m))));
              const ends = [from, ...dates, to];
              for (let i = 0; i + 1 < ends.length; i++) {
                const [a, b] = [ends[i]!, ends[i + 1]!];
                if (order(a, b) >= 0) continue;
                // on a globe a way bends over the ground, and a piece is straight, so it is cut into short ones
                const parts = (frame.radii && Math.ceil(apart(at(a), at(b)) / PART)) || 1;
                const cut = (k: number): Moment =>
                  k === parts ? b : k ? secondsLater(a, (secondsBetween(a, b) * k) / parts) : a;
                for (let k = 0; k < parts; k++) {
                  const [t0, t1] = [cut(k), cut(k + 1)];
                  rows.push({
                    ...{
                      ...own,
                      at: at(t0),
                      by: at(t1),
                      radius: metres(place.radius ?? 0),
                      from: t0,
                      to: t1,
                    },
                    surely: [latest(t0, sure[0]), earliest(t1, sure[1])],
                  });
                }
              }
            } else rows.push({ ...own, at: b.middle, radius: b.radius, from, to, surely: sure });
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
      const count = pieces.reduce((n, p) => n + p.key.length, 0);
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
interface Row {
  readonly frame: string;
  readonly sort: number;
  readonly key: number;
  readonly role: number;
  readonly name: number;
  readonly at: Vec3;
  readonly by?: Vec3;
  readonly radius: number;
  readonly from: Moment;
  readonly to: Moment;
  readonly surely: readonly [from: Moment, to: Moment];
  readonly closest: number;
  readonly widest: number;
  readonly over: number;
}
function toPieces(rows: readonly Row[]): Pieces {
  const rough = rows.some((r) => order(r.from, r.surely[0]) < 0 || order(r.surely[1], r.to) < 0);
  return {
    ...{ frame: rows[0]!.frame, sort: rows[0]!.sort, numbers: {} },
    place: Float64Array.from(rows.flatMap((r) => r.at)),
    ...(rows.some((r) => r.by) && { by: Float64Array.from(rows.flatMap((r) => r.by ?? r.at)) }),
    ...{ from: momentsOf(rows.map((r) => r.from)), to: momentsOf(rows.map((r) => r.to)) },
    ...(rough && { surely: momentsOf(rows.flatMap((r) => r.surely)) }),
    ...{ radius: Float32Array.from(rows, (r) => r.radius), rank: Float32Array.from(rows, (r) => r.widest) },
    ...{ close: Float32Array.from(rows, (r) => r.closest), over: Float32Array.from(rows, (r) => r.over) },
    ...{ key: Uint32Array.from(rows, (r) => r.key), role: Uint8Array.from(rows, (r) => r.role) },
    name: Uint32Array.from(rows, (r) => r.name),
  };
}
