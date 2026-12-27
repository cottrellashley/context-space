import { clamp } from '@hkp/engine';

/** Metres from the spot: east, and south. */
export type Flat = readonly [east: number, south: number];

/** A plant or a tree that may stand somewhere. Heights and widths are in metres. */
export interface Growth {
  readonly shape: 'broadleaf' | 'conifer' | 'palm' | 'fern' | 'herb' | 'grass';
  readonly name: string;
  readonly tall: readonly [number, number];
  readonly wide: number;
  /** Its share among those of its size. */
  readonly share: number;
  readonly green: number;
}
/** How a place was at a date. What is not known of the very spot is what is likely there, and `say` tells so. */
export interface Setting {
  readonly id: string;
  /** From when until when it may be used, in years before 2026. */
  readonly when: readonly [from: number, until: number];
  readonly name: string;
  readonly say: string;
  readonly ground: string;
  /** How high the hills are, and how far apart. */
  readonly relief: readonly [high: number, wide: number];
  readonly rivers: readonly { readonly line: readonly Flat[]; readonly wide: number }[];
  /** How much of the open country is wood, from 0 to 1. */
  readonly wood: number;
  readonly fields: number;
  readonly town?: {
    readonly west: number;
    readonly east: number;
    readonly north: number;
    readonly south: number;
  };
  readonly trees: readonly Growth[];
  readonly under: readonly Growth[];
  readonly leaf: {
    readonly name: string;
    readonly say: string;
    readonly long: number;
    readonly lobes: number;
  };
}

/** Where the first descent goes: the edge of Philadelphia, where Franklin flew his kite. */
export const SPOT = { lon: -75.156, lat: 39.951 } as const;

const DELAWARE: readonly Flat[] = [
  [33000, -27700],
  [25200, -15400],
  [9000, -11000],
  [5200, -6500],
  [3300, -3200],
  [2300, -900],
  [2050, 900],
  [2000, 3000],
  [900, 5600],
  [-3500, 7600],
  [-9000, 9200],
  [-20500, 16000],
  [-29400, 24600],
  [-34500, 33500],
  [-29400, 61000],
];
const SCHUYLKILL: readonly Flat[] = [
  [-16500, -17700],
  [-6500, -9000],
  [-4200, -5200],
  [-2300, -2500],
  [-2250, -300],
  [-2900, 1500],
  [-3900, 3300],
  [-3300, 7200],
];
/** Settings of our own, until better ones come from the records of the place. */
export const settings: readonly Setting[] = [
  {
    id: 'philadelphia-1752',
    when: [326, 246],
    name: 'The edge of Philadelphia',
    say: 'Fields, woods and brick houses, as they might have stood here. Only the rivers and the town are from maps.',
    ground: 'A pasture at the edge of the wood',
    relief: [16, 2600],
    rivers: [
      { line: DELAWARE, wide: 820 },
      { line: SCHUYLKILL, wide: 130 },
    ],
    wood: 0.42,
    fields: 0.75,
    town: { west: 520, east: 1560, north: -1100, south: 900 },
    trees: [
      { shape: 'broadleaf', name: 'White oak', tall: [17, 27], wide: 15, share: 5, green: 0.75 },
      { shape: 'broadleaf', name: 'Tulip tree', tall: [24, 36], wide: 12, share: 3, green: 0.95 },
      { shape: 'broadleaf', name: 'Chestnut', tall: [18, 28], wide: 14, share: 3, green: 0.85 },
      { shape: 'conifer', name: 'Hemlock', tall: [15, 26], wide: 8, share: 1, green: 1 },
    ],
    under: [
      { shape: 'grass', name: 'Grass', tall: [0.15, 0.5], wide: 0.4, share: 12, green: 0.9 },
      { shape: 'herb', name: 'Clover', tall: [0.1, 0.3], wide: 0.35, share: 3, green: 1 },
      { shape: 'fern', name: 'Fern', tall: [0.4, 0.8], wide: 0.9, share: 2, green: 1 },
    ],
    leaf: {
      name: 'A leaf of a white oak',
      say: 'It turns light, water and air into sugar.',
      long: 0.15,
      lobes: 4,
    },
  },
  {
    id: 'philadelphia-66',
    when: [6.8e7, 6.602e7],
    name: 'A warm coast',
    say: 'Long before people. No one has found what grew on this very spot, so this is what grew nearby. Where the shore lay is a guess.',
    ground: 'A clearing in a warm, wet wood',
    relief: [9, 1900],
    rivers: [
      {
        line: [
          [-9000, -7000],
          [-3600, -3600],
          [-1100, -1500],
          [420, -900],
          [700, 200],
          [260, 1200],
          [1500, 2400],
          [4200, 3600],
          [9000, 6400],
        ],
        wide: 150,
      },
      {
        line: [
          [60000, -52000],
          [26000, -9000],
          [15000, 12000],
          [2000, 38000],
          [-40000, 70000],
        ],
        wide: 22000,
      },
    ],
    wood: 0.86,
    fields: 0,
    trees: [
      {
        shape: 'broadleaf',
        name: 'Relative of the plane tree',
        tall: [14, 24],
        wide: 12,
        share: 4,
        green: 0.9,
      },
      { shape: 'conifer', name: 'Relative of the redwood', tall: [24, 42], wide: 9, share: 3, green: 1 },
      { shape: 'palm', name: 'Palm', tall: [6, 14], wide: 6, share: 2, green: 1 },
      { shape: 'broadleaf', name: 'Relative of the magnolia', tall: [9, 16], wide: 9, share: 3, green: 1 },
    ],
    under: [
      { shape: 'fern', name: 'Fern', tall: [0.5, 1.4], wide: 1.4, share: 7, green: 1 },
      { shape: 'herb', name: 'Low flowering plant', tall: [0.15, 0.5], wide: 0.5, share: 4, green: 0.9 },
    ],
    leaf: {
      name: 'A leaf of a relative of the magnolia',
      say: 'Trees with flowers were already common. A leaf then worked as a leaf does now.',
      long: 0.16,
      lobes: 0,
    },
  },
];
/** The setting for a date. Between those that are known the nearest one stands in, by powers of ten. */
export function settingAt(ago: number): Setting {
  const l = (t: number): number => Math.log10(Math.max(t, 1));
  const off = (s: Setting): number => Math.max(0, l(ago) - l(s.when[0]), l(s.when[1]) - l(ago));
  return [...settings].sort((a, b) => off(a) - off(b))[0]!;
}
/** Whether what is drawn is meant for this date, or only the nearest that there is. */
export const meant = (s: Setting, ago: number): boolean => ago <= s.when[0] && ago >= s.when[1];

// ---- chance that is always the same for the same place
export function chance(x: number, y: number, k: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(k | 0, 2147483647 - 58)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
/** From -1 to 1, and smooth. */
export function wave(x: number, y: number, k: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j];
  const [s, t] = [u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10)];
  const a = chance(i, j, k) * (1 - s) + chance(i + 1, j, k) * s;
  const b = chance(i, j + 1, k) * (1 - s) + chance(i + 1, j + 1, k) * s;
  return (a * (1 - t) + b * t) * 2 - 1;
}
function toLine([x, z]: Flat, line: readonly Flat[]): number {
  let least = 1e12;
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const u = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz));
    least = Math.min(least, (x - a[0] - dx * u) ** 2 + (z - a[1] - dz * u) ** 2);
  }
  return Math.sqrt(least);
}
/** How far it is to the nearest bank. Less than nothing is in the water. */
export function toWater(s: Setting, x: number, z: number): number {
  // the banks wind a little more than the line that is written down
  const k = clamp(Math.hypot(x, z) / 900);
  const [wx, wz] = [x + 130 * k * wave(x / 700, z / 700, 5), z + 130 * k * wave(x / 700, z / 700, 6)];
  return Math.min(...s.rivers.map((r) => toLine([wx, wz], r.line) - r.wide / 2));
}
export interface Cover {
  readonly wood: number;
  readonly field: number;
  readonly town: number;
  readonly water: number;
}
const step = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
/** The size of a field, in metres. */
export const FIELD: Flat = [170, 120];
/** Where one of its corners is, so that no fence crosses the spot. */
export const CORNER: Flat = [-66, -84];
export function coverAt(s: Setting, x: number, z: number, bank = toWater(s, x, z)): Cover {
  const water = step(3, -3, bank);
  const t = s.town;
  const town = t
    ? step(t.west - 30, t.west + 10, x) *
      step(t.east + 60, t.east, x) *
      step(t.north - 40, t.north, z) *
      step(t.south + 40, t.south, z) *
      step(8, 20, bank)
    : 0;
  // the spot itself is a clearing with the wood on its north side
  const near = Math.hypot(x, z + 10);
  const open = step(170, 70, Math.hypot(x * 0.8, z - 40)) * 1.4;
  const w = 0.5 + 0.5 * wave(x / 620, z / 620, 11) + 0.22 * wave(x / 170, z / 170, 12) - open;
  const wood =
    step(1 - s.wood - 0.05, 1 - s.wood + 0.05, w * 0.8 + 0.1) * (1 - water) * (1 - town) * step(2, 9, near);
  const [i, j] = [Math.floor((x - CORNER[0]) / FIELD[0]), Math.floor((z - CORNER[1]) / FIELD[1])];
  const field =
    (chance(i, j, 21) < s.fields ? 1 : 0) * (1 - wood) * (1 - water) * (1 - town) * step(60, 120, near);
  return { wood, field, town, water };
}
/** How high the ground is above the water, with only the hills that are wider than `least`. */
export function heightAt(s: Setting, x: number, z: number, least = 0, bank = toWater(s, x, z)): number {
  const [high, wide] = s.relief;
  let h = 0;
  let [l, a] = [wide, high];
  for (let k = 0; k < 13 && l > least; k++) {
    h += a * wave(x / l + k * 17.3, z / l - k * 9.1, 31 + k) * step(least, least * 2, l);
    l /= 2.13;
    a /= k < 4 ? 2.3 : 2.05;
  }
  const dry = Math.max(0.6, high * 0.75 + h) * step(0, 420, bank) + step(-2, 14, bank) * 1.6;
  return bank < 0 ? -1.2 * step(0, -12, bank) : dry;
}
