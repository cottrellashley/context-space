import type { Source, Thing } from '@hkp/chosen';
import { type Atlas, atlasOf, type Finder, type LonLat, type Mark } from '@hkp/finder';
import { type Entry, looks, type Records, readWhen, sayYear, upward } from '@hkp/records';
import type { Asset, Loose, Shelf } from './asset.ts';

const OURS = {
  name: 'Records',
  source: { title: 'Written for this project', url: 'https://context-space.vercel.app', licence: 'ours' },
};
/** What is without end is looked at from here at the earliest, and from here at the latest. */
const [FIRST, NOW] = [-1e5, 2026];
const middle = (from: number, to: number): number => {
  const [a, b] = [Math.max(from, Math.min(FIRST, to)), Math.min(to, Math.max(NOW, from))];
  return (a + b) / 2;
};

const goes = (e: Entry): boolean => looks[e.type]?.touch === 'follow';

/** A record as marks on the ground of one body: one for each stay, and one for each piece of the way between. */
export function marksOf(records: Records, e: Entry, on: string): Mark[] {
  if (e.repeats) return [];
  const path = records.path(e, on);
  const { from, to } = records.span(e);
  const about = {
    of: e.id,
    name: e.name,
    sort: { type: e.type, kind: e.kind ?? e.type, tags: records.tagsOf(e) },
    across: e.matters.across,
    over: e.matters.over,
    ...(e.matters.close && { close: e.matters.close }),
  };
  const out: Mark[] = [];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    if (b.year <= a.year && path.length > 2) continue;
    const moves = a.at[0] !== b.at[0] || a.at[1] !== b.at[1];
    out.push({ ...about, from: a.year, to: b.year, at: a.at, ...(moves && { by: b.at }) });
  }
  if (out.length < 2) return out;
  return out.map((m, i) => ({
    ...m,
    whole: to - from,
    ...(i > 0 && { after: true }),
    ...(i < out.length - 1 && { before: true }),
  }));
}

function assetOf(records: Records, e: Entry): Asset {
  const { from, to } = records.span(e);
  const when = e.arrive ? readWhen(e.arrive.when) : { from, to };
  const there = records.arrival(e);
  return {
    id: e.id,
    name: e.name,
    ...(e.names && { names: e.names.map((n) => ({ name: n.name, ...readWhen(n.when) })) }),
    type: e.type,
    kind: e.kind ?? e.type,
    tags: records.tagsOf(e),
    on: records.objectOf(e),
    from,
    to,
    across: e.matters.across,
    over: e.matters.over,
    close: e.matters.close,
    arrive: {
      year: Math.min(to, Math.max(from, middle(when.from, when.to))),
      across: there?.across ?? e.matters.across / 4,
      ...(there && there.at !== e && { at: there.at.id }),
    },
    ...(goes(e) && { goes: true }),
    links: records.tied(e).map(({ as, other }) => ({ as, to: other.id, name: other.name })),
    ...(e.say && { say: e.say }),
    ...(e.page && { page: e.page }),
    source: records.sources[e.source] ?? OURS.source,
  };
}

/** The records that people wrote. */
export function recordShelf(records: Records): Shelf {
  const known = new Map<string, Asset>();
  const asset = (id: string): Asset | undefined => {
    const e = records.get(id);
    if (e && !known.has(id)) known.set(id, assetOf(records, e));
    return known.get(id);
  };
  const where = (id: string, year: number): LonLat | undefined => {
    const e = records.get(id);
    if (!e) return undefined;
    const { from, to } = records.span(e);
    return records.where(e, Math.min(to, Math.max(from, year)))?.ground;
  };
  const bodies = new Set(
    records.all.flatMap((e) =>
      (e.where ?? []).flatMap((s) => (typeof s.at === 'object' && 'on' in s.at ? s.at.on : [])),
    ),
  );
  const onGround = new Set<string>();
  const atlases: Record<string, Atlas> = {};
  for (const on of bodies) {
    const marks = records.all.flatMap((e) => marksOf(records, e, on));
    for (const m of marks) onGround.add(m.of);
    if (marks.length) atlases[on] = atlasOf(marks, OURS);
  }
  const loose = records.all.flatMap((e): Loose[] => {
    if (onGround.has(e.id)) return [];
    const is = asset(e.id)!;
    if (!e.where) return [{ asset: is, holders: (year) => records.holders(e, year).map((h) => h.id) }];
    // what comes round every year has no first place and no last one, so it is not cut up into marks
    return e.repeats ? [{ asset: is, where: (year) => where(e.id, year) }] : [{ asset: is }];
  });
  const same: Record<string, string[]> = {};
  for (const e of records.all) {
    for (const name of Object.values(e.same ?? {})) same[name] = [...(same[name] ?? []), e.id];
  }
  const since = Object.entries(records.tags).flatMap(([id, t]) =>
    t.when ? [[id, readWhen(t.when).from]] : [],
  );
  return {
    ...{ atlases, loose, asset, where },
    same,
    since: Object.fromEntries(since),
    offers: records.all.map((e) => asset(e.id)!),
  };
}

/** A small thing in space has no type of its own, so its name says what it is. */
const typeOf = (t: Thing): string => (t.type === 'small' ? t.id : t.type);
/**
 * The few things of the universe that the view can be held on, as something to choose from. What there is to know of one
 * that has a record as well is in the record.
 */
export function chosenShelf(
  things: readonly Thing[],
  sources: Readonly<Record<string, Source>>,
  records: Records,
): Shelf {
  const assets = things.map((t): Asset => {
    const source = sources[t.stages.flatMap((s) => s.sources)[0] ?? ''];
    const across = t.amounts.across.keys.at(-1)![1] ?? t.amounts.across.keys[0]![1]!;
    const [from, to] = [NOW - t.began, t.ends === undefined ? Number.POSITIVE_INFINITY : NOW - t.ends];
    return {
      ...{ id: t.id, name: t.name, type: typeOf(t), kind: t.kind, on: t.within, from, to, across },
      tags: upward(records.tags, [typeOf(t), 'space-object']),
      over: Number.POSITIVE_INFINITY,
      arrive: { year: Math.min(NOW, to), across: across * 3 },
      ...{ held: true, links: [], say: t.say },
      ...(t.since && { since: NOW - t.since.at }),
      source: source ? { title: source.cite, url: source.url } : OURS.source,
    };
  });
  const byName = new Map(assets.map((a) => [a.id, a]));
  return { offers: assets, asset: (id) => byName.get(id), where: () => undefined };
}

/** Its newest name, and if its marks do not all have the same one, what it was called in which years. */
function called(marks: readonly Pick<Mark, 'name' | 'from' | 'to'>[]): Pick<Asset, 'name' | 'names'> {
  const { name } = marks.reduce((a, b) => (b.to > a.to ? b : a));
  if (marks.every((m) => m.name === name)) return { name };
  return { name, names: marks.map((m) => ({ name: m.name, from: m.from, to: m.to })) };
}

/** An atlas from outside. What is known of one of its assets is what is on its marks. */
export function atlasShelf(on: string, atlas: Atlas, finder: Finder): Shelf {
  const { page, source } = atlas.contents;
  const known = new Map<string, Asset>();
  const asset = (id: string): Asset | undefined => {
    const had = known.get(id);
    if (had) return had;
    const marks = finder.marks(id, atlas);
    const f = marks[0];
    if (!f) return undefined;
    const say =
      f.sort.type === 'event' && `${sayYear(f.from + 0.5, 'year')}.${f.more ? ` Part of: ${f.more}.` : ''}`;
    const is: Asset = {
      id,
      ...called(marks),
      type: f.sort.type,
      kind: f.sort.kind,
      tags: f.sort.tags ?? [],
      on,
      from: Math.min(...marks.map((m) => m.from)),
      to: Math.max(...marks.map((m) => m.to)),
      across: f.across,
      over: f.over,
      arrive: { year: middle(f.from, f.to), across: Math.min(2e6, f.across / 4) },
      links: [],
      ...(say && { say }),
      source: { title: source.title, url: page ? page.replace('{id}', id) : source.url },
      imported: true,
    };
    // of one that is on several sheets more may come later
    if (marks.length === 1) known.set(id, is);
    return is;
  };
  return {
    atlases: { [on]: atlas },
    asset,
    where(id, year) {
      const marks = finder.marks(id, atlas);
      return (marks.find((m) => year >= m.from && year <= m.to) ?? marks[0])?.at;
    },
  };
}
