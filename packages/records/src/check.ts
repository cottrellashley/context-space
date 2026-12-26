import { apart } from './ground.ts';
import type { Entry, Lens, Look, Source } from './types.ts';
import { readWhen } from './when.ts';
import { Records } from './world.ts';

/** Something about an asset that a person or an agent has to look at. A `no` keeps it out, and an `ask` does not. */
export interface Finding {
  readonly id: string;
  readonly is: 'no' | 'ask';
  readonly say: string;
}
export interface Batch {
  readonly entries: readonly Entry[];
  readonly sources?: Readonly<Record<string, Source>>;
}
export interface Shelf {
  readonly entries: readonly Entry[];
  readonly sources: Readonly<Record<string, Source>>;
  readonly lenses: readonly Lens[];
  readonly looks: Readonly<Record<string, Look>>;
}

const FIELDS = new Set(
  `id type kind chosen history name say when where repeats links size matters map arrive pace same note source page
  within`.split(/\s+/),
);
const TIES = new Set(['there', 'about', 'held by', 'out of', 'rests on']);
const plain = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/^(the|a|an) /, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * Everything that can be checked about new assets without a person. It is the same for whoever wrote them, and it is all
 * that somebody who adds one has to pass.
 */
export function check(batch: Batch, shelf: Shelf): Finding[] {
  const out: Finding[] = [];
  const sources = { ...shelf.sources, ...batch.sources };
  const known = new Map([...shelf.entries, ...batch.entries].map((e) => [e.id, e]));
  const sound: Entry[] = [];
  for (const e of batch.entries) {
    const before = out.length;
    const no = (say: string): void => void out.push({ id: e.id ?? '?', is: 'no', say });
    const ask = (say: string): void => void out.push({ id: e.id, is: 'ask', say });
    form(e, no);
    if (out.length > before) continue;
    if (!shelf.looks[e.type])
      ask(`"${e.type}" is a new type. It is marked as an event is until types.json has it.`);
    ties(e, known, sources, no);
    words(e, no, ask);
    if (out.slice(before).every((f) => f.is === 'ask')) sound.push(e);
  }
  for (const [id, s] of Object.entries(batch.sources ?? {})) {
    if (!s.read) out.push({ id, is: 'ask', say: 'This source does not say on which day it was read.' });
  }
  out.push(...twins(sound, shelf.entries));
  // what cannot be true shows when all of them are in the world together
  const ids = new Set(sound.map((e) => e.id));
  const near = new Set(sound.flatMap((e) => (e.links ?? []).map((l) => l.to)));
  const world = new Records(
    [...shelf.entries.filter((e) => !ids.has(e.id)), ...sound],
    sources,
    shelf.lenses,
  );
  for (const t of world.troubles) {
    if (ids.has(t.id) || near.has(t.id)) out.push({ id: t.id, is: 'no', say: `It ${t.say}.` });
  }
  return out;
}

function form(e: Entry, no: (say: string) => void): void {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id ?? ''))
    no('Its id has to be small letters, numbers and hyphens.');
  for (const k of ['type', 'name', 'source'] as const) if (!e[k]) no(`It has no ${k}.`);
  for (const k of Object.keys(e)) if (!FIELDS.has(k)) no(`Nothing reads "${k}".`);
  const m = e.matters;
  if (!(m?.across > 0 && m.over > 0))
    no('It does not say in how wide a view and how long a time it matters.');
  else if (m.close && m.close >= m.across) no('It would never be shown: close has to be less than across.');
  if (!e.where?.length && !e.links?.some((l) => l.as === 'held by'))
    no('It has no place, and nobody holds it.');
  const dates = [e.when, e.arrive?.when, ...(e.repeats ? [] : (e.where ?? []).map((s) => s.when))];
  for (const d of [...dates, ...(e.links ?? []).map((l) => l.when)]) {
    if (d === undefined) continue;
    try {
      const w = readWhen(d);
      if (w.from > w.to) no(`It ends before it begins: ${d}.`);
    } catch (err) {
      no((err as Error).message);
    }
  }
  if (!e.when && (e.where?.length ?? 0) > 0 && !e.where!.some((s) => s.when) && e.type !== 'place')
    no('It has no date.');
  for (const s of e.where ?? []) {
    const at = s.at;
    if (typeof at !== 'object' || !('point' in at)) continue;
    const [lon, lat] = at.point;
    if (!(Math.abs(lon) <= 360 && Math.abs(lat) <= 90)) no(`There is no such place: ${lon}, ${lat}.`);
    if (lon === 0 && lat === 0) no('0, 0 is what a missing place looks like.');
  }
}

function ties(
  e: Entry,
  known: ReadonlyMap<string, Entry>,
  sources: Readonly<Record<string, Source>>,
  no: (say: string) => void,
): void {
  for (const s of e.where ?? [])
    if (typeof s.at === 'string' && !known.has(s.at)) no(`There is no "${s.at}" for it to be at.`);
  for (const l of e.links ?? []) {
    if (!known.has(l.to)) no(`There is no "${l.to}" for it to be tied to.`);
    if (!TIES.has(l.as)) no(`"${l.as}" is not a way to be tied.`);
  }
  const all = [e.source, ...(e.where ?? []).map((s) => s.source), ...(e.links ?? []).map((l) => l.source)];
  for (const s of new Set(all)) {
    if (s === undefined) continue;
    if (!sources[s]) no(`Its source "${s}" is not in the list of sources.`);
    else if (!/^https:\/\//.test(sources[s].url)) no(`Its source "${s}" has no address to open.`);
  }
}

function words(e: Entry, no: (say: string) => void, ask: (say: string) => void): void {
  const all = [e.say, e.note, ...(e.where ?? []).map((s) => s.say)].filter((s): s is string => !!s);
  for (const s of all) {
    if (s.length > 240) no(`This is too long to read while time goes by: "${s.slice(0, 40)}…".`);
    if (/\[\d+\]|\{\{|\]\]|<[a-z]/i.test(s)) no(`This was copied from a page: "${s.slice(0, 40)}…".`);
    if (/[·→\u00a0]/.test(s)) no(`A sign in it is not used on this site: "${s.slice(0, 40)}…".`);
  }
  if (!e.say && e.type !== 'place') ask('It says nothing, so it can not be touched.');
  if (e.type === 'person' && readWhen(e.when ?? '../..').to > 2000) ask('This person may be alive.');
}

/** Assets that are here already under another name, or twice in what is new. */
function twins(fresh: readonly Entry[], shelf: readonly Entry[]): Finding[] {
  const out: Finding[] = [];
  const by = new Map<string, Entry>();
  const names = new Map<string, Entry[]>();
  const keep = (e: Entry): void => {
    by.set(e.id, e);
    for (const [where, id] of Object.entries(e.same ?? {})) by.set(`${where} ${id}`, e);
    const n = `${e.type} ${plain(e.name)}`;
    names.set(n, [...(names.get(n) ?? []), e]);
  };
  for (const e of shelf) keep(e);
  for (const e of fresh) {
    const same = [e.id, ...Object.entries(e.same ?? {}).map(([w, id]) => `${w} ${id}`)].find((k) =>
      by.has(k),
    );
    if (same)
      out.push({ id: e.id, is: 'no', say: `It is here already, as "${by.get(same)!.id}" (${same}).` });
    else {
      const twin = names.get(`${e.type} ${plain(e.name)}`)?.find((o) => meet(e, o));
      if (twin) out.push({ id: e.id, is: 'ask', say: `It may be here already, as "${twin.id}".` });
    }
    keep(e);
  }
  return out;
}
/** The same name is the same thing only if the dates and the places can be. */
function meet(a: Entry, b: Entry): boolean {
  const [p, q] = [readWhen(a.when ?? '../..'), readWhen(b.when ?? '../..')];
  if (p.from > q.to + 2 || q.from > p.to + 2) return false;
  const [x, y] = [a.where?.[0]?.at, b.where?.[0]?.at];
  if (typeof x !== 'object' || typeof y !== 'object' || !('point' in x) || !('point' in y)) return true;
  if (x.on !== y.on) return false;
  return apart(x.point, y.point) < 2e5;
}
