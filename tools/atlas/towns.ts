import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Cities } from '../../packages/nature/src/towns.ts';
import { readWhen } from '../../packages/records/src/when.ts';
import { type City, citiesOf, GONE, HOLDS, NEAR, turnOf } from './cities.ts';

/**
 * The table that the ground has its known towns from. It says the same as the marks on the globe: a city is there in the
 * same years, and as many live in it. Run by build.ts.
 */
const out = fileURLToPath(new URL('../../packages/nature/src/data/towns.json', import.meta.url));

/** A town is built in so many years if nobody knows when it began, and falls down in so many. */
const [RISES, FALLS] = [30, 50];
/** So many live in a town in its first year, if that is known. */
const FIRST = 500;
/** A count is left out if those beside it say the same but for so much of it. */
const SAME = 0.08;

/** What a record says that is also in the atlas: where the city is, and since when. */
interface Place {
  readonly when?: string;
  readonly same?: { readonly atlas?: string };
  readonly where: readonly { readonly at: { readonly point?: readonly [number, number] } }[];
}
const file = new URL('../../packages/records/src/data/places.json', import.meta.url);
const places: readonly Place[] = JSON.parse(readFileSync(file, 'utf8'));

type Year = readonly [year: number, people: number];
/** When a city was there, and how many lived in it. */
export function lifeOf({ years, people }: Pick<City, 'years' | 'people'>, begins?: number): Year[] {
  const all: Year[] = [];
  const first = years[0]!;
  if (begins !== undefined && begins < first) all.push([begins, FIRST]);
  else all.push([first - RISES, 0]);
  years.forEach((year, i) => {
    const many = people[i]!;
    const next = years[i + 1] ?? Number.POSITIVE_INFINITY;
    all.push([year, many]);
    if (next - year <= NEAR || (next === Number.POSITIVE_INFINITY && year >= 1800)) return;
    all.push([year + HOLDS, many]);
    if (next - year > GONE) {
      all.push([year + HOLDS + FALLS, 0]);
      if (next < Number.POSITIVE_INFINITY) all.push([next - RISES, 0]);
      return;
    }
    // it stays as it was until it begins to grow, or is as large already as it was when it was counted next
    const turn = turnOf(year, next);
    if (turn > year + HOLDS) all.push([turn, turn === next - HOLDS ? people[i + 1]! : many]);
  });
  return plainer(all);
}
/** Without those years that the others already tell of. */
function plainer(all: readonly Year[]): Year[] {
  const [[from, a], [to, b]] = [all[0]!, all.at(-1)!];
  let [far, at] = [Math.log(1 + SAME), -1];
  for (let i = 1; i < all.length - 1; i++) {
    const [year, many] = all[i]!;
    const then = a && b ? a * (b / a) ** ((year - from) / (to - from)) : 0;
    // where it is not there, or is not yet, no other year can tell
    const off = then && many ? Math.abs(Math.log(many / then)) : Number.POSITIVE_INFINITY;
    if (off > far) [far, at] = [off, i];
  }
  if (at < 0) return all.length > 1 ? [all[0]!, all.at(-1)!] : [...all];
  return [...plainer(all.slice(0, at + 1)).slice(0, -1), ...plainer(all.slice(at))];
}
/** With as many digits as anybody can have counted. */
const round = (n: number): number => (n ? Number(n.toPrecision(3)) : 0);

export function writeTowns(): string {
  const known = new Map(places.flatMap((p) => (p.same?.atlas ? [[p.same.atlas, p] as const] : [])));
  const towns = citiesOf().map((city): Cities['towns'][number] => {
    const own = known.get(city.id);
    const begins = own?.when === undefined ? undefined : Math.floor(readWhen(own.when).from);
    // the record has its mark in its own place, and the town belongs under that
    const [lon, lat] = own?.where[0]?.at.point ?? city.at;
    const old = city.names.slice(1).map(({ from }, i) => [city.names[i]!.name, from] as const);
    return {
      name: city.names.at(-1)!.name,
      ...(old.length && { old }),
      at: [Number(lon.toFixed(4)), Number(lat.toFixed(4))],
      people: lifeOf(city, begins).flatMap(([year, many]) => [year, round(many)]),
    };
  });
  const rows = towns.map((t) => `    ${JSON.stringify(t)}`);
  writeFileSync(out, `{\n  "source": "hotham-2026",\n  "towns": [\n${rows.join(',\n')}\n  ]\n}\n`);
  const counts = towns.reduce((n, t) => n + t.people.length / 2, 0);
  return `towns: ${towns.length} with ${counts} years`;
}
