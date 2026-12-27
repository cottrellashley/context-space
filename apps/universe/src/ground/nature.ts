import type { Step } from '@hkp/depths';
import { type Hand, handOf, type Nature, townFinder } from '@hkp/grow';
import {
  type Ages,
  cityIn,
  drawnKinds,
  dropOf,
  type Kind,
  landThen,
  OLDER,
  peopled,
  type Setting,
  settingAt,
  townsOf,
  wholeEarth,
  zoneAt,
} from '@hkp/nature';
import stepsFile from '@hkp/nature/steps.json?url';
import { EXAMPLE, type Leaf, type Scene } from './setting.ts';
import {
  cityList,
  drawn,
  fromFile,
  type Look,
  type Looks,
  lakeNames,
  older,
  read,
  shoreIn,
  shoreMap,
} from './tables.ts';
import { type Shore, toldOf, Waters } from './waters.ts';

export type { Look };

/** How much snow lies on a kind of country in the middle of winter. */
const SNOW: Readonly<Record<string, number>> = {
  ...{
    'zone-taiga': 1,
    'zone-tundra': 1,
    'mammoth-steppe': 0.8,
    'ice-age-far-north': 1,
    'carboniferous-ice': 1,
  },
  ...{
    'zone-conifer-forest': 0.7,
    'zone-steppe': 0.6,
    'zone-mountain-grass': 0.7,
    'zone-mixed-forest': 0.55,
  },
  ...{ 'delaware-valley-colonial': 0.6, 'philadelphia-town': 0.6, 'ice-age-warm-middle': 0.4 },
};
/** What has leaves that one can go into, the best first. */
const LEAFY: readonly Kind['shape'][] = ['broadleaf', 'shrub', 'herb', 'palm', 'fern', 'tree-fern'];
/** The leaf that is come to: of what there is most of, in the largest part of the land that has any. */
function leafOf(s: Setting, kinds: ReadonlyMap<string, Kind>): { leaf: Leaf; tree?: string } | undefined {
  for (const shape of LEAFY)
    for (const p of [...s.patches].sort((a, b) => b.share - a.share)) {
      const [most] = p.holds
        .filter((h) => kinds.get(h.kind)?.shape === shape && /leaf/.test(kinds.get(h.kind)!.made[0] ?? ''))
        .sort((a, b) => b.many[1] - a.many[1]);
      if (!most) continue;
      const k = kinds.get(most.kind)!;
      const lobes = /oak/.test(k.id) ? 4 : /maple|plane|sycamore/.test(k.id) ? 2 : 0;
      const tree = shape === 'broadleaf';
      return {
        leaf: {
          name: 'A leaf',
          say: `${k.name[0]!.toUpperCase()}${k.name.slice(1)}. ${k.say}`,
          long: tree ? 0.15 : 0.08,
          lobes,
        },
        ...(tree && { tree: k.id }),
      };
    }
  return undefined;
}

/** A city, with how many lived in it as far as anybody has been able to count. */
export function told(
  { name, people }: { readonly name: string; readonly people: number },
  year: number,
): Pick<Scene, 'name' | 'say'> {
  const to = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(people, 1))) - 1);
  const many = (Math.round(people / to) * to).toLocaleString('en-GB');
  const count = people < 100 ? '' : `Perhaps ${many} people ${year < 2000 ? 'lived' : 'live'} here. `;
  return { name, say: `${count}${EXAMPLE}` };
}

export interface Found {
  /** The kinds, and those settings that are round one spot. Only the workers know all of them. */
  readonly nature: Nature;
  readonly looks: Looks;
  readonly kinds: ReadonlyMap<string, Kind>;
  readonly hands: readonly Hand[];
  /** What a place was like in a year. If it has been grown there, `id` says as what. */
  scene(lon: number, lat: number, year: number, id?: string): Scene | undefined;
  /** Whether a place that somebody is at is land, sea or a lake, once that has been read. Before the ice ages it is not known. */
  shore(lon: number, lat: number, year: number): Shore | undefined;
  /** Every kind that was at a place in a year, whether or not it is drawn on the ground there, with how it looks. */
  held(
    lon: number,
    lat: number,
    year: number,
  ): readonly { readonly kind: Kind; readonly look: Look | undefined }[];
  /** What everything is made of, one size after another. */
  readonly steps: readonly Step[];
  /** Whether there was land in a year, and for older times also all round it, as far as that is known yet. */
  dry(lon: number, lat: number, year: number): boolean;
  /** Whether it has been read yet where the land lay in a year. */
  has(year: number): boolean;
}
/** Places are told by where they are today, however long ago the date is. */
export async function gather(): Promise<Found> {
  // two workers are enough for a phone, and more would take the time of the page
  const hands =
    typeof Worker === 'undefined'
      ? []
      : [0, 1].map(() =>
          handOf(undefined, new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })),
        );
  const [all, steps, map, named, cities] = await Promise.all([
    read(),
    fromFile<readonly Step[]>(stepsFile),
    shoreMap(),
    lakeNames(),
    cityList(),
  ]);
  const townHere = townFinder(townsOf(cities));
  /** The town of a spot, or the one that begins within a kilometre of it, which still fills the view from there. */
  const townAt = (lon: number, lat: number, year: number): number | undefined => {
    const [north, east] = [1 / 111.32, 1 / 111.32 / Math.max(0.05, Math.cos((lat * Math.PI) / 180))];
    for (const [e, n] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ] as const) {
      const town = townHere([lon + e * east, lat + n * north], year);
      if (town !== undefined) return town;
    }
    return undefined;
  };
  const waters = new Waters(map, named, shoreIn);
  const shore = (lon: number, lat: number, year: number): Shore | undefined =>
    year > OLDER ? waters.at(lon, lat, year, true) : undefined;
  const round = drawn(all).settings.filter((s) => 'at' in s.where || 'box' in s.where);
  const byName = new Map(all.kinds.map((k) => [k.id, k]));
  let ages: Ages | undefined;
  let asked = false;
  /** What a spot was before the ice ages. The maps are asked for the first time that somebody wants to know. */
  const then = (lon: number, lat: number, year: number): ReturnType<typeof landThen> => {
    if (year > OLDER) return undefined;
    if (!asked) {
      asked = true;
      older().then(
        (read) => {
          ages = read;
        },
        () => {},
      );
    }
    return ages && landThen(ages, lon, lat, -year);
  };
  return {
    nature: { settings: wholeEarth({ ...all, settings: round }).settings, kinds: drawnKinds(all) },
    looks: all.looks,
    kinds: byName,
    hands,
    scene: (lon, lat, year, id) => {
      const [map, today] = [then(lon, lat, year), shore(lon, lat, year)];
      const spot = {
        ...{ lon, lat, year: Math.min(year, 2025), as: id?.split('/')[0] },
        ...(today && { land: today.is !== 'sea' }),
        ...(map && { land: map.kind === 'land', laid: (map.north[0] + map.north[1]) / 2 }),
      };
      const wild = settingAt(all, spot);
      if (!wild) return undefined;
      const { setting: s } = peopled(all.people, wild, spot);
      const round = {
        worked: s.patches.some((p) => p.cover === 'field'),
        snow: SNOW[wild.setting.id] ?? 0,
      };
      // the land round a lake is as it would be without it
      if (today?.is === 'lake')
        return { id: 'lake', ...toldOf(today), ...round, trees: false, water: dropOf(today.lake) };
      const leaf = leafOf(s, byName);
      // a setting that was written for one spot has its own words for its town
      const town =
        today?.is === 'land' && 'zone' in s.where ? townAt(lon, lat, Math.min(year, 2025)) : undefined;
      return {
        ...(town === undefined
          ? { name: s.name, say: `${s.say} ${EXAMPLE}` }
          : told(cityIn(cities, town, year), year)),
        id: s.id,
        ...round,
        trees: !!leaf?.tree,
        water: /(^|-)sea(-|$)/.test(s.id) ? 'sea-water' : 'water',
        ...(leaf && { leaf: leaf.leaf }),
        ...(leaf?.tree && { tree: leaf.tree }),
      };
    },
    shore,
    held: (lon, lat, year) => {
      const spot = { lon, lat, year: Math.min(year, 2025), land: true };
      const map = then(lon, lat, year);
      const wild = settingAt(all, { ...spot, ...(map && { laid: (map.north[0] + map.north[1]) / 2 }) });
      const { patches } = wild ? peopled(all.people, wild, spot).setting : { patches: [] };
      const names = new Set(patches.flatMap((p) => p.holds.map((h) => h.kind)));
      return [...names].flatMap((id) => {
        const kind = byName.get(id);
        return kind ? { kind, look: all.looks[id] } : [];
      });
    },
    steps,
    has: (year) => year > OLDER || !!ages,
    dry: (lon, lat, year) => {
      const dry = (x: number, y: number): boolean => (then(x, y, year)?.kind ?? 'land') === 'land';
      if (year > OLDER) {
        // whoever looks for land asks all round, so nothing is sent for here
        const today = waters.at(lon, lat, year);
        return today ? today.is === 'land' : zoneAt(all.zones, lon, lat) !== undefined;
      }
      // the coast winds by up to a third of a cell of that map
      return dry(lon, lat) && [-1, 1].every((d) => dry(lon + d, lat) && dry(lon, lat + d));
    },
  };
}
