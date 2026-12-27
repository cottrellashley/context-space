import type { Step } from '@hkp/depths';
import type { LonLat, Nature } from '@hkp/grow';
import { type Kind, type Setting, settingAt, wholeEarth, zoneAt } from '@hkp/nature';
import type { models } from './models.ts';
import type { Leaf, Scene } from './setting.ts';

/**
 * What grew and lived everywhere on the Earth, from the tables of `@hkp/nature`. They are large, so they come by themselves
 * once the page is there. Places are told by where they are today, however long ago the date is.
 */
const HERE: LonLat = [-75.15, 39.95];
/** The Delaware is known as far as the tables go. Beyond that it runs on roughly, so that it does not end in a field. */
const [ABOVE, BELOW]: readonly (readonly LonLat[])[] = [
  [
    [-74.73, 40.24],
    [-74.8, 40.13],
  ],
  [
    [-75.55, 39.66],
    [-75.5, 39.4],
  ],
];

export type Drawn = keyof typeof models | 'house';
/** How each kind is drawn. What there is no shape for yet is left out, and so is what is too small to be made out. */
export interface Look {
  readonly shape: Drawn;
  readonly colour: string;
  /** Metres in a second for what walks, and when it does. */
  readonly pace?: number;
  readonly awake?: Kind['awake'];
  /** How many keep together. */
  readonly together?: Kind['together'];
  /** The months in which it is in leaf. */
  readonly months?: readonly number[];
}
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
const SHAPES: Partial<Record<Kind['shape'], Drawn>> = {
  ...{ broadleaf: 'broadleaf', conifer: 'conifer', palm: 'palm', 'tree-fern': 'fern', fern: 'fern' },
  ...{ grass: 'grass', reed: 'grass', herb: 'herb', house: 'house', person: 'person' },
};
function shapeOf(k: Kind): Drawn | undefined {
  if (k.shape === 'shrub') return k.high[1] > 0.7 ? 'broadleaf' : 'herb';
  const beast = k.shape === 'four-legs' || k.shape === 'two-legs';
  if (!beast) return SHAPES[k.shape];
  if (k.high[1] < 0.4) return undefined;
  return k.shape === 'two-legs'
    ? 'strider'
    : k.made[0] === 'fur' || k.made[0] === 'wool'
      ? 'beast'
      : 'saurian';
}

/** The same line with fewer points, none of them further than `off` metres from where it ran. */
function plainer(line: readonly LonLat[], off: number): readonly LonLat[] {
  const [a, b] = [line[0]!, line[line.length - 1]!];
  const [kx, ky] = [111_320 * Math.cos((HERE[1] * Math.PI) / 180), 111_320];
  const [dx, dy] = [(b[0] - a[0]) * kx, (b[1] - a[1]) * ky];
  let [far, at] = [off, -1];
  for (let i = 1; i < line.length - 1; i++) {
    const [x, y] = [(line[i]![0] - a[0]) * kx, (line[i]![1] - a[1]) * ky];
    const u = Math.min(1, Math.max(0, (x * dx + y * dy) / Math.max(dx * dx + dy * dy, 1)));
    const d = Math.hypot(x - dx * u, y - dy * u);
    if (d > far) [far, at] = [d, i];
  }
  if (at < 0) return [a, b];
  return [...plainer(line.slice(0, at + 1), off).slice(0, -1), ...plainer(line.slice(at), off)];
}
/** How far the nearest point of a line is from the town, in metres. What is far off can be drawn with less care. */
const near = (line: readonly LonLat[]): number =>
  111_320 * Math.min(...line.map((p) => Math.hypot((p[0] - HERE[0]) * 0.77, p[1] - HERE[1])));
const lengthened = (id: string, along: readonly LonLat[]): readonly LonLat[] =>
  id === 'delaware-river-1'
    ? [...ABOVE!, ...along]
    : id === 'delaware-river-4'
      ? [...along, ...BELOW!]
      : along;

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
  readonly nature: Nature;
  readonly looks: Readonly<Record<string, Look>>;
  /** What a place was like in a year. */
  scene(lon: number, lat: number, year: number): (Scene & { readonly best: number }) | undefined;
  /** What the ground of a part of the land is made of, by the setting and how many parts of it come after this one. */
  under(setting: string, left: number): string | undefined;
  /** What everything is made of, one size after another. */
  readonly steps: readonly Step[];
  /** Whether there is land today. */
  dry(lon: number, lat: number): boolean;
}
export async function gather(): Promise<Found> {
  const [settings, kinds, zones, steps, coasts] = await Promise.all([
    import('@hkp/nature/settings.json'),
    import('@hkp/nature/kinds.json'),
    import('@hkp/nature/zones.json'),
    import('@hkp/nature/steps.json'),
    // the same coasts as on the globe
    import('../../../../packages/assets/src/earth/data/today.json'),
  ]);
  // what the tables say is checked where they are written, by tools/nature/check.ts
  const all = {
    settings: settings.default as unknown as readonly Setting[],
    kinds: kinds.default as unknown as readonly Kind[],
    zones: zones.default,
  };
  const looks: Record<string, Look> = {};
  for (const k of all.kinds) {
    const shape = shapeOf(k);
    if (!shape) continue;
    looks[k.id] = {
      ...{ shape, colour: k.colours[0]! },
      ...(k.moves && { pace: k.moves, awake: k.awake, together: k.together }),
      ...(k.months && (shape === 'broadleaf' || k.id === 'siberian-larch') && { months: k.months }),
    };
  }
  const drawn = {
    ...all,
    settings: all.settings.map((s) => ({
      ...s,
      lines: (s.lines ?? []).map((l) => ({
        ...l,
        along: plainer(lengthened(l.id, l.along), 45 + 0.012 * near(l.along)),
      })),
      patches: s.patches.map((p) => ({ ...p, holds: p.holds.filter((h) => looks[h.kind]) })),
    })),
  };
  const byName = new Map(all.kinds.map((k) => [k.id, k]));
  return {
    nature: wholeEarth(drawn, coasts.default),
    looks,
    scene: (lon, lat, year) => {
      const found = settingAt(all, { lon, lat, year: Math.min(year, 2025) });
      if (!found) return undefined;
      const { setting: s } = found;
      const leaf = leafOf(s, byName);
      return {
        ...{ id: s.id, name: s.name, best: s.best },
        say: `${s.say} What stands here is an example.`,
        worked: s.patches.some((p) => p.cover === 'field'),
        trees: !!leaf?.tree,
        snow: SNOW[s.id] ?? 0,
        ...(leaf && { leaf: leaf.leaf }),
      };
    },
    // a setting is grown for each part of the map, under its own name with a number after it
    under: (setting, left) =>
      all.settings.find((s) => s.id === setting.split('/')[0])?.patches.at(-1 - left)?.ground,
    steps: steps.default as unknown as readonly Step[],
    dry: (lon, lat) => zoneAt(all.zones, lon, lat) !== undefined,
  };
}
