import type { Mark } from '../../packages/finder/src/index.ts';
import { readCsv } from './csv.ts';
import { get } from './get.ts';

/** Every battle in Wikidata that has a date and a place. */
export const about = {
  name: 'Battles',
  source: {
    title: 'Every Battle in History, T. Hotham, 2026, from Wikidata',
    url: 'https://doi.org/10.5281/zenodo.24134768',
    licence: 'CC BY 4.0',
  },
  page: 'https://www.wikidata.org/wiki/{id}',
};
const SORT = { type: 'event', kind: 'battle' };

/**
 * How much a battle matters is worked out from how many languages have an article on it, and nobody has checked it. One
 * with forty can be seen from as far as the whole Earth, and one with a single article from as far as a small country.
 */
const across = (articles: number): number => 3e5 * Math.max(0.5, articles);
const over = (articles: number): number => 100 * Math.max(0.5, articles) ** 0.75;

export function marks(): Mark[] {
  const rows = readCsv<'qid' | 'label' | 'year' | 'lat' | 'lon' | 'war' | 'conflict' | 'sitelinks'>(
    get(
      'https://zenodo.org/api/records/24134768/files/battles.csv/content',
      'c449877eb60e591239724c308816f741',
    ),
  );
  return rows.flatMap((r) => {
    // one without a name in English has its number there instead
    if (!r.year || !r.lat || !r.lon || !r.label || /^Q\d+$/.test(r.label)) return [];
    const [year, articles] = [Number(r.year), Number(r.sitelinks) || 0];
    return {
      of: r.qid,
      name: r.label,
      sort: SORT,
      from: year,
      to: year + 1,
      at: [Number(r.lon), Number(r.lat)] as const,
      across: across(articles),
      over: over(articles),
      more: r.war || r.conflict,
    };
  });
}
