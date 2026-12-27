/** The cities that are known, with how many lived in each. See tools/atlas/towns.ts. */
export interface Cities {
  readonly towns: readonly {
    readonly name: string;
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
        const part = (t - last) / (year - last);
        const then = before && many ? before * (many / before) ** part : before + (many - before) * part;
        all.push([t, cityWide(then, t)]);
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
