/**
 * Says how full of fields and herds each kind of country in each of the 146 regions of ways.json was, how many people lived on
 * them, and how many of those lived in towns. How much there was comes from HYDE 3.3, added up by hyde.py, and who was there to
 * do it from the archaeologists in ways.json.
 *
 *   node tools/nature/totals.ts sums.json
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { FULL, HERD, LAND, WILD, yearly } from '../../packages/nature/src/share.ts';
import type { Zone } from '../../packages/nature/src/types.ts';

interface Sums {
  readonly at: readonly number[];
  readonly rows: readonly (readonly number[])[];
  /** Square kilometres of land, and then of fields and pasture for each of the years, with the people and those in towns. */
  readonly lands: readonly (Readonly<Record<'fields' | 'grazing' | 'people' | 'urban', readonly number[]>> & {
    readonly region: string;
    readonly zone: Zone;
    readonly part: number;
    readonly land: number;
  })[];
}
const file = process.argv[2];
if (!file) throw new Error('Give the path of what hyde.py wrote.');
const { at, rows, lands: sums }: Sums = JSON.parse(readFileSync(file, 'utf8'));
const data = new URL('../../packages/nature/src/data/', import.meta.url);
const ways = JSON.parse(readFileSync(new URL('ways.json', data), 'utf8'));

/** No land was ever fuller of fields than this, and no more of all people than this lived in towns. Ours. */
const [FILLED, TOWN] = [0.9, 0.95];
/**
 * Where archaeologists said that a few farmed, or that many did, this much of the land is the least that they had, also where
 * HYDE has none. It is a tenth of what their own steps begin with. Ours.
 */
const LEAST = [0, 0.0001, 0.001, 0.001];
/**
 * In a region that is all desert, so many times as much of the wet land is under the plough as HYDE has, on top of what it has. It
 * gives Egypt far less farmland in the Middle Ages than the land that the Nile flooded. This comes to about two thirds. Ours.
 */
const WATERED = 8;
/** Where less of the land than this is under the plough, nobody farms. That is a hectare in a hundred square kilometres. Ours. */
const SOME = 0.0001;
/** How much of the best land of a desert lies beside its great river. Ours. */
const STRIP = 1 / 3;

const round = (x: number) => Number(x.toPrecision(3));
const add = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
interface Land {
  readonly region: number;
  readonly zone: Zone;
  readonly part: number;
  readonly fields: number[];
  readonly grazing: number[];
  /** The fields on the green strip along a river, in a desert. */
  readonly green?: number[];
}
const lands: Land[] = [];
const regions = ways.regions.map((region: Record<string, string>, n: number) => {
  const mine = sums.filter((l) => l.region === region.name);
  const all = add(mine.map((l) => l.land));
  const dry = add(mine.map((l) => (l.zone === 'desert' ? l.land : 0))) / all;
  const own = mine.map((l) => ({
    ...{ region: n, zone: l.zone, part: l.part, fields: [] as number[], grazing: [] as number[] },
    ...(l.zone === 'desert' && { green: [] as number[] }),
  }));
  lands.push(...own);
  // where a region has no fields yet, those that it gets lie where they came to be
  const later = mine.map((l) => add(l.fields));
  const out = { name: region.name, people: [] as number[], town: [] as number[] };
  at.forEach((year, i) => {
    const digit = (way: string, by: readonly number[]) => yearly(ways.at, region[way]!, year, by);
    const farmed = digit('farming', LAND.farming) + digit('shifting', LAND.shifting) > 0;
    const herded = digit('herding', LAND.herding) > 0;
    const had = add(mine.map((l) => l.fields[i]!));
    const least = Math.max(digit('farming', LEAST), digit('shifting', LEAST)) * all;
    const short = farmed && year <= ways.at.at(-1) ? Math.max(0, least - had) : 0;
    let live = 0;
    mine.forEach((l, k) => {
      const o = own[k]!;
      const more = short && add(later) ? (short * later[k]!) / add(later) : 0;
      let fields = farmed && l.land ? Math.min(FILLED, (l.fields[i]! + more) / l.land) : 0;
      const grazing = herded && l.land ? Math.min(1 - fields, l.grazing[i]! / l.land) : 0;
      let ploughed = fields;
      if (l.zone === 'wet-grass') ploughed = fields = Math.min(FILLED, fields * (1 + WATERED * dry));
      if (o.green) {
        // whoever farms in a desert does so by the water, and on the rest only if there is not room enough
        const green = Math.min(FILLED, (fields / STRIP) * (1 + WATERED * dry));
        fields = Math.max(fields / 10, (fields - green * STRIP) / (1 - STRIP));
        ploughed = l.part === 1 ? green * STRIP + fields * (1 - STRIP) : fields;
        o.green.push(round(green));
      }
      live += l.land * (ploughed + HERD * grazing + digit('foraging', FULL) * WILD[l.zone]);
      if (fields < SOME) fields = 0;
      o.fields.push(round(fields));
      o.grazing.push(round(grazing));
    });
    const people = add(mine.map((l) => l.people[i]!));
    out.people.push(round(live ? people / live : 0));
    out.town.push(round(people ? Math.min(TOWN, add(mine.map((l) => l.urban[i]!)) / people) : 0));
  });
  return out;
});
const lines = (list: readonly unknown[]) => list.map((r) => JSON.stringify(r)).join(',\n');
writeFileSync(
  new URL('totals.json', data),
  `{"source":"hyde-2023","at":${JSON.stringify(at)},"regions":[\n${lines(regions)}\n],\n"cell":${ways.cell},"rows":[\n${lines(rows)}\n],\n"lands":[\n${lines(lands)}\n]}\n`,
);
