import { type Atlas, atlasOf, type Finder, type LonLat, type Mark } from '@hkp/finder';
import { type Entry, looks, type Records, readWhen, sayYear } from '@hkp/records';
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
  return { atlases, loose, same: records.all.flatMap((e) => Object.values(e.same ?? {})), asset, where };
}

/** An atlas from outside. What is known of one of its assets is what is on its mark. */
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
      name: f.name,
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
