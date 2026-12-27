import type { Way, Zone } from './types.ts';

/**
 * What share of the land each digit of ways.json stands for: the archaeologists' own steps, none, less than 1 in 100, than 1 in
 * 5, and more. They only weigh one region against another, and the totals come from HYDE.
 */
export const LAND: Readonly<Record<Exclude<Way, 'cities' | 'foraging'>, readonly number[]>> = {
  farming: [0, 0.004, 0.07, 0.42],
  shifting: [0, 0.004, 0.07, 0.35],
  herding: [0, 0.004, 0.05, 0.2],
};
/** How full wild land is of those who live from it, against where theirs is the main way of living. */
export const FULL = [0, 0.02, 0.25, 1] as const;
type ByZone = Readonly<Record<Zone, number>>;
/** The most of each kind of country that was ever ploughed. The rest was too dry, cold, wet or steep. Ours, and a guess. */
export const MOST: ByZone = {
  rainforest: 0.5,
  'dry-forest': 0.7,
  savanna: 0.6,
  'mixed-forest': 0.8,
  'conifer-forest': 0.3,
  taiga: 0.1,
  steppe: 0.75,
  'wet-grass': 0.8,
  'mountain-grass': 0.2,
  tundra: 0.001,
  mediterranean: 0.7,
  desert: 0.02,
  mangrove: 0.15,
  ice: 0,
};
/** The same for land that is grazed. */
export const GRAZED: ByZone = {
  rainforest: 0.2,
  'dry-forest': 0.5,
  savanna: 0.8,
  'mixed-forest': 0.4,
  'conifer-forest': 0.2,
  taiga: 0.05,
  steppe: 0.9,
  'wet-grass': 0.5,
  'mountain-grass': 0.8,
  tundra: 0.1,
  mediterranean: 0.6,
  desert: 0.4,
  mangrove: 0.02,
  ice: 0,
};
/** How many people a square kilometre of pasture keeps, for each one that a square kilometre of field keeps. Ours. */
export const HERD = 0.02;
/** The same for wild country where all live by hunting and gathering. */
export const WILD: ByZone = {
  rainforest: 0.001,
  'dry-forest': 0.0015,
  savanna: 0.0015,
  'mixed-forest': 0.0015,
  'conifer-forest': 0.0015,
  taiga: 0.0003,
  steppe: 0.0007,
  'wet-grass': 0.003,
  'mountain-grass': 0.0004,
  tundra: 0.0002,
  mediterranean: 0.002,
  desert: 0.0002,
  mangrove: 0.003,
  ice: 0,
};

/** What a list of values, one for each of some years, comes to in a year between them. */
export function along(at: readonly number[], values: readonly number[], year: number): number {
  const k = at.findIndex((y) => y > year);
  if (k === 0) return values[0]!;
  if (k < 0) return values.at(-1)!;
  const u = (year - at[k - 1]!) / (at[k]! - at[k - 1]!);
  return values[k - 1]! * (1 - u) + values[k]! * u;
}
/** The same for a word of digits, where each digit stands for a value. */
export const yearly = (at: readonly number[], digits: string, year: number, of: readonly number[]): number =>
  along(
    at,
    [...digits].map((d) => of[Number(d)]!),
    year,
  );
