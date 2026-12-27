import { createHash } from 'node:crypto';
import {
  alongPath,
  between,
  type Globe,
  type Moment,
  metres,
  order,
  type Role,
  type Sure,
  secondsBetween,
  secondsLater,
  type Vec3,
  years,
} from '@hkp/contract';
import {
  GAPS,
  type Gap,
  type Kept,
  momentIn,
  momentsOf,
  type Outline,
  ROLES,
  type SetAbout,
  type Sort,
  type Written,
  written,
  yearsFrom2000,
} from '@hkp/data';
import type { Pieces } from '@hkp/data/make';
import { onward, type Stay, stay } from './dates.ts';
import { middleOf, outlineOf } from './outline.ts';
import { type Folder, type Recipe, rolesOf, type Thing, type Where, wrongIn } from './recipe.ts';
import { bytesOf, hashOf, type Lined, type Rings, type Table, tableOf } from './rows.ts';
import { fill, plainName, type Row, type Sum, sum, type Value } from './sums.ts';
import { thin } from './thin.ts';
import { missing, type Shared } from './words.ts';

/** Where something is, with the numbers that a person would write down for it. */
export interface Spot {
  readonly in: string;
  readonly at: Vec3;
  /** Longitude, latitude and height, or x, y and z. */
  readonly told: Vec3;
  readonly radius: number;
  /** The record that is this place. */
  readonly place?: string;
  /** Whether that record has an outline. Without one, the place is a circle. */
  readonly outlined?: boolean;
}

/** The records of other sets that this one can name as a place, at one date or another. */
export type Places = Map<
  string,
  readonly { readonly from: Moment; readonly to: Moment; readonly spot: Spot }[]
>;

/** Why a row was left out. */
export type Reason = 'no id' | 'no name' | 'no place' | 'no date' | 'no number' | 'place not found' | 'twice';

export interface Report {
  readonly rows: number;
  readonly left: Partial<Record<Reason, { count: number; readonly first: string }>>;
  /** What was worked out for each proof, and whether it is close enough. */
  readonly proofs: readonly {
    readonly say: string;
    readonly is: number;
    readonly found: number;
    readonly ok: boolean;
  }[];
}

/** One set, compiled. What is left is to cut it into tiles. */
export interface Made {
  readonly id: string;
  readonly about: SetAbout;
  readonly sorts: readonly Sort[];
  readonly names: readonly string[];
  /** The places with an outline that pieces lie in. */
  readonly areas: readonly string[];
  readonly outlines: ReadonlyMap<string, { readonly rough: Outline; readonly fine: Outline }>;
  readonly pieces: readonly Pieces[];
  readonly records: readonly Kept[];
  readonly report: Report;
  readonly moved?: Recipe['moved'];
  /** The hash of the file that the rows came from. */
  readonly source: string;
}

export interface Tools {
  readonly frames: ReadonlyMap<string, Globe>;
  readonly shared: Shared;
  readonly places: Places;
  /** What the records of each set are called, so that a recipe can say `{county|us-counties}`. */
  readonly called: Record<string, Record<string, string>>;
  readonly cache: string;
}

interface Step {
  readonly from: Moment;
  readonly to: Moment;
  readonly spots: readonly (Spot | undefined)[];
  readonly surely: Stay['surely'];
  readonly words: string | undefined;
  readonly value: number;
  readonly gap: Gap | undefined;
  readonly numbers: readonly number[];
  readonly line: number;
  readonly weight: number;
  readonly widest: number;
  readonly closest: number;
  readonly over: number;
}
interface Draft {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  readonly more: Pick<Kept, 'say' | 'tags' | 'page' | 'links' | 'known'>;
  readonly sure: Sure;
  readonly shape: Rings | undefined;
  readonly steps: Step[];
}

/** Views from which a place is still told apart: forty times as wide as it is. */
const AS_WIDE = 40;
/** What moves on a globe is cut into parts no longer than this, so that it does not go through the ground. */
export const PART = 200_000;

const isNumber = (v: number): boolean => !Number.isNaN(v);
const toNumber = (v: Value): number => (v === undefined || v === '' ? Number.NaN : Number(v));
const toYears = (v: Value): number =>
  v === undefined ? Number.NaN : typeof v === 'number' ? v : /^[\d.]+$/.test(v) ? Number(v) : years(v);
const toMetres = (v: Value): number =>
  v === undefined ? Number.NaN : typeof v === 'number' ? v : /^[\d.]+$/.test(v) ? Number(v) : metres(v);

export async function compile({ id: set, path, recipe: told }: Folder, tools: Tools): Promise<Made> {
  const wrong = wrongIn(told);
  if (wrong.length) throw new Error(wrong.join('\n'));
  const recipe: Recipe = { ...told, words: { ...tools.called, ...told.words } };
  for (const s of recipe.subjects) {
    if (!Object.hasOwn(tools.shared.subjects, s)) {
      throw new Error(missing('subjects', s, Object.keys(tools.shared.subjects)));
    }
  }
  const { bytes, name } = await bytesOf(recipe.rows, path, tools.cache);
  const { rows, columns, read } = prepared(tableOf(bytes, name), recipe);

  const left: Report['left'] = {};
  let [lost, unplaced] = [0, 0];
  const leave: Leave = (why, line, what, amount = 0) => {
    if (why !== 'twice') unplaced++;
    lost += amount;
    const had = left[why];
    if (had) had.count++;
    else left[why] = { count: 1, first: `line ${line}${what && `: ${what}`}` };
  };
  const thing = readThing(recipe, columns, tools);
  const proofs = (recipe.proofs ?? []).map((p) => ({
    ...{ proof: p, found: 0 },
    ...{ of: sum(p.sum, columns, recipe.words), only: p.only ? sum(p.only, columns, recipe.words) : () => 1 },
  }));

  const drafts = new Map<string, Draft>();
  for (const lined of rows) {
    for (const p of proofs) if (p.only(lined.row)) p.found += toNumber(p.of(lined.row)) || 0;
    const draft = thing(lined, leave);
    if (!draft) continue;
    const had = drafts.get(draft.id);
    if (had) had.steps.push(...draft.steps);
    else drafts.set(draft.id, draft);
  }

  // how much of the whole could not be placed, for what can be added up
  const adds = recipe.thing.counts && tools.shared.measures[recipe.thing.counts.of]?.adds;
  let kept = 0;
  if (!adds) lost = 0;
  else for (const { steps } of drafts.values()) for (const s of steps) kept += s.value || 0;

  const built = build(set, recipe, [...drafts.values()], tools, leave);
  if (!built.records.length)
    throw new Error(`None of the ${read()} rows could be used. ${JSON.stringify(left)}`);
  tools.called[set] = Object.fromEntries(built.records.map((r) => [r.id.slice(set.length + 1), r.name]));
  for (const p of built.pieces) {
    const at = p.key.findIndex((_, i) => !(secondsBetween(momentIn(p.from, i), momentIn(p.to, i)) >= 0));
    if (at >= 0) throw new Error(`${built.records[p.key[at]!]!.id} ends before it begins`);
  }
  const about: SetAbout = {
    ...{ id: set, name: recipe.name, about: recipe.about, subjects: recipe.subjects, source: recipe.source },
    ...(recipe.mind && { mind: recipe.mind }),
    records: built.records.length,
    pieces: built.pieces.reduce((n, p) => n + p.key.length, 0),
    ...(unplaced && { left: { rows: unplaced, ...(lost && { part: tidy(lost / (lost + kept))! }) } }),
  };
  return {
    ...{ id: set, about, source: hashOf(bytes) },
    ...(recipe.moved && { moved: named(set, recipe.moved) }),
    ...built,
    report: {
      ...{ rows: read(), left },
      proofs: proofs.map(({ proof: { say, is, within = 0.001 }, found }) => ({
        ...{ say, is, found, ok: Math.abs(found - is) <= Math.abs(is) * within },
      })),
    },
  };
}

const named = (set: string, moved: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(Object.entries(moved).map(([was, is]) => [`${set}/${was}`, `${set}/${is}`]));

/** The rows as the recipe wants them: melted, with what it works out for itself, and without those it does not use. */
function prepared(
  { columns: all, rows }: Table,
  { melt, words, let: sums = {}, only }: Recipe,
): {
  columns: ReadonlySet<string>;
  rows: Iterable<Lined>;
  read: () => number;
} {
  const columns = new Set(all);
  let melted: string[] = [];
  if (melt) {
    const like = new RegExp(
      `^${melt.columns
        .split('*')
        .map((s) => s.replace(/[^\w]/g, '\\$&'))
        .join('.*')}$`,
    );
    melted = all.filter((c) => like.test(c));
    if (!melted.length) throw new Error(`No column is called ${melt.columns}`);
    for (const c of melted) columns.delete(c);
    columns.add(melt.name).add(melt.value);
  }
  const lets: [string, Sum][] = [];
  for (const [name, text] of Object.entries(sums)) {
    lets.push([name, text.includes('{') ? fill(text, columns, words) : sum(text, columns, words)]);
    columns.add(name);
  }
  const use = only === undefined ? () => 1 : sum(only, columns, words);
  let count = 0;
  const finish = (row: Row): Row => {
    if (!lets.length) return row;
    const out: Record<string, Value> = { ...row };
    for (const [name, f] of lets) out[name] = f(out);
    return out;
  };
  return {
    columns,
    read: () => count,
    rows: (function* () {
      for (const { row, ...lined } of rows) {
        count++;
        for (const c of melt ? melted : [undefined]) {
          let one = row;
          if (melt && c) {
            const value = row[c];
            if (value === undefined) continue;
            one = { ...row, [melt.name]: c, [melt.value]: value };
          }
          one = finish(one);
          if (use(one)) yield { ...lined, row: one };
        }
      }
    })(),
  };
}

type Leave = (why: Reason, line: number, what: string, amount?: number) => void;

/** Reads the part of a recipe that says what a row stands for, and gives back what does it for each row. */
function readThing(
  { thing, words }: Recipe,
  columns: ReadonlySet<string>,
  tools: Tools,
): (lined: Lined, leave: Leave) => Draft | undefined {
  const f = (text: string | undefined): Sum =>
    text === undefined ? () => undefined : fill(text, columns, words);
  // a number may be told as a column or as a sum: `{pop}`, `pop * 1000`, `40 km`
  const n = (text: string | undefined): Sum => {
    if (text === undefined) return () => undefined;
    if (/^[\d.,e]+\s*[a-zµ]+$/i.test(text) || text.includes('{')) return f(text);
    return sum(text, columns, words);
  };
  const [id, kind, name, say, page, sure, since] = [
    ...[f(thing.id), f(thing.kind), f(thing.name)],
    ...[f(thing.say), f(thing.page), f(thing.sure ?? 'measured'), f(thing.known)],
  ] as [Sum, Sum, Sum, Sum, Sum, Sum, Sum];
  const tags = (thing.tags ?? []).map(f);
  const links = (thing.links ?? []).map((l) => ({ as: l.as, to: f(l.to) }));
  const roles = rolesOf(thing.where).map(([role, where]) => [role, readWhere(where, f, n, tools)] as const);
  const onWay = rolesOf(thing.where).some(([, w]) => typeof w === 'object' && 'path' in w);
  if (onWay && thing.between !== 'moves') throw new Error('What goes along a path has "between": "moves"');
  const { when } = thing;
  const date = (text: string): Sum => (text.startsWith('date(') ? n(text) : f(text));
  const [from, to, within] =
    typeof when === 'object'
      ? [date(when.from), when.to === undefined ? undefined : date(when.to), when.within]
      : [date(when)];
  const value = n(thing.counts?.is);
  const missingAs = (word: string): Gap | undefined => {
    const all = thing.counts?.missing ?? {};
    return Object.hasOwn(all, word) ? all[word] : undefined;
  };
  const numbers = Object.values(thing.numbers ?? {}).map(n);
  const [weight, widest, near, over] = [n(thing.weight), n(thing.widest), n(thing.closest), n(thing.over)];

  return ({ row, line, shape, path }, leave) => {
    const called = name(row);
    const key = id(row);
    const drop = (why: Reason, what: Value = called ?? key): undefined =>
      void leave(why, line, String(what ?? ''), toNumber(value(row)) || 0);
    if (key === undefined || !plainName(String(key))) return drop('no id');
    if (called === undefined) return drop('no name');
    // an end that is told and empty is not known, and that is not the same as an end that is not told
    const time = to && to(row) === undefined ? undefined : stay(from(row), to?.(row), within);
    if (!time) return drop('no date');
    const drawn = { shape, path };
    let lost: string | undefined;
    const spotsAt = (k: number, when: Moment): (Spot | undefined)[] => {
      const spots: (Spot | undefined)[] = [];
      for (const [role, where] of roles) {
        const spot = where(row, when, drawn, k);
        if (typeof spot === 'string') lost = spot;
        else spots[ROLES.indexOf(role)] = spot;
      }
      return spots;
    };
    const spots = spotsAt(0, time.from);
    if (!spots.some(Boolean)) return lost ? drop('place not found', lost) : drop('no place');
    // where there is no number, the recipe has to say what that means. It is never a zero
    const told = value(row);
    const what = toNumber(told);
    const word = typeof told === 'string' ? told.trim() : '';
    const gap = thing.counts && !isNumber(what) ? missingAs(word) : undefined;
    if (thing.counts && !isNumber(what) && !gap) return drop('no number', word || called);
    const tagged = tags.map((t) => t(row)).filter((t) => t !== undefined);
    const linked = links.flatMap((l) => {
      const at = l.to(row);
      return at === undefined ? [] : [{ as: l.as, to: String(at) }];
    });
    const [said, at, known] = [say(row), page(row), since(row)];
    const step = {
      ...{ value: what, gap, numbers: numbers.map((g) => toNumber(g(row))) },
      ...{ weight: toNumber(weight(row)), widest: toMetres(widest(row)) },
      ...{ closest: toMetres(near(row)), over: toYears(over(row)), line },
    };
    // the points of a way are spread evenly over its time, so one for each day falls on its day
    const points = onWay && path ? path.length / 2 : 1;
    const each = secondsBetween(time.from, time.to) / points;
    return {
      ...{ id: plainName(String(key)), kind: String(kind(row) ?? ''), name: String(called) },
      sure: (sure(row) ?? 'measured') as Sure,
      more: {
        ...(said !== undefined && { say: String(said) }),
        ...(tagged.length && { tags: tagged.map(String) }),
        ...(at !== undefined && { page: String(at) }),
        ...(linked.length && { links: linked }),
        ...(known !== undefined && { known: String(known) }),
      },
      shape: shape?.length ? shape : undefined,
      steps: Array.from({ length: points }, (_, k): Step => {
        const from = k ? secondsLater(time.from, each * k) : time.from;
        const to = k === points - 1 ? time.to : secondsLater(time.from, each * (k + 1));
        const surely = points > 1 ? ([from, to] as const) : time.surely;
        return { ...step, from, to, surely, words: time.words, spots: k ? spotsAt(k, from) : spots };
      }),
    };
  };
}

/** Gives a place for a row, or the name of the one that it could not find, or nothing if the row has none. */
type Find = (
  row: Row,
  when: Moment,
  drawn: { readonly shape: Lined['shape'] | undefined; readonly path: Lined['path'] | undefined },
  point: number,
) => Spot | string | undefined;

function readWhere(
  where: Where,
  f: (text: string | undefined) => Sum,
  n: (text: string | undefined) => Sum,
  { frames, places }: Tools,
): Find {
  const frameOf = (name: string): Globe => {
    const frame = frames.get(name);
    if (!frame) throw new Error(`There is no frame "${name}". There are ${[...frames.keys()].join(', ')}.`);
    return frame;
  };
  if (typeof where === 'string') {
    const name = f(where);
    return (row, when) => {
      const id = name(row);
      if (id === undefined) return undefined;
      const all = places.get(String(id));
      if (!all) return String(id);
      // a place can have moved or grown, so the one that held at the date is taken, or the nearest
      const gap = (p: (typeof all)[number]): number =>
        Math.max(between(when, p.from), 0, between(p.to, when));
      return all.reduce((best, p) => (gap(p) < gap(best) ? p : best)).spot;
    };
  }
  const name = where.in ?? 'earth';
  const frame = frameOf(name);
  if ('all' in where) return () => ({ in: name, at: [0, 0, 0], told: [0, 0, 0], radius: Infinity });
  const globe = (lon: number, lat: number, up: number, radius: number): Spot | undefined => {
    if (!isNumber(lon) || !isNumber(lat) || Math.abs(lat) > 90 || Math.abs(lon) > 360) return undefined;
    if (!frame.radii) throw new Error(`"${name}" is not a globe, so a place in it is told in x, y and z`);
    return { in: name, at: onGround(lon, lat, up, frame.radii), told: [lon, lat, up], radius };
  };
  if ('outline' in where) {
    return (_, __, { shape }) => {
      if (!shape?.length) return undefined;
      const { lon, lat, radius } = middleOf(shape);
      return globe(lon, lat, 0, radius);
    };
  }
  if ('path' in where) {
    return (_, __, { path }, k) => path && globe(path[k * 2]!, path[k * 2 + 1]!, 0, 0);
  }
  const radius = n(where.radius);
  const reach = (row: Row): number => toMetres(radius(row)) || 0;
  if ('lon' in where) {
    const [lon, lat, up] = [n(where.lon), n(where.lat), n(where.up)];
    return (row) => globe(toNumber(lon(row)), toNumber(lat(row)), toMetres(up(row)) || 0, reach(row));
  }
  const unit = where.unit ? metres(`1 ${where.unit}`) : 1;
  const [x, y, z] = [n(where.x), n(where.y), n(where.z)];
  return (row) => {
    const at: Vec3 = [toNumber(x(row)) * unit, toNumber(y(row)) * unit, toNumber(z(row)) * unit];
    return at.every(isNumber) ? { in: name, at, told: at, radius: reach(row) } : undefined;
  };
}

/** The same as `onGlobe(upAt(lon, lat), …)` of the contract, without making three lists for each of a million rows. */
function onGround(lon: number, lat: number, up: number, [equator, pole]: readonly [number, number]): Vec3 {
  const [a, b] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  const [flat, high] = [Math.cos(b), Math.sin(b)];
  const wide = equator ** 2 / Math.hypot(equator * flat, pole * high);
  const r = (wide + up) * flat;
  return [r * Math.cos(a), r * Math.sin(a), ((wide * pole ** 2) / equator ** 2 + up) * high];
}

export const apart = (a: Vec3, b: Vec3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Lists that grow, for the pieces of one kind in one frame. */
class Growing {
  readonly place: number[] = [];
  readonly by: number[] = [];
  readonly from: Moment[] = [];
  readonly to: Moment[] = [];
  readonly surely: Moment[] = [];
  readonly gap: number[] = [];
  rough = false;
  readonly radius: number[] = [];
  readonly key: number[] = [];
  readonly role: number[] = [];
  readonly name: number[] = [];
  readonly area: number[] = [];
  readonly value: number[] = [];
  readonly numbers: readonly number[][];
  moves = false;
  readonly frame: string;
  readonly sort: number;
  constructor(frame: string, sort: number, many: number) {
    this.frame = frame;
    this.sort = sort;
    this.numbers = Array.from({ length: many }, () => []);
  }
}

/** Turns what the rows said into records, and those into pieces with a place, a time and a distance to be seen from. */
function build(
  set: string,
  { thing }: Recipe,
  drafts: Draft[],
  { shared, places, frames }: Tools,
  leave: Leave,
): Pick<Made, 'sorts' | 'names' | 'areas' | 'outlines' | 'pieces' | 'records'> {
  const of = thing.counts && shared.measures[thing.counts.of];
  if (thing.counts && !of)
    throw new Error(missing('measures', thing.counts.of, Object.keys(shared.measures)));
  const measure = of && { id: thing.counts!.of, ...of };
  const sorts: Sort[] = [];
  const sortOf = (kind: string): number => {
    const at = sorts.findIndex((s) => s.kind === kind);
    if (at >= 0) return at;
    if (!Object.hasOwn(shared.kinds, kind))
      throw new Error(missing('kinds', kind, Object.keys(shared.kinds)));
    return sorts.push({ set, kind, ...(measure && { of: measure }) }) - 1;
  };
  const words = Object.keys(thing.numbers ?? {});
  const lasts = thing.lasts === undefined ? undefined : toYears(thing.lasts);
  const way = thing.between ?? 'still';
  // the order of the alphabet, so that a table with its rows in another order gives the same files
  drafts.sort((a, b) => (a.id < b.id ? -1 : 1));

  const [names, nameAt] = [[] as string[], new Map<string, number>()];
  const [areas, areaAt] = [[] as string[], new Map<string, number>()];
  // the first area is number 1, because 0 says that there is none
  const areaOf = (place: string): number => {
    if (!areaAt.has(place)) areaAt.set(place, areas.push(place));
    return areaAt.get(place)!;
  };
  const groups = new Map<string, Growing>();
  const records: Kept[] = [];
  const outlines = new Map<string, { rough: Outline; fine: Outline }>();
  const seen = seenFrom(thing, drafts, way);
  drafts.forEach((d, key) => {
    d.steps.sort((a, b) => order(a.from, b.from) || order(a.to, b.to) || a.line - b.line);
    const steps = d.steps.filter((s, i) => {
      const last = d.steps[i - 1];
      if (!last || order(s.from, last.from) > 0 || (way === 'still' && order(s.to, last.to) > 0)) return true;
      leave('twice', s.line, d.name);
      return false;
    });
    const ends = steps.map((s, i) => {
      if (way === 'still') return order(s.to, s.from) > 0 ? s.to : onward(s.from, lasts ?? 0);
      const next = steps[i + 1];
      if (!next) return lasts === undefined ? s.to : onward(s.from, lasts);
      // as long as nobody knows whether the next one has begun, this one may still hold
      return way === 'holds' ? latest(next.from, next.surely[0]) : next.from;
    });
    const surely = steps.map((s, i): Stay['surely'] => {
      const next = way === 'still' ? undefined : steps[i + 1];
      const last = next ? next.from : ends[i] === s.to ? s.surely[1] : ends[i]!;
      // it was there for certain no longer than it was there at all
      return [s.surely[0], earliest(last, ends[i]!)];
    });
    if (!nameAt.has(d.name)) nameAt.set(d.name, names.push(d.name) - 1);
    const sort = sortOf(d.kind);
    const id = `${set}/${d.id}`;
    const outline = d.shape && outlineOf(d.shape);
    const outlined = !!outline?.fine.length;
    if (outlined) outlines.set(id, outline!);
    ROLES.forEach((_, role) => {
      steps.forEach((s, i) => {
        const spot = s.spots[role];
        if (!spot) return;
        const group = `${spot.in} ${sort}`;
        const g = groups.get(group) ?? new Growing(spot.in, sort, words.length);
        groups.set(group, g);
        const next = way === 'moves' ? steps[i + 1]?.spots[role] : undefined;
        const frame = frames.get(spot.in);
        const parts = next && frame?.radii ? Math.ceil(apart(spot.at, next.at) / PART) || 1 : 1;
        const long = secondsBetween(s.from, ends[i]!);
        const at = (k: number): { when: Moment; at: Vec3 } => {
          if (!k) return { when: s.from, at: spot.at };
          if (k === parts) return { when: ends[i]!, at: (next ?? spot).at };
          const when = secondsLater(s.from, (long * k) / parts);
          const along = [[s.from, spot.told] as const, [ends[i]!, next!.told] as const];
          return { when, at: alongPath({ along }, frame!, when).at };
        };
        for (let k = 0; k < parts; k++) {
          const [a, b] = [at(k), at(k + 1)];
          g.place.push(...a.at);
          g.by.push(...b.at);
          if (next) g.moves = true;
          g.from.push(a.when);
          g.to.push(b.when);
          const [first, last] = parts > 1 ? [a.when, b.when] : surely[i]!;
          if (order(first, a.when) > 0 || order(last, b.when) < 0) g.rough = true;
          g.surely.push(first, last);
          g.gap.push(s.gap ? GAPS.indexOf(s.gap) + 1 : 0);
          g.radius.push(spot.radius);
          g.key.push(key);
          g.role.push(role);
          g.name.push(nameAt.get(d.name)!);
          g.area.push(outlined && !role ? areaOf(id) : spot.outlined ? areaOf(spot.place!) : 0);
          g.value.push(s.value);
          s.numbers.forEach((v, w) => void g.numbers[w]!.push(v));
        }
      });
    });
    records.push({
      ...{ id, kind: d.kind, name: d.name, ...d.more, sure: d.sure },
      where: ROLES.flatMap((role, r) =>
        whereOf(
          role,
          steps.map((s) => s.spots[r]),
          steps,
          ends,
        ),
      ),
      ...(measure && {
        values: {
          of: measure.id,
          steps: steps.map((s, i) => [written(s.from), written(ends[i]!), tidy(s.value)]),
          ...(steps.some((s) => s.gap) && { gaps: steps.map((s) => s.gap ?? null) }),
        },
      }),
      ...(steps.some((s) => s.words) && { dates: steps.map((s) => s.words ?? null) }),
      ...(words.length && {
        numbers: Object.fromEntries(words.map((w, k) => [w, steps.map((s) => tidy(s.numbers[k]!))])),
      }),

      line: Math.min(...steps.map((s) => s.line)),
    });
    const at = steps.flatMap((s, i) => {
      const spot = s.spots[0];
      return spot
        ? [{ from: s.from, to: ends[i]!, spot: { ...spot, place: id, ...(outlined && { outlined }) } }]
        : [];
    });
    if (at.length) places.set(id, at);
  });

  const pieces = [...groups.values()].map((g): Pieces => {
    const { frame, sort } = g;
    const see = (list: Float32Array | undefined): Float32Array | undefined =>
      list && Float32Array.from(g.key, (k) => list[k]!);
    // roles of one record can lie in places of different sizes, so a place without a rank of its own gets it here
    const rank = Float32Array.from(g.key, (k, i) => {
      const own = seen.rank[k]!;
      return isNumber(own) ? own : Math.min(3e38, Math.max(1, g.radius[i]! * 2 * AS_WIDE));
    });
    const close = see(seen.close);
    return {
      ...{
        frame,
        sort,
        place: Float64Array.from(g.place),
        from: momentsOf(g.from),
        to: momentsOf(g.to),
      },
      ...(g.moves && { by: Float64Array.from(g.by) }),
      ...(g.rough && { surely: momentsOf(g.surely) }),
      ...(g.gap.some(Boolean) && { gap: Uint8Array.from(g.gap) }),
      ...{ radius: Float32Array.from(g.radius), rank, over: see(seen.over)! },
      ...(close?.some((v) => v > 0) && { close }),
      ...{ key: Uint32Array.from(g.key), role: Uint8Array.from(g.role) },
      name: Uint32Array.from(g.name),
      ...(areas.length && { area: Uint32Array.from(g.area) }),
      ...(measure && { value: Float32Array.from(g.value) }),
      numbers: Object.fromEntries(words.map((w, i) => [w, Float32Array.from(g.numbers[i]!)])),
    };
  });
  return { sorts, names, areas, outlines, pieces, records };
}

/** From how far off, and while how much time goes by, each record is seen. Not a number where its size decides. */
function seenFrom(
  thing: Thing,
  drafts: readonly Draft[],
  way: string,
): { rank: Float32Array; over: Float32Array; close: Float32Array } {
  const n = drafts.length;
  const [rank, over, close] = [
    new Float32Array(n).fill(Number.NaN),
    new Float32Array(n),
    new Float32Array(n),
  ];
  const [place, time, weight] = [new Float64Array(n * 3), new Float64Array(n), new Float64Array(n)];
  const picked: number[] = [];
  drafts.forEach(({ steps }, i) => {
    let [from, to, w, area, far] = [steps[0]!.from, steps[0]!.to, -Infinity, 0, 0];
    const first = steps[0]!.spots.find(Boolean)!;
    for (const s of steps) {
      from = earliest(from, s.from);
      to = latest(to, s.to);
      if (isNumber(s.weight)) w = Math.max(w, s.weight);
      for (const spot of s.spots) if (spot) area = Math.max(area, spot.radius);
      if (way === 'moves') far = Math.max(far, apart(first.at, (s.spots.find(Boolean) ?? first).at));
      if (isNumber(s.widest)) rank[i] = Math.max(rank[i] || 0, s.widest);
      if (isNumber(s.closest)) close[i] = s.closest;
      if (isNumber(s.over)) over[i] = s.over;
    }
    // what lasts is worth showing as long as it stays for a quarter of a second
    if (!over[i]) over[i] = Math.min(3e38, 4 * between(from, to));
    place.set(
      first.at.map((v) => (Number.isFinite(v) ? v : 0)),
      i * 3,
    );
    const ends = [yearsFrom2000(from), yearsFrom2000(to)].filter(Number.isFinite);
    time[i] = ends.length ? (ends[0]! + ends.at(-1)!) / 2 : 0;
    weight[i] = isNumber(w) && w > -Infinity ? w : far;
    if (!isNumber(rank[i]!) && (thing.weight || !area)) picked.push(i);
  });
  if (picked.length) {
    const t = thin(
      Float64Array.from(picked.flatMap((i) => [place[i * 3]!, place[i * 3 + 1]!, place[i * 3 + 2]!])),
      Float64Array.from(picked, (i) => time[i]!),
      Float64Array.from(picked, (i) => weight[i]!),
    );
    picked.forEach((i, k) => {
      rank[i] = t.rank[k]!;
      if (!thing.over) over[i] = Math.max(over[i]!, t.over[k]!);
    });
  }
  return { rank, over, close };
}

export const earliest = (a: Moment, b: Moment): Moment => (order(b, a) < 0 ? b : a);
export const latest = (a: Moment, b: Moment): Moment => (order(b, a) > 0 ? b : a);
const tidy = (v: number): number | null => (isNumber(v) ? Number(v.toPrecision(9)) : null);

/** The places of a record in one role. Steps that stay where they were are told once. */
function whereOf(
  role: Role,
  spots: readonly (Spot | undefined)[],
  steps: readonly Step[],
  ends: readonly Moment[],
): Kept['where'] {
  const first = spots.find(Boolean);
  if (!first) return [];
  const out: [from: Written, to: Written, ...place: (number | null)[]][] = [];
  let [last, until] = [undefined as Spot | undefined, undefined as Moment | undefined];
  const place = spots.every((s) => !s || s.place === first.place) ? first.place : undefined;
  spots.forEach((s, i) => {
    const [from, to] = [steps[i]!.from, ends[i]!];
    if (!s) {
      last = undefined;
      return;
    }
    const same = last?.radius === s.radius && last.told.every((v, k) => v === s.told[k]);
    if (same && until && order(until, from) === 0) out.at(-1)![1] = written(to);
    else {
      const radius = Number.isFinite(s.radius) ? Math.round(s.radius) : null;
      out.push([written(from), written(to), ...s.told.map((v) => Number(v.toFixed(5))), radius]);
    }
    [last, until] = [s, to];
  });
  return [{ role, in: first.in, ...(place && { place }), steps: out }];
}

/** The hash of all that a set came to, so that a change in it can be seen at a glance. */
export function hashOfMade({
  records,
  pieces,
  outlines,
}: Pick<Made, 'records' | 'pieces' | 'outlines'>): string {
  const h = createHash('sha256');
  for (const r of records) h.update(JSON.stringify(r)).update('\n');
  for (const o of outlines) h.update(JSON.stringify(o)).update('\n');
  for (const p of pieces) {
    for (const list of [
      p.place,
      p.by,
      ...[p.from, p.to, p.surely].flatMap((m) => (m ? [m.day, m.second] : [])),
      p.gap,
      p.radius,
      p.rank,
      p.over,
      p.value,
      ...Object.values(p.numbers),
    ]) {
      if (list) h.update(new Uint8Array(list.buffer, list.byteOffset, list.byteLength));
    }
  }
  return h.digest('hex');
}
