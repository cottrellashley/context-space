import type { LonLat, Mark } from '../../packages/finder/src/index.ts';
import { readCsv } from './csv.ts';
import { get } from './get.ts';
import { APART, MOVED, NAMES, namesOf, PARTS, TWICE } from './names.ts';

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

export interface City {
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
export const [NEAR, GONE, HOLDS] = [300, 1000, 150];
/** Since this year cities have grown so fast that a count says nothing of the years before it. */
const FAST = 1850;
/**
 * From which year on it goes by the later one of two counts that are too far apart. An old one holds for a while before its own
 * year, and towards one of our own time the city grows from what it was.
 */
export const turnOf = (from: number, to: number): number =>
  to > FAST ? Math.max(FAST, from + HOLDS) : to - HOLDS;
/** What nobody counted is only shown from this much closer by. */
const FAINT = 1 / 4;

/** How many people a city had, or 0 if nobody knows. */
function peopleIn({ years, people }: City, year: number): number {
  const i = years.findLastIndex((y) => y <= year);
  if (i < 0) return 0;
  const [from, to] = [years[i]!, years[i + 1] ?? Infinity];
  if (to - from <= NEAR) return people[i]! * (people[i + 1]! / people[i]!) ** ((year - from) / (to - from));
  if (year === from || (to < Infinity && year - from <= HOLDS)) return people[i]!;
  const turn = turnOf(from, to);
  if (to - from > GONE || year < turn) return 0;
  if (to <= FAST) return people[i + 1]!;
  return people[i]! * (people[i + 1]! / people[i]!) ** ((year - turn) / (to - turn));
}

/** What one book has for a city: the counts of each year. Two cities that are one have two. */
type Counts = Map<number, number[]>;
/** Numbers that differ by shares are met half way by shares, and not by heads. */
const between = (all: readonly number[]): number =>
  Math.exp(all.reduce((s, n) => s + Math.log(n), 0) / all.length);
/** What a book says of a year: its count, or what lies between two counts of it that are near enough to each other. */
function told(counts: Counts, year: number): number | undefined {
  const own = counts.get(year);
  if (own) return between(own);
  const years = [...counts.keys()].sort((a, b) => a - b);
  const i = years.findIndex((y) => y > year);
  if (i < 1 || years[i]! - years[i - 1]! > NEAR) return undefined;
  const [from, to] = [years[i - 1]!, years[i]!];
  const [a, b] = [between(counts.get(from)!), between(counts.get(to)!)];
  return a * (b / a) ** ((year - from) / (to - from));
}
/**
 * How many people there were in each year that any of the books has a count for. Two books that do not agree are met half way
 * all along, or a city would seem to shrink and grow whenever it is the turn of the other one.
 */
export function agreed(books: Iterable<Counts>): { readonly years: number[]; readonly people: number[] } {
  const all = [...books];
  const years = [...new Set(all.flatMap((b) => [...b.keys()]))].sort((a, b) => a - b);
  const people = years.map((y) => between(all.map((b) => told(b, y)).filter((n) => n !== undefined)));
  return { years, people };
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
      const turn = turnOf(from, to);
      const [far, many] = to > FAST ? [a * FAINT, now] : [b * FAINT, then];
      if (turn > from + HOLDS) time.push({ from: from + HOLDS, to: turn, across: [a * FAINT, far] });
      time.push({ from: turn, to, across: [far, b], size: [many, then] });
    }
  });
  return times.filter((t) => t.length);
}

/** Every city that the books have counts for. */
export function citiesOf(): City[] {
  const places = readCsv<'place_id' | 'name' | 'country' | 'lat' | 'lon'>(
    get(`${files}/places.csv/content`, 'afaba7d7cdfe21130b2c2ee023b3071d'),
  );
  const counts = readCsv<'place_id' | 'year' | 'population' | 'source'>(
    get(`${files}/estimates.csv/content`, '0ca24e943fb327d0ecc2fa6a6c0a76f9'),
  );
  const later = readCsv<'year' | 'place_id' | 'population' | 'source'>(
    get(`${files}/snapshots.csv/content`, '364f7c087b9807feaef73ea6c23abd29'),
  );
  const all = new Map<string, Map<string, Counts>>();
  const twice = new Map(
    places.map((p) => [p.place_id, places.find((q) => q.name === TWICE[p.name])?.place_id ?? p.place_id]),
  );
  const add = (c: (typeof counts)[number], book: string): void => {
    const id = twice.get(c.place_id) ?? c.place_id;
    const books = all.get(id) ?? new Map<string, Counts>();
    const own = books.get(book) ?? new Map<number, number[]>();
    const year = Number(c.year);
    own.set(year, [...(own.get(year) ?? []), Number(c.population)]);
    all.set(id, books.set(book, own));
  };
  for (const c of counts) add(c, c.source);
  // the United Nations count from 1975, and the years to come are only expected
  for (const c of later) if (c.source.startsWith('UN') && Number(c.year) <= NOW) add(c, 'UN');
  return places.flatMap((p): City[] => {
    const books = all.get(p.place_id);
    if (!books || !p.lat || PARTS.has(p.name)) return [];
    const full = `${p.name}, ${p.country}`;
    const city = {
      id: `city-${p.place_id}`,
      names: namesOf(NAMES[full] ?? NAMES[p.name] ?? p.name),
      at: MOVED[full] ?? MOVED[p.name] ?? ([Number(p.lon), Number(p.lat)] as const),
      ...agreed(books.values()),
    };
    const other = APART[full] ?? APART[p.name];
    if (!other) return [city];
    const n = city.years.findIndex((y) => y > other.after);
    const [early, late] = [
      { years: city.years.slice(0, n), people: city.people.slice(0, n) },
      { years: city.years.slice(n), people: city.people.slice(n) },
    ];
    return [
      { ...city, ...early },
      { id: `${city.id}-later`, names: namesOf(other.name), at: other.at, ...late },
    ];
  });
}

export function marks(): Mark[] {
  const cities = citiesOf();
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
