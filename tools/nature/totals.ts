/**
 * Shares out what is known of thirteen great parts of the world, how much land was ploughed and grazed and how many people there
 * were, among the 146 regions of ways.json. It follows how common the archaeologists said each way of living was in each region.
 *
 *   node tools/nature/totals.ts "<the folder>/Land Use Data - HYDE (2017).csv"
 *
 * The file is HYDE 3.2 (Klein Goldewijk and others 2017), as summed by Our World in Data in github.com/owid/owid-datasets.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { FULL, GRAZED, HERD, LAND, MOST, WILD, yearly } from '../../packages/nature/src/share.ts';
import type { Zone } from '../../packages/nature/src/types.ts';

const root = new URL('../../', import.meta.url);
const read = (name: string) =>
  JSON.parse(readFileSync(new URL(`packages/nature/src/data/${name}.json`, root), 'utf8'));
const [ways, zones] = [read('ways'), read('zones')];
const file = process.argv[2];
if (!file) throw new Error('Give the path of the HYDE file.');

/** Which regions each part of the world has. Every region that is not named here is in Africa. */
const PARTS: Readonly<Record<string, string>> = {
  Canada:
    'Yukon Territory;Northwest Territories;Nunavut;British Columbia;Alberta;Saskatchewan;Manitoba;Ontario;Quebec;New Brunswick and Nova Scotia;Newfoundland and Labrador',
  'United States':
    'Alaska;Western USA;Southwestern USA;Rocky Mountains USA;Central Plains USA;Midwest USA;Northeastern USA;Southern USA;Southeastern USA',
  Greenland: 'Greenland',
  Brazil: 'Amazon Basin;Brazilian Highlands',
  'Latin America and the Caribbean (excl. Brazil)':
    'Northern Mexico;Central Mexico;Southern Mexico, Belize, Guatemala, and El Salvador;Honduras, Nicaragua, Costa Rica, and Panama;The Caribbean;Northern Andes Mountains;Llanos;Guiana Highlands;Central Andes Mountains;Gran Chaco;Southern Andes Mountains;Pampas;Patagonia',
  'Europe (excl. Russia)':
    'Iceland;United Kingdom and Ireland;Scandinavia;Finland, Estonia, Latvia, and Lithuania;Spain and Portugal;France;Central Europe;Southern Europe;Eastern Europe;Belarus;Ukraine;Romania, Bulgaria, and Moldova',
  Russia: 'Northwestern Russia;Central Russia;Southern Russia;Volga;Urals;Siberia;Far Eastern Russia',
  'Middle East':
    'Turkey;Syria, Cyprus, and the Levant;Iraq;Northwestern Iran;Western Iran;Eastern Iran;Arabia;Yemen, Oman, and the UAE',
  India:
    'Northern India;Southwestern India;Northwestern India;Southern India;Eastern India and Bangladesh;Northeastern India and Bhutan',
  China:
    'Northwestern China;Northeastern China;Tibet;North Central China;Northern China;South Central China;Southeastern China and Taiwan;Eastern China',
  'Rest of Asia (excl. India & China)':
    'The Caucasus;Northwestern Kazakhstan;Western Central Asia;Northern Kazakhstan;Eastern Kazakhstan;Turan Lowland;Southeastern Central Asia;Afghanistan;Pakistan;Himalayas;Sri Lanka;Mongolia;Korea;Japan;Myanmar;Thailand;Laos;Vietnam and Cambodia;Peninsular Malaysia;Sumatra;Java and Timor;Borneo;Philippines;Indonesia',
  Oceania:
    'Papua New Guinea;Western Australia;Northern Territory Australia;South Australia;Queensland;New South Wales;Victoria and Tasmania;Melanesia;New Zealand;Micronesia;Polynesia;Hawaii',
};
const names: string[] = ways.regions.map((r: { name: string }) => r.name);
const partOf = new Map(
  Object.entries(PARTS).flatMap(([part, list]) => list.split(';').map((n) => [n, part] as const)),
);
for (const n of partOf.keys()) if (!names.includes(n)) throw new Error(`There is no region ${n}.`);

/** The square kilometres of each kind of country in each region. */
const ZONES: Zone[] = zones.zones;
const flat = (row: number[]) => row.flatMap((v, i) => (i % 2 ? Array<number>(v).fill(row[i - 1]!) : []));
const land = names.map(() => new Map<Zone, number>());
ways.rows.forEach((row: number[], j: number) => {
  const size = (111.2 * ways.cell) ** 2 * Math.cos(((90 - (j + 0.5) * ways.cell) * Math.PI) / 180);
  const zone = flat(zones.rows[j]);
  flat(row).forEach((n, i) => {
    const z = ZONES[Math.floor(zone[i]! / 10)];
    if (n && z && zone[i]! >= 10) land[n - 1]!.set(z, (land[n - 1]!.get(z) ?? 0) + size);
  });
});
const sum = (n: number, of: Readonly<Record<Zone, number>>) =>
  [...land[n]!].reduce((a, [z, k]) => a + k * of[z], 0);

const [head, ...lines] = readFileSync(file, 'utf8')
  .trim()
  .split('\n')
  .map((l) => l.replace(/\r$/, '').split(','));
const column = (name: string) => head!.findIndex((h) => h.startsWith(`${name} (HYDE`));
const [CROPS, GRAZING, PEOPLE, URBAN] = ['Cropland', 'Grazing', 'Total population', 'Urban population'].map(
  column,
) as [number, number, number, number];
const known = new Map(lines.map((l) => [`${l[0]} ${l[1]}`, l.map(Number)]));

const AT = [
  -10000, -8000, -6000, -5000, -4000, -3000, -2000, -1000, 0, 500, 1000, 1200, 1300, 1400, 1500, 1600, 1700,
  1750, 1800, 1850, 1900, 1950, 1980, 2000, 2016,
];
/** Gives each a part of the whole by its weight, though none can be more than full. */
function fill(whole: number, room: number[], weight: number[]): number[] {
  const out = room.map(() => 0);
  let left = whole;
  for (let turn = 0; turn < 30 && left > whole * 1e-6; turn++) {
    const open = room.reduce((a, r, i) => a + (out[i]! < 1 ? r * weight[i]! : 0), 0);
    if (!open) break;
    const had = left;
    room.forEach((r, i) => {
      if (out[i]! >= 1) return;
      const more = Math.min(1 - out[i]!, (had * weight[i]!) / open);
      out[i]! += more;
      left -= more * r;
    });
  }
  return out;
}
const round = (x: number) => Number(x.toPrecision(3));
const regions = names.map((name) => ({
  name,
  fields: [] as number[],
  grazing: [] as number[],
  people: [] as number[],
  town: [] as number[],
}));
for (const part of new Set([...partOf.values(), 'Africa'])) {
  const mine = names.flatMap((n, i) => ((partOf.get(n) ?? 'Africa') === part ? [i] : []));
  for (const year of AT) {
    const row = known.get(`${part} ${year}`);
    if (!row) throw new Error(`Nothing for ${part} in ${year}.`);
    const digit = (
      i: number,
      way: 'farming' | 'shifting' | 'herding' | 'cities' | 'foraging',
      of: readonly number[],
    ) => yearly(ways.at, ways.regions[i][way], year, of);
    const plough = mine.map((i) => sum(i, MOST));
    const graze = mine.map((i) => sum(i, GRAZED));
    const fields = fill(
      row[CROPS]! / 100,
      plough,
      mine.map((i) => digit(i, 'farming', LAND.farming) + digit(i, 'shifting', LAND.shifting) / 3),
    );
    // the ways of living end in 1850, and by 1900 there were ranches in places that had none
    const grazing = fill(
      row[GRAZING]! / 100,
      graze,
      mine.map((i) => digit(i, 'herding', LAND.herding) + (year > 1850 ? 0.02 : 0)),
    );
    const live = mine.map(
      (i, k) =>
        fields[k]! * plough[k]! + HERD * grazing[k]! * graze[k]! + digit(i, 'foraging', FULL) * sum(i, WILD),
    );
    const each = row[PEOPLE]! / (live.reduce((a, b) => a + b, 0) || 1);
    const towns = mine.map((i) => digit(i, 'cities', [0, 0.1, 1]) + (year > 1850 ? 0.1 : 0));
    const all = live.reduce((a, l, k) => a + l * towns[k]!, 0);
    const urban = all ? row[URBAN]! / each / all : 0;
    mine.forEach((i, k) => {
      const r = regions[i]!;
      r.fields.push(round(fields[k]!));
      r.grazing.push(round(grazing[k]!));
      r.people.push(round(each));
      r.town.push(round(Math.min(0.95, urban * towns[k]!)));
    });
  }
}
writeFileSync(
  new URL('packages/nature/src/data/totals.json', root),
  `{"source":"hyde-2017","at":${JSON.stringify(AT)},"regions":[\n${regions.map((r) => JSON.stringify(r)).join(',\n')}\n]}\n`,
);
