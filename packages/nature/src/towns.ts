/** The cities that are known, with how many lived in each. See tools/atlas/towns.ts. */
export interface Cities {
  readonly towns: readonly {
    /** What it is called today, or was at the last. */
    readonly name: string;
    /** What it was called before, from the oldest, each with the year in which the next name took over. */
    readonly old?: readonly (readonly [name: string, until: number])[];
    readonly at: readonly [lon: number, lat: number];
    /**
     * A year and how many lived there, and so on. Between two years it grew or shrank by equal shares. Before the first there
     * was nothing of it, and after the last it stayed as it was. With 0 it was not there.
     */
    readonly people: readonly number[];
  }[];
}

/** So many people lived on a square kilometre of a town until one year, and so many from another year on. */
const CROWD = [
  { until: 1800, many: 25_000 },
  { from: 1980, many: 5000 },
] as const;

/**
 * How wide a city was, in metres, from how many lived in it. People lived far closer together before there were trains. The mark
 * of a city on the globe and the town on the ground are both as wide as this.
 */
export function cityWide(people: number, year: number): number {
  const [old, now] = CROWD;
  const since = Math.min(1, Math.max(0, (year - old.until) / (now.from - old.until)));
  const crowd = old.many * (now.many / old.many) ** since;
  return 2000 * Math.sqrt(people / crowd / Math.PI);
}

/** What a city was called in some year and how many lived in it, by its number in the list. */
export function cityIn(
  { towns }: Cities,
  n: number,
  year: number,
): { readonly name: string; readonly people: number } {
  const { name, old = [], people } = towns[n]!;
  const own = old.find(([, until]) => year < until)?.[0] ?? name;
  let i = people.length - 2;
  while (i >= 0 && people[i]! > year) i -= 2;
  if (i < 0) return { name: own, people: 0 };
  const [from, a, to, b] = people.slice(i, i + 4) as [number, number, number | undefined, number];
  if (to === undefined) return { name: own, people: a };
  return { name: own, people: shared(a, b, (year - from) / (to - from)) };
}
/** What lies between two numbers after such a part of the time. Nothing cannot grow by shares. */
const shared = (a: number, b: number, part: number): number =>
  a && b ? a * (b / a) ** part : a + (b - a) * part;

type Year = readonly [year: number, metres: number];
function widthsOf(people: readonly number[]): Year[] {
  const all: Year[] = [];
  const turns = [CROWD[0].until, CROWD[1].from];
  for (let i = 0; i < people.length; i += 2) {
    const [year, many] = [people[i]!, people[i + 1]!];
    const [last, before] = [people[i - 2]!, people[i - 1]!];
    // where the crowd begins or ends to change, the width does not go on growing by the same shares
    for (const t of turns)
      if (i && t > last && t < year) {
        all.push([t, cityWide(shared(before, many, (t - last) / (year - last)), t)]);
      }
    all.push([year, cityWide(many, year)]);
  }
  return all;
}

/** The same in the form that @hkp/grow puts towns on the ground from. */
export const townsOf = ({ towns }: Cities) => ({
  cover: 'town',
  all: towns.map(({ at, people }) => ({ at, wide: widthsOf(people) })),
});
