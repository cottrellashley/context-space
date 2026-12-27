import { apart } from './ground.ts';
import { filled, SUBJECT, type Tags, upward } from './tags.ts';
import { type Source, TIES, type Written } from './types.ts';
import { plain, readWhen } from './when.ts';
import { namesOf, Records } from './world.ts';

/** Something about an asset that a person or an agent has to look at. A `no` keeps it out, and an `ask` does not. */
export interface Finding {
  readonly id: string;
  readonly is: 'no' | 'ask';
  readonly say: string;
}
/** What somebody hands in: a folder with a `recipe.json` in it, which holds this. */
export interface Recipe {
  readonly assets: readonly Written[];
  readonly sources?: Readonly<Record<string, Source>>;
  readonly tags?: Tags;
}
/** What else can be in the folder, by its path from there. What a page says is read by `tools/records/pages.ts`. */
export interface Folder {
  readonly files: Readonly<Record<string, string>>;
}
export interface Shelf {
  readonly assets: readonly Written[];
  readonly sources: Readonly<Record<string, Source>>;
  readonly tags: Tags;
}

const FIELDS = new Set(
  `id tags chosen history name names say when where repeats links size matters map arrive pace same note source page
  within`.split(/\s+/),
);

/**
 * Everything that can be checked about new assets without a person. It is the same for whoever wrote them, and it is all
 * that somebody who adds one has to pass.
 */
export function check(recipe: Recipe, shelf: Shelf, folder: Folder = { files: {} }): Finding[] {
  const out: Finding[] = [];
  const sources = { ...shelf.sources, ...recipe.sources };
  const tags: Tags = { ...shelf.tags, ...recipe.tags };
  const known = new Map([...shelf.assets, ...recipe.assets].map((e) => [e.id, e]));
  out.push(...vocabulary(recipe.tags ?? {}, shelf.tags, sources));
  const sound: Written[] = [];
  for (const e of recipe.assets) {
    const before = out.length;
    const no = (say: string): void => void out.push({ id: e.id ?? '?', is: 'no', say });
    const ask = (say: string): void => void out.push({ id: e.id, is: 'ask', say });
    form(e, no);
    if (out.length > before) continue;
    tagged(e, tags, no);
    ties(e, known, sources, no);
    words(e, no, ask);
    if (out.slice(before).every((f) => f.is === 'ask')) sound.push(e);
  }
  for (const [id, s] of Object.entries(recipe.sources ?? {})) {
    if (!s.read) out.push({ id, is: 'ask', say: 'This source does not say on which day it was read.' });
  }
  out.push(...brought(recipe, folder));
  out.push(...twins(sound, shelf.assets));
  // what cannot be true shows when all of them are in the world together
  const ids = new Set(sound.map((e) => e.id));
  const near = new Set(sound.flatMap((e) => (e.links ?? []).map((l) => l.to)));
  const all = [...shelf.assets.filter((e) => !ids.has(e.id)), ...sound].map((e) => filled(e, tags));
  for (const t of new Records(all, sources, [], tags).troubles) {
    if (ids.has(t.id) || near.has(t.id)) out.push({ id: t.id, is: 'no', say: `It ${t.say}.` });
  }
  return out;
}

/** New tags. A tag that is nearly one that is here would part things that belong together. */
function vocabulary(fresh: Tags, here: Tags, sources: Readonly<Record<string, Source>>): Finding[] {
  const out: Finding[] = [];
  const all = { ...here, ...fresh };
  const stem = (s: string): string => plain(s).replace(/s\b/g, '');
  for (const [id, t] of Object.entries(fresh)) {
    const no = (say: string): void => void out.push({ id: `tag ${id}`, is: 'no', say });
    if (!SMALL.test(id)) no('A tag has to be small letters, numbers and hyphens.');
    if (/\d/.test(id)) no('A date or a number is not a tag. The dates of a thing say that already.');
    if (!t.name || !t.means) no('It has to say its name and what it means.');
    if (!t.in?.length) no('It has to be under a tag that is here.');
    for (const up of t.in ?? []) if (!all[up]) no(`There is no tag "${up}" for it to be under.`);
    if (upward(all, t.in ?? []).includes(id)) no('It is under itself.');
    if (t.when) {
      if (!t.source || !sources[t.source]) no('The source of its date is not in the list of sources.');
      try {
        readWhen(t.when);
      } catch (err) {
        no((err as Error).message);
      }
    }
    const twin = Object.entries(here).find(([k, o]) => k === id || stem(o.name) === stem(t.name ?? ''));
    if (twin) no(`It is here already, as "${twin[0]}".`);
    else out.push({ id: `tag ${id}`, is: 'ask', say: `A new tag, under "${t.in?.[0]}": ${t.means}` });
  }
  return out;
}

function tagged(e: Written, tags: Tags, no: (say: string) => void): void {
  for (const t of e.tags)
    if (!tags[t]) no(`There is no tag "${t}". Use one that is here, or bring it along.`);
  if (upward(tags, [e.tags[0]!]).includes(SUBJECT))
    no('Its first tag has to say what it is, and not its subject.');
  for (const t of e.tags) {
    const others = e.tags.filter((o) => o !== t);
    if (upward(tags, others).includes(t))
      no(`It need not say "${t}", because another of its tags is under that.`);
  }
}

const PARTS =
  /^(recipe\.json|pages\/[a-z0-9-]+\.md|plates\/[a-z0-9-]+\.(json|svg)|sims\/[a-z0-9-]+\.(json|ts)|pictures\/[a-z0-9-]+\.(jpg|png|webp))$/;
/** What the folder brings besides the recipe. */
function brought(recipe: Recipe, { files }: Folder): Finding[] {
  const out: Finding[] = [];
  const pages = new Set(recipe.assets.map((e) => e.page));
  for (const [path, text] of Object.entries(files)) {
    const no = (say: string): void => void out.push({ id: path, is: 'no', say });
    if (!PARTS.test(path)) no('A folder does not have a place for this.');
    const [part, file = ''] = path.split('/');
    const name = file.replace(/\.\w+$/, '');
    if (part === 'pages' && !pages.has(name)) no('No asset in the recipe has this page.');
    if (part === 'pictures') {
      const s = recipe.sources?.[`picture-${name}`];
      if (!s?.licence) no(`It needs a source called "picture-${name}" that says its licence.`);
    }
    if (part === 'sims' && file.endsWith('.ts'))
      out.push({ id: path, is: 'ask', say: 'This is a program. Somebody has to read it before it goes in.' });
    if (part === 'sims' && file.endsWith('.json')) {
      const sim = JSON.parse(text) as { object?: unknown; numbers?: Record<string, unknown> };
      if (typeof sim.object !== 'string') no('It does not say which object of the engine it uses.');
      if (Object.values(sim.numbers ?? {}).some((n) => typeof n !== 'number'))
        no('One of its numbers is not one.');
    }
  }
  for (const e of recipe.assets) {
    if (e.page && 'recipe.json' in files && !(`pages/${e.page}.md` in files))
      out.push({
        id: e.id,
        is: 'ask',
        say: `Its page "${e.page}" is not in this folder. Is it somewhere else?`,
      });
  }
  return out;
}

const SMALL = /^[a-z0-9]+(-[a-z0-9]+)*$/;
function form(e: Written, no: (say: string) => void): void {
  if (!SMALL.test(e.id ?? '')) no('Its id has to be small letters, numbers and hyphens.');
  if (!e.tags?.length) no('It has no tags.');
  for (const k of ['name', 'source'] as const) if (!e[k]) no(`It has no ${k}.`);
  for (const k of Object.keys(e)) if (!FIELDS.has(k)) no(`Nothing reads "${k}".`);
  const m = e.matters;
  if (!(m?.across > 0 && m.over > 0))
    no('It does not say in how wide a view and how long a time it matters.');
  else if (m.close && m.close >= m.across) no('It would never be shown: close has to be less than across.');
  if (!e.where?.length && !e.links?.some((l) => l.as === 'held by' || l.as === 'found in'))
    no('It has no place, and it does not say where it is held or found.');
  for (const n of e.names ?? [])
    if (!n.name || !n.when) no('Each of its other names has to have a name and dates.');
  const dates = [
    ...(e.names ?? []).map((n) => n.when),
    e.when,
    e.arrive?.when,
    ...(e.repeats ? [] : (e.where ?? []).map((s) => s.when)),
  ];
  for (const d of [...dates, ...(e.links ?? []).map((l) => l.when)]) {
    if (d === undefined) continue;
    try {
      const w = readWhen(d);
      if (w.from > w.to) no(`It ends before it begins: ${d}.`);
    } catch (err) {
      no((err as Error).message);
    }
  }
  if (!e.when && (e.where?.length ?? 0) > 0 && !e.where!.some((s) => s.when) && e.tags[0] !== 'place')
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
  e: Written,
  known: ReadonlyMap<string, Written>,
  sources: Readonly<Record<string, Source>>,
  no: (say: string) => void,
): void {
  for (const s of e.where ?? [])
    if (typeof s.at === 'string' && !known.has(s.at)) no(`There is no "${s.at}" for it to be at.`);
  if (e.arrive?.at && !known.has(e.arrive.at)) no(`There is no "${e.arrive.at}" for a reader to arrive at.`);
  for (const l of e.links ?? []) {
    if (!known.has(l.to)) no(`There is no "${l.to}" for it to be tied to.`);
    if (!TIES.includes(l.as)) no(`"${l.as}" is not a way to be tied.`);
  }
  const all = [e.source, ...(e.where ?? []).map((s) => s.source), ...(e.links ?? []).map((l) => l.source)];
  for (const s of new Set(all)) {
    if (s === undefined) continue;
    if (!sources[s]) no(`Its source "${s}" is not in the list of sources.`);
    else if (!/^https:\/\//.test(sources[s].url)) no(`Its source "${s}" has no address to open.`);
  }
}

function words(e: Written, no: (say: string) => void, ask: (say: string) => void): void {
  const all = [e.say, e.note, ...(e.where ?? []).map((s) => s.say)].filter((s): s is string => !!s);
  for (const s of all) {
    if (s.length > 240) no(`This is too long to read while time goes by: "${s.slice(0, 40)}…".`);
    if (/\[\d+\]|\{\{|\]\]|<[a-z]/i.test(s)) no(`This was copied from a page: "${s.slice(0, 40)}…".`);
    if (/[·→\u00a0]/.test(s)) no(`A sign in it is not used on this site: "${s.slice(0, 40)}…".`);
  }
  if (!e.say && e.tags[0] !== 'place') ask('It says nothing, so it can not be touched.');
  if (e.tags[0] === 'human' && readWhen(e.when ?? '../..').to > 2000) ask('This person may be alive.');
}

/** Assets that are here already under another name, or twice in what is new. */
function twins(fresh: readonly Written[], shelf: readonly Written[]): Finding[] {
  const out: Finding[] = [];
  const by = new Map<string, Written>();
  const names = new Map<string, Written[]>();
  const keep = (e: Written): void => {
    by.set(e.id, e);
    for (const [where, id] of Object.entries(e.same ?? {})) by.set(`${where} ${id}`, e);
    for (const name of namesOf(e)) {
      const n = `${e.tags[0]} ${plain(name)}`;
      names.set(n, [...(names.get(n) ?? []), e]);
    }
  };
  for (const e of shelf) keep(e);
  for (const e of fresh) {
    const same = [e.id, ...Object.entries(e.same ?? {}).map(([w, id]) => `${w} ${id}`)].find(
      (k) => by.has(k) && !follow(e, by.get(k)!),
    );
    if (same)
      out.push({ id: e.id, is: 'no', say: `It is here already, as "${by.get(same)!.id}" (${same}).` });
    else {
      const twin = namesOf(e)
        .flatMap((n) => names.get(`${e.tags[0]} ${plain(n)}`) ?? [])
        .find((o) => meet(e, o));
      if (twin) out.push({ id: e.id, is: 'ask', say: `It may be here already, as "${twin.id}".` });
    }
    keep(e);
  }
  return out;
}
/** One of two came out of the other, as a city did that was built where another had been. Elsewhere they may be one. */
const follow = (a: Written, b: Written): boolean =>
  [a, b].some((e) => e.links?.some((l) => l.as === 'out of' && l.to === (e === a ? b : a).id));

/** The same name is the same thing only if the dates and the places can be. */
function meet(a: Written, b: Written): boolean {
  const [p, q] = [readWhen(a.when ?? '../..'), readWhen(b.when ?? '../..')];
  if (p.from > q.to + 2 || q.from > p.to + 2) return false;
  const [x, y] = [a.where?.[0]?.at, b.where?.[0]?.at];
  if (typeof x !== 'object' || typeof y !== 'object' || !('point' in x) || !('point' in y)) return true;
  if (x.on !== y.on) return false;
  return apart(x.point, y.point) < 2e5;
}
