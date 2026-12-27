import type { LonLat, Mark } from '../../packages/finder/src/index.ts';
import { readCsv } from './csv.ts';
import { get } from './get.ts';

/** The largest cities at each time, with how many people lived in them. */
export const about = {
  name: 'Cities',
  source: {
    title: 'The Largest City on Earth, T. Hotham, 2026, from Chandler, Modelski and the United Nations',
    url: 'https://doi.org/10.5281/zenodo.24134676',
    licence: 'CC BY 4.0',
  },
};
const SORT = { type: 'place', kind: 'city', in: 'people' } as const;
const NOW = 2026;
const files = 'https://zenodo.org/api/records/24134676/files';

/** The largest city of its time can be seen from anywhere, the tenth from as far as the whole Earth, and so on down. */
const across = (rank: number): number => 6e7 / Math.sqrt(rank);

interface City {
  readonly id: string;
  readonly name: string;
  readonly at: LonLat;
  readonly years: number[];
  readonly people: number[];
}

/** How many people a city had, between two counts by equal shares. Before the first count and after the last nobody knows. */
function peopleIn({ years, people }: City, year: number): number {
  const i = years.findLastIndex((y) => y <= year);
  if (i < 0 || (i === years.length - 1 && year > years[i]!)) return 0;
  if (i === years.length - 1) return people[i]!;
  const u = (year - years[i]!) / (years[i + 1]! - years[i]!);
  return people[i]! * (people[i + 1]! / people[i]!) ** u;
}

export function marks(): Mark[] {
  const places = readCsv<'place_id' | 'name' | 'lat' | 'lon'>(
    get(`${files}/places.csv/content`, 'afaba7d7cdfe21130b2c2ee023b3071d'),
  );
  const counts = readCsv<'place_id' | 'year' | 'population'>(
    get(`${files}/estimates.csv/content`, '0ca24e943fb327d0ecc2fa6a6c0a76f9'),
  );
  const later = readCsv<'year' | 'place_id' | 'population' | 'source'>(
    get(`${files}/snapshots.csv/content`, '364f7c087b9807feaef73ea6c23abd29'),
  );
  const all = new Map<string, Map<number, number[]>>();
  const add = (id: string, year: number, people: number): void => {
    const city = all.get(id) ?? new Map<number, number[]>();
    city.set(year, [...(city.get(year) ?? []), people]);
    all.set(id, city);
  };
  for (const c of counts) add(c.place_id, Number(c.year), Number(c.population));
  for (const c of later) {
    // the United Nations count from 1975, and the years to come are only expected
    if (c.source.startsWith('UN') && Number(c.year) <= NOW)
      add(c.place_id, Number(c.year), Number(c.population));
  }
  const cities: City[] = places.flatMap((p) => {
    const found = all.get(p.place_id);
    if (!found || !p.lat) return [];
    const years = [...found.keys()].sort((a, b) => a - b);
    return {
      id: `city-${p.place_id}`,
      name: p.name,
      at: [Number(p.lon), Number(p.lat)] as const,
      years,
      // two books that do not agree are met half way, by shares and not by heads
      people: years.map((y) =>
        Math.exp(found.get(y)!.reduce((s, n) => s + Math.log(n), 0) / found.get(y)!.length),
      ),
    };
  });
  const ranks = new Map<number, number[]>();
  const rankIn = (year: number, people: number): number => {
    let sizes = ranks.get(year);
    if (!sizes) {
      sizes = cities
        .map((c) => peopleIn(c, year))
        .filter(Boolean)
        .sort((a, b) => b - a);
      ranks.set(year, sizes);
    }
    const i = sizes.findIndex((n) => n <= people * 1.0001);
    return (i < 0 ? sizes.length : i) + 1;
  };
  return cities.flatMap(({ id, name, at, years, people }) => {
    const wide = years.map((y, i) => across(rankIn(y, people[i]!)));
    // it did not go away when the counting stopped, if that was not long ago
    const stays = years.at(-1)! >= 1800;
    return years.flatMap((from, i) => {
      const end = i === years.length - 1;
      if (end && !stays && years.length > 1) return [];
      const [now, then] = [Math.round(people[i]!), Math.round(people[i + 1] ?? people[i]!)];
      return {
        of: id,
        name,
        sort: SORT,
        from,
        to: end ? (stays ? Infinity : from + 1) : years[i + 1]!,
        at,
        across: [wide[i]!, wide[i + 1] ?? wide[i]!] as const,
        over: 5000,
        size: [now, then] as const,
        after: i > 0,
        before: !end && (stays || i < years.length - 2),
        quiet: true,
      };
    });
  });
}
