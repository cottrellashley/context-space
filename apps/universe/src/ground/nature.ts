import type { LonLat, Nature } from '@hkp/grow';
import { type Kind, rulesFor, type Setting, settingAt } from '@hkp/nature';
import type { models } from './models.ts';

/**
 * What grew and lived round Philadelphia, from the tables of `@hkp/nature`. They are large, so they come by themselves
 * once the page is there. Places are told by where they are today, also 66 million years ago.
 */
const HERE: LonLat = [-75.15, 39.95];
/** The settings that are asked for. All but the town go on outside of their circle, so that the view from far up does not end. */
const WANTED = [
  { year: 1752, lon: HERE[0], lat: HERE[1], alone: true },
  { year: 1752, lon: -75.4, lat: 40.05 },
  { year: -66_100_000, lon: HERE[0], lat: HERE[1] },
  { year: -66_049_000, lon: HERE[0], lat: HERE[1] },
] as const;
const ROUND = 150_000;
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
}
const SHAPES: Partial<Record<Kind['shape'], Drawn>> = {
  ...{ broadleaf: 'broadleaf', conifer: 'conifer', palm: 'palm', 'tree-fern': 'fern', fern: 'fern' },
  ...{ grass: 'grass', reed: 'grass', herb: 'herb', house: 'house', fence: 'fence', person: 'person' },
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

export interface Found {
  readonly nature: Nature;
  readonly looks: Readonly<Record<string, Look>>;
  /** For each setting, the date that it was written for. */
  readonly best: ReadonlyMap<string, number>;
}
export async function gather(): Promise<Found> {
  const [settings, kinds, zones] = await Promise.all([
    import('@hkp/nature/settings.json'),
    import('@hkp/nature/kinds.json'),
    import('@hkp/nature/zones.json'),
  ]);
  // what the tables say is checked where they are written, by tools/nature/check.ts
  const tables = {
    settings: settings.default as unknown as readonly Setting[],
    kinds: kinds.default as unknown as readonly Kind[],
    zones: zones.default,
  };
  const looks: Record<string, Look> = {};
  for (const k of tables.kinds) {
    const shape = shapeOf(k);
    if (shape) looks[k.id] = { shape, colour: k.colours[0]! };
  }
  const best = new Map<string, number>();
  const parts = WANTED.flatMap((spot) => {
    const found = settingAt(tables, spot);
    if (!found) return [];
    const setting: Setting = {
      ...found.setting,
      lines: (found.setting.lines ?? []).map((l) => ({
        ...l,
        along: plainer(lengthened(l.id, l.along), 45 + 0.012 * near(l.along)),
      })),
      patches: found.setting.patches.map((p) => ({ ...p, holds: p.holds.filter((h) => looks[h.kind]) })),
    };
    const { where } = setting;
    // its shares hold for its own circle. Outside, what lies by the water would all be drawn to the few rivers that are known
    const outer: readonly Setting[] =
      'alone' in spot || !('at' in where)
        ? []
        : [
            {
              ...setting,
              id: `${setting.id}-round`,
              where: { at: where.at, within: ROUND },
              patches: setting.patches.map((p) => ({ ...p, lies: p.lies === 'water' ? 'any' : p.lies })),
            },
          ];
    return [setting, ...outer].map((one): Nature => {
      best.set(one.id, one.best);
      return rulesFor(tables, { ...found, setting: one });
    });
  });
  return {
    nature: {
      kinds: Object.assign({}, ...parts.map((p) => p.kinds)),
      settings: parts.flatMap((p) => p.settings),
    },
    looks,
    best,
  };
}
