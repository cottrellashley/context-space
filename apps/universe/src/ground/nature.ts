import type { Step } from '@hkp/depths';
import { type Hand, handOf, type Nature } from '@hkp/grow';
import { drawnKinds, type Kind, peopled, type Setting, settingAt, wholeEarth, zoneAt } from '@hkp/nature';
import stepsFile from '@hkp/nature/steps.json?url';
import type { Leaf, Scene } from './setting.ts';
import { drawn, fromFile, type Look, type Looks, read } from './tables.ts';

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
function leafOf(s: Setting, kinds: ReadonlyMap<string, Kind>): { leaf: Leaf; tree: boolean } | undefined {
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
        tree,
      };
    }
  return undefined;
}

export interface Found {
  /** The kinds, and those settings that are round one spot. Only the workers know all of them. */
  readonly nature: Nature;
  readonly looks: Looks;
  readonly kinds: ReadonlyMap<string, Kind>;
  readonly hands: readonly Hand[];
  /** What a place was like in a year. */
  scene(lon: number, lat: number, year: number): (Scene & { readonly best: number }) | undefined;
  /** What everything is made of, one size after another. */
  readonly steps: readonly Step[];
  /** Whether there is land today. */
  dry(lon: number, lat: number): boolean;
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
  const [all, steps] = await Promise.all([read(), fromFile<readonly Step[]>(stepsFile)]);
  const round = drawn(all).settings.filter((s) => 'at' in s.where || 'box' in s.where);
  const byName = new Map(all.kinds.map((k) => [k.id, k]));
  return {
    nature: { settings: wholeEarth({ ...all, settings: round }).settings, kinds: drawnKinds(all) },
    looks: all.looks,
    kinds: byName,
    hands,
    scene: (lon, lat, year) => {
      const spot = { lon, lat, year: Math.min(year, 2025) };
      const wild = settingAt(all, spot);
      if (!wild) return undefined;
      const { setting: s } = peopled(all.people, wild, spot);
      const leaf = leafOf(s, byName);
      return {
        ...{ id: s.id, name: s.name, best: s.best },
        say: `${s.say} What stands here is an example.`,
        worked: s.patches.some((p) => p.cover === 'field'),
        trees: !!leaf?.tree,
        snow: SNOW[wild.setting.id] ?? 0,
        ...(leaf && { leaf: leaf.leaf }),
      };
    },
    steps,
    dry: (lon, lat) => zoneAt(all.zones, lon, lat) !== undefined,
  };
}
