import { type Atlas, atlasOf, type Finder, type Mark } from '@hkp/finder';
import { type Entry, type Records, readWhen, sayYear } from '@hkp/records';
import type { Asset, Placeless, Shelf } from './asset.ts';

const OURS = {
  name: 'Records',
  source: { title: 'Written for this project', url: 'https://context-space.vercel.app', licence: 'ours' },
};
/** Everything that a person wrote a record for is on the Earth so far, or is not on any ground. */
const HERE = 'earth';

/** A record as marks: one for each stay, and one for each piece of the way between. */
export function marksOf(records: Records, e: Entry): Mark[] {
  // what comes round every year has no first place and no last one, and is not cut up yet
  if (e.repeats) return [];
  const path = records.path(e);
  const about = {
    of: e.id,
    name: e.name,
    sort: { type: e.type, kind: e.kind ?? e.type },
    across: e.matters.across,
    over: e.matters.over,
  };
  const out: Mark[] = [];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    if (b.year <= a.year && path.length > 2) continue;
    const moves = a.at[0] !== b.at[0] || a.at[1] !== b.at[1];
    out.push({ ...about, from: a.year, to: b.year, at: a.at, ...(moves && { by: b.at }) });
  }
  return out.map((m, i) => ({
    ...m,
    ...(i > 0 && { after: true }),
    ...(i < out.length - 1 && { before: true }),
  }));
}

function assetOf(records: Records, e: Entry): Asset {
  const { from, to } = records.span(e);
  const when = e.arrive ? readWhen(e.arrive.when) : { from: Math.max(from, -1e5), to: Math.min(to, 2026) };
  const year = (when.from + when.to) / 2;
  const at = records.where(e, year)?.ground ?? records.path(e)[0]?.at;
  return {
    id: e.id,
    name: e.name,
    type: e.type,
    kind: e.kind ?? e.type,
    on: HERE,
    from,
    to,
    across: e.matters.across,
    over: e.matters.over,
    arrive: { year, across: e.arrive?.across ?? e.matters.across / 4, ...(at && { at }) },
    links: records.tied(e).map(({ as, other }) => ({ as, to: other.id, name: other.name })),
    ...(e.say && { say: e.say }),
    source: records.sources[e.source]!,
  };
}

/** The records that people wrote, on a shelf of their own. */
export function recordShelf(records: Records): Shelf & { readonly placeless: readonly Placeless[] } {
  const known = new Map<string, Asset>();
  const asset = (id: string): Asset | undefined => {
    const e = records.get(id);
    if (e && !known.has(id)) known.set(id, assetOf(records, e));
    return known.get(id);
  };
  return {
    on: HERE,
    atlas: atlasOf(
      records.all.flatMap((e) => marksOf(records, e)),
      OURS,
    ),
    asset,
    placeless: records.all
      .filter((e) => e.type === 'idea')
      .map((e) => ({
        asset: asset(e.id)!,
        holders: (year) => records.holders(e, year).map((h) => h.id),
      })),
  };
}

/** An atlas from outside. What is known of one of its assets is what is on its mark. */
export function atlasShelf(on: string, atlas: Atlas, finder: Finder): Shelf {
  return {
    on,
    atlas,
    asset(id) {
      const marks = finder.marks(id, atlas);
      const f = marks[0];
      if (!f) return undefined;
      const { page, source } = atlas.contents;
      const [from, to] = [Math.min(...marks.map((m) => m.from)), Math.max(...marks.map((m) => m.to))];
      return {
        id,
        name: f.name,
        ...f.sort,
        on,
        from,
        to,
        across: f.across,
        over: f.over,
        arrive: { year: (f.from + Math.min(f.to, 2026)) / 2, across: Math.min(2e6, f.across / 4), at: f.at },
        links: [],
        ...(f.sort.type === 'event' && {
          say: `${sayYear(f.from + 0.5, 'year')}.${f.more ? ` Part of: ${f.more}.` : ''}`,
        }),
        source: { title: source.title, url: page ? page.replace('{id}', id) : source.url },
        imported: true,
      };
    },
  };
}
