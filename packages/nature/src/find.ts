import type { Cover, Holds, Kind, Ocean, Realm, Setting, Where, Zone } from './types.ts';

/** Where the kinds of country lie. See tools/nature/zones.py for how a row is written. */
export interface Zones {
  readonly cell: number;
  readonly zones: readonly string[];
  readonly realms: readonly string[];
  readonly rows: readonly (readonly number[])[];
}
export interface Tables {
  readonly settings: readonly Setting[];
  readonly kinds: readonly Kind[];
  readonly zones: Zones;
}
export interface Spot {
  readonly lon: number;
  readonly lat: number;
  readonly year: number;
  /** How far north it lay at the time, where the ground has drifted since. */
  readonly laid?: number;
  /** Whether it was land. Without it, today's map says so. */
  readonly land?: boolean;
  /** The setting that it is known to belong to, where that has been settled already. */
  readonly as?: string | undefined;
}
export interface Found {
  /** With only what lived in this part of the world at this date, and the months of this half of the Earth. */
  readonly setting: Setting;
  readonly zone?: Zone;
  readonly realm?: Realm;
}

const KM = 111_320;
/** How far a spot is from the middle of a circle, in metres, on the round Earth. */
function apart(a: readonly [number, number], b: readonly [number, number]): number {
  const r = Math.PI / 180;
  const s =
    Math.sin(((b[1] - a[1]) * r) / 2) ** 2 +
    Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(((b[0] - a[0]) * r) / 2) ** 2;
  return ((2 * KM) / r) * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** What grows at a spot today, or nothing where there is sea. */
export function zoneAt(z: Zones, lon: number, lat: number): { zone: Zone; realm: Realm } | undefined {
  const row = z.rows[Math.min(z.rows.length - 1, Math.max(0, Math.floor((90 - lat) / z.cell)))]!;
  let left = Math.floor(((((lon + 180) % 360) + 360) % 360) / z.cell);
  for (let i = 0; i < row.length; i += 2) {
    left -= row[i + 1]!;
    if (left >= 0) continue;
    const code = row[i]!;
    if (!code) return undefined;
    return { zone: z.zones[Math.floor(code / 10)] as Zone, realm: z.realms[code % 10] as Realm };
  }
  return undefined;
}

/** The same for a spot that is on land although the map has the sea there: what grows nearest to it, up to so many cells away. */
function zoneNear(z: Zones, lon: number, lat: number, most = 8): ReturnType<typeof zoneAt> {
  for (let r = 0; r <= most; r++)
    for (let k = 0; k < Math.max(1, r * 8); k++) {
      const a = (k / Math.max(1, r * 8)) * 2 * Math.PI;
      const flat = Math.max(0.1, Math.cos((lat * Math.PI) / 180));
      const found = zoneAt(z, lon + (r * z.cell * Math.cos(a)) / flat, lat + r * z.cell * Math.sin(a));
      if (found) return found;
    }
  return undefined;
}

/** Which ocean a spot at sea is in, roughly. Central America is taken as a straight line. */
export function oceanAt(lon: number, lat: number): Ocean {
  const west = lat > 9 ? (lat < 18 ? -98 + ((18 - lat) * 20) / 9 : -98) : -70;
  if (lon > west && lon < (lat > 30 ? 42 : 20)) return 'atlantic';
  if (lon >= 20 && lon < (lat < -10 ? 147 : 100) && lat < 30) return 'indian-ocean';
  return 'pacific-ocean';
}

/** How large a place a setting is for, in square metres, so that the smallest can be taken. Nothing if it is not for here. */
function room(w: Where, s: Spot, land: boolean, zone: Zone | undefined): number | undefined {
  if ('at' in w) return apart(w.at, [s.lon, s.lat]) <= w.within ? Math.PI * w.within ** 2 : undefined;
  if ('box' in w) {
    const [west, south, east, north] = w.box;
    if (s.lon < west || s.lon > east || s.lat < south || s.lat > north) return undefined;
    return (east - west) * (north - south) * KM * KM * Math.cos((s.lat * Math.PI) / 180);
  }
  if ('zone' in w) return land && w.zone === zone ? 1e14 : undefined;
  if ('belt' in w) {
    const off = Math.abs(s.laid ?? s.lat);
    return (w.on === 'land') === land && off >= w.belt[0] && off <= w.belt[1] ? 2e14 : undefined;
  }
  return (w.everywhere === 'land') === land ? 5e14 : undefined;
}

/** What there was at a spot at a date: the smallest setting that fits. */
export function settingAt(t: Tables, s: Spot): Found | undefined {
  const mapped = zoneAt(t.zones, s.lon, s.lat);
  // in our time somebody can know better than the map whether there is land, and long ago today's map says nothing about it
  const better = s.laid === undefined && s.land !== undefined;
  const here = !better ? mapped : s.land ? (mapped ?? zoneNear(t.zones, s.lon, s.lat)) : undefined;
  const land = s.land ?? here !== undefined;
  let best = s.as ? t.settings.find((one) => one.id === s.as) : undefined;
  let least = best ? 0 : Number.POSITIVE_INFINITY;
  for (const one of t.settings) {
    if (!least) break;
    if (s.year < one.from || s.year >= one.to) continue;
    const r = room(one.where, s, land, here?.zone);
    if (r !== undefined && r < least) [best, least] = [one, r];
  }
  if (!best) return undefined;
  const wide = !('at' in best.where || 'box' in best.where);
  const realm: Realm = here?.realm ?? oceanAt(s.lon, s.lat);
  const half = (s.laid ?? s.lat) < 0 ? 'south' : 'north';
  // the oceans of an older age were not those of today, so nothing is said about them
  const oceans = (h: Holds): boolean => !!h.in?.some((r) => r === 'atlantic' || r.endsWith('-ocean'));
  const lives = (h: Holds): boolean =>
    (!h.in || (!here && !oceans(h)) || h.in.includes(realm)) &&
    (!h.half || h.half === half) &&
    s.year >= (h.from ?? Number.NEGATIVE_INFINITY) &&
    s.year < (h.to ?? Number.POSITIVE_INFINITY);
  // what is written for a whole belt or country has its winter in January
  const turn = (m: readonly number[]): readonly number[] =>
    wide && (s.laid ?? s.lat) < 0 ? [...m.slice(6), ...m.slice(0, 6)] : m;
  return {
    setting: {
      ...best,
      climate: { ...best.climate, heat: turn(best.climate.heat), rain: turn(best.climate.rain) },
      patches: best.patches.map((p) => ({ ...p, holds: p.holds.filter(lives) })),
    },
    ...here,
  };
}

type Looks = 'wood' | 'field' | 'town' | 'water' | 'sand' | 'rock' | 'ice' | 'marsh';
/** What a cover looks like from far off. Open land is none of them, and goes by what its ground is made of. */
const LIKE: Partial<Record<Cover, Looks>> = {
  forest: 'wood',
  swamp: 'wood',
  orchard: 'wood',
  field: 'field',
  town: 'town',
  village: 'town',
  river: 'water',
  sea: 'water',
};
const BARE: Readonly<Record<string, Looks>> = {
  sand: 'sand',
  granite: 'rock',
  schist: 'rock',
  basalt: 'rock',
  lava: 'rock',
  'stone-cobble': 'rock',
  ice: 'ice',
  snow: 'ice',
  'sea-ice': 'ice',
  mud: 'marsh',
};
const looksOf = (cover: Cover, ground: string): Looks | undefined =>
  cover === 'sea' && (ground === 'ice' || ground === 'sea-ice') ? 'ice' : (LIKE[cover] ?? BARE[ground]);
const TREES = new Set(['broadleaf', 'conifer', 'palm', 'tree-fern']);
const BUILT = new Set(['house', 'fence', 'tent']);
export type Pair = readonly [number, number];
/** The middle of a range by even shares, so that one large number does not decide it. */
export const middle = ([a, b]: Pair): number => (a > 0 ? Math.sqrt(a * b) : b / 2);

/** One setting as @hkp/grow has it. */
function grown(s: Setting) {
  const lines = s.lines ?? [];
  const wet = lines.some((l) => LIKE[l.cover] === 'water');
  // a river that is there as a line is not wanted as an area too, and its islands are left out with it
  const drawn = [...(s.areas ?? []).filter((a) => !wet || a.cover === 'town'), ...lines];
  const placed = new Set<Cover>(drawn.map((d) => d.cover));
  // a road or a river that is drawn needs something to be made of, even where chance would put none
  const bare = [...placed].filter((c) => !s.patches.some((p) => p.cover === c));
  const patches = [
    ...bare.map((cover) => ({
      cover,
      share: 0,
      across: [100, 100] as const,
      lies: 'any' as const,
      ground: cover === 'road' ? 'soil' : 'water',
      holds: [],
      plan: undefined,
    })),
    ...s.patches,
  ];
  return {
    id: s.id,
    ...('at' in s.where ? { where: s.where } : {}),
    ...(s.comes ? { comes: s.comes } : {}),
    from: s.from,
    to: s.to,
    relief: s.relief.height,
    known: drawn.map((d) =>
      'rings' in d ? { cover: d.cover, area: d.rings[0]! } : { cover: d.cover, line: d.along, wide: d.wide },
    ),
    patches: patches.map((p) => {
      const like = looksOf(p.cover, p.ground);
      return {
        cover: p.cover,
        ...(like ? { like } : {}),
        made: p.ground,
        share: placed.has(p.cover) ? 0 : p.share,
        wide: middle(p.across),
        // with no water drawn, the low ground is where the wet places are
        lies: p.lies === 'water' && !wet ? ('low' as const) : p.lies,
        holds: p.holds.map((h) => ({
          ...{ kind: h.kind, many: middle(h.many) },
          ...(h.from === undefined ? {} : { from: h.from }),
          ...(h.to === undefined ? {} : { to: h.to }),
        })),
        ...(p.plan && 'streets' in p.plan ? { plan: p.plan } : {}),
      };
    }),
  };
}

type Drawn = ReturnType<typeof draw>;
const draw = (k: Kind) => ({
  high: k.high,
  wide: k.wide,
  life: k.life,
  grows: k.grows,
  ...(k.moves ? { moves: k.moves } : {}),
  ...(BUILT.has(k.shape) ? { built: true } : {}),
  ...(k.form?.plan === 'long' ? { deep: k.form.like === 'pylon-temple' ? 1.3 : 0.5 } : {}),
  // the widest view in which one of them may stand for the rest
  ...(TREES.has(k.shape) ? { across: 4e6 } : k.shape === 'house' ? { across: 6e4 } : {}),
  ...(k.made[0] ? { made: k.made[0] } : {}),
});
const all = new WeakMap<Tables, Record<string, Drawn>>();
/** Every kind as @hkp/grow has it, made once. */
export function drawnKinds(t: Tables): Record<string, Drawn> {
  const had = all.get(t) ?? Object.fromEntries(t.kinds.map((k) => [k.id, draw(k)]));
  all.set(t, had);
  return had;
}

/**
 * The same, in the form that @hkp/grow grows a place from. Water, and any cover whose place is known, stand only where they are
 * known to be, and nothing of them is left to chance. Several, one after the other, let the land change bit by bit between them.
 */
export function rulesFor(t: Tables, found: Found | readonly Found[]) {
  const list = ('setting' in found ? [found] : found).map((f) => f.setting);
  const kinds = drawnKinds(t);
  const held = new Set(list.flatMap((s) => s.patches.flatMap((p) => p.holds.map((h) => h.kind))));
  return {
    settings: list.map(grown),
    kinds: Object.fromEntries([...held].flatMap((id) => (kinds[id] ? [[id, kinds[id]] as const] : []))),
  };
}
