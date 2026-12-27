import type { LonLat, Mark } from '../../packages/finder/src/index.ts';
import { readCsv } from './csv.ts';
import { get } from './get.ts';
import { MOVED, NAMES, namesOf, TWICE } from './names.ts';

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
  /** What it was called, from the oldest. */
  readonly names: ReturnType<typeof namesOf>;
  readonly at: LonLat;
  readonly years: number[];
  readonly people: number[];
}
/**
 * Between two counts a city grew by equal shares, unless they are too many years apart. Then each of them holds for a while,
 * and nobody knows how many there were in between. After a thousand years it may not have been there either.
 */
const [NEAR, GONE, HOLDS] = [300, 1000, 150];
/** What nobody counted is only shown from this much closer by. */
const FAINT = 1 / 4;

/** How many people a city had, or 0 if nobody knows. */
function peopleIn({ years, people }: City, year: number): number {
  const i = years.findLastIndex((y) => y <= year);
  if (i < 0) return 0;
  const [from, to] = [years[i]!, years[i + 1] ?? Infinity];
  if (to - from <= NEAR) return people[i]! * (people[i + 1]! / people[i]!) ** ((year - from) / (to - from));
  if (year === from || (to < Infinity && year - from <= HOLDS)) return people[i]!;
  return to - from <= GONE && to - year <= HOLDS ? people[i + 1]! : 0;
}

type Piece = Pick<Mark, 'from' | 'to' | 'across' | 'size'>;
/** Cuts a piece in the years in which the city got another name. What it grew by goes on through the cut. */
export function named(piece: Piece, names: City['names']): (Piece & Pick<Mark, 'name'>)[] {
  const { from, to, across, size } = piece;
  const at = [from, ...names.map((n) => n.from).filter((y) => y > from && y < to), to];
  const then = ([a, b]: readonly [number, number], year: number): number =>
    a * (b / a) ** (to === Infinity ? 0 : (year - from) / (to - from));
  return at.slice(1).map((end, i) => {
    const start = at[i]!;
    const both = (ends: readonly [number, number]) => [then(ends, start), then(ends, end)] as const;
    return {
      name: names.findLast((n) => n.from <= start)!.name,
      ...{ from: start, to: end },
      across: typeof across === 'number' ? across : both(across),
      ...(size && { size: both(size) }),
    };
  });
}
/** The times of a city in which it was there all along, each cut up where it is known in another way. */
function timesOf({ years, people }: City, wide: readonly number[]): Piece[][] {
  const times: Piece[][] = [[]];
  years.forEach((from, i) => {
    const time = times.at(-1)!;
    const to = years[i + 1] ?? Infinity;
    const [a, b] = [wide[i]!, wide[i + 1] ?? wide[i]!];
    const [now, then] = [people[i]!, people[i + 1] ?? people[i]!].map(Math.round) as [number, number];
    if (to - from <= NEAR) {
      time.push({ from, to, across: [a, b], size: [now, then] });
      return;
    }
    // it did not go away when the counting stopped, if that was not long ago
    const stays = to - from <= GONE || (to === Infinity && from >= 1800);
    time.push({ from, to: from + HOLDS, across: [a, a * FAINT], size: [now, now] });
    if (!stays) times.push([]);
    else if (to === Infinity) time.push({ from: from + HOLDS, to, across: a * FAINT });
    else {
      time.push({ from: from + HOLDS, to: to - HOLDS, across: [a * FAINT, b * FAINT] });
      time.push({ from: to - HOLDS, to, across: [b * FAINT, b], size: [then, then] });
    }
  });
  return times.filter((t) => t.length);
}

export function marks(): Mark[] {
  const places = readCsv<'place_id' | 'name' | 'country' | 'lat' | 'lon'>(
    get(`${files}/places.csv/content`, 'afaba7d7cdfe21130b2c2ee023b3071d'),
  );
  const counts = readCsv<'place_id' | 'year' | 'population'>(
    get(`${files}/estimates.csv/content`, '0ca24e943fb327d0ecc2fa6a6c0a76f9'),
  );
  const later = readCsv<'year' | 'place_id' | 'population' | 'source'>(
    get(`${files}/snapshots.csv/content`, '364f7c087b9807feaef73ea6c23abd29'),
  );
  const all = new Map<string, Map<number, number[]>>();
  const twice = new Map(
    places.map((p) => [p.place_id, places.find((q) => q.name === TWICE[p.name])?.place_id ?? p.place_id]),
  );
  const add = (place: string, year: number, people: number): void => {
    const id = twice.get(place) ?? place;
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
      names: namesOf(NAMES[`${p.name}, ${p.country}`] ?? NAMES[p.name] ?? p.name),
      at: MOVED[p.name] ?? ([Number(p.lon), Number(p.lat)] as const),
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
  return cities.flatMap((city) => {
    const { id, names, at, years, people } = city;
    const wide = years.map((y, i) => across(rankIn(y, people[i]!)));
    return timesOf(city, wide)
      .map((time) => time.flatMap((piece) => named(piece, names)))
      .flatMap((time) =>
        time.map((piece, i) => ({
          ...{ of: id, sort: SORT, at, over: 5000, quiet: true },
          ...piece,
          ...{ after: i > 0, before: i < time.length - 1, whole: time.at(-1)!.to - time[0]!.from },
        })),
      );
  });
}
