import { sources, type Thing, thing } from '@hkp/chosen';
import type { Page } from '@hkp/pages';
import { places } from './places.ts';
import { sayWhen } from './tape.ts';
import { objectOf, records, universe } from './universe.ts';

/** What a place is called in the records, where that is not the name of its type. */
export const recorded = (place: string): string => universe.objects[place]?.record ?? place;

/** A date of a stage, no finer than it takes to tell it from the stages beside it. */
function dateOf({ stages }: Thing, i: number): string {
  const { at, sure } = stages[i]!;
  if (at === 0) return 'Today';
  const gaps = [stages[i - 1], stages[i + 1]].flatMap((s) => (s && s.at !== at ? Math.abs(s.at - at) : []));
  const size = Math.abs(at);
  // a year of the calendar would say too much of something so long ago
  const said =
    size > 3000 && size < 1e6
      ? `${at < 0 ? 'in ' : ''}${Number(size.toPrecision(3)).toLocaleString('en-GB')} years${at < 0 ? '' : ' ago'}`
      : sayWhen(at, Math.max(1, Math.min(size / 20, ...gaps.map((g) => g / 2)))).replace(
          /(\.\d*?)0+(?= [mbt])/,
          (_, kept: string) => (kept === '.' ? '' : kept),
        );
  if (said.startsWith('in ')) return `In ${sure === 'guess' ? 'about ' : ''}${said.slice(3)}`;
  return sure === 'guess' ? `About ${said}` : said;
}

/** The dates of all the stages. What cannot be told from the one before it came soon after it. */
function datesOf(t: Thing): string[] {
  const said = t.stages.map((_, i) => dateOf(t, i));
  return said.map((s, i) => (s === said[i - 1] ? 'Soon after' : s));
}

/** The life of a planet or a star, in its stages, with what its sources do not agree on. */
function lifeOf(
  t: Thing,
): Pick<Page, 'stages' | 'parts'> & { readonly sources: NonNullable<Page['sources']> } {
  const dates = datesOf(t);
  const open = t.stages.flatMap((s) => (s.dispute ? `${s.name}. ${s.dispute}` : []));
  return {
    stages: t.stages.map((s, i) => ({ at: s.at, date: dates[i]!, name: s.name, say: s.read })),
    ...(open.length && { parts: [{ title: 'What is not certain', text: [{ list: open }] }] }),
    sources: [...new Set(t.stages.flatMap((s) => s.sources))].flatMap((id) => {
      const s = sources[id];
      return s ? { title: s.cite, url: s.url } : [];
    }),
  };
}

/** A plain page for anything in the records or on the list of places, made from what is written there and no more. */
export function plainPage(id: string): Page | undefined {
  const p = records.plain(id);
  const told = thing(records.get(id)?.history ?? objectOf(id) ?? (id in places ? id : ''));
  const life = told && lifeOf(told);
  if (!p?.say)
    return (
      told &&
      life && {
        id,
        name: told.name,
        gloss: told.real && told.real !== told.name ? told.real : told.kind,
        say: told.say,
        ...life,
      }
    );
  const own = p.sources.map(({ title, url }) => ({ title, url }));
  return {
    id,
    name: p.name,
    ...(told && { gloss: told.kind }),
    say: p.say,
    ...life,
    ties: p.ties.slice(0, 24).map((t) => ({ say: t.name, to: t.id })),
    ...(p.note && { note: p.note }),
    sources: [...own, ...(life?.sources ?? []).filter((s) => !own.some((o) => o.url === s.url))],
  };
}
