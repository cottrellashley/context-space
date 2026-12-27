import { inside, seat, steps } from './shapes.ts';

/** Islands that the maps of the nations leave out, by the country that has them today. See tools/history/islands.ts. */
export interface Islands {
  readonly step: number;
  /** From this year on it is known whose they are. */
  readonly since: number;
  readonly countries: readonly {
    readonly at: readonly [lon: number, lat: number];
    /** For one of which it is known for longer. */
    readonly since?: number;
    readonly islands: readonly (readonly number[])[];
  }[];
}
/** The islands of one country, and a spot on its main land. Whoever has that spot has them too. */
export interface Isles {
  readonly since: number;
  readonly at: readonly [lon: number, lat: number];
  readonly rings: readonly number[][];
  /** A spot on each of them. */
  readonly seats: readonly (readonly [lon: number, lat: number])[];
}
export const islesOf = ({ step, since, countries }: Islands): Isles[] =>
  countries.map(({ at, since: own = since, islands }) => {
    const rings = islands.map((r) => steps(r, step));
    return { since: own, at, rings, seats: rings.map((r) => seat(r).slice(0, 2) as [number, number]) };
  });

/** What a nation had from one year until another. */
export interface Held {
  readonly id: number;
  readonly from: number;
  readonly to: number;
  readonly rings: readonly number[][];
}
export const has = ({ rings }: Pick<Held, 'rings'>, lon: number, lat: number): boolean =>
  rings.reduce((o, r) => o !== inside(r, lon, lat), false);

/** Which islands each nation had, and from when until when. */
export const isletsOf = (all: readonly Held[], isles: readonly Isles[]): Held[] =>
  isles.flatMap(({ since, at, rings }) => {
    const out: Held[] = [];
    const own = all
      .filter((s) => s.to > since && has(s, ...at))
      .sort((a, b) => a.id - b.id || a.from - b.from);
    for (const { id, from, to } of own) {
      const last = out.at(-1);
      // a nation whose main land only changes its shape keeps its islands all the while
      if (last?.id === id && last.to >= from) out[out.length - 1] = { ...last, to: Math.max(last.to, to) };
      else out.push({ id, from: Math.max(from, since), to, rings });
    }
    return out;
  });
