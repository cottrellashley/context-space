/**
 * What the engine asks of whoever keeps the measured maps of a globe, such as its heights. A map is cut into tiles, one for
 * each cell. The engine works out which cells it sees, and asks for the tiles of those.
 */
import type { Cell } from './cell.ts';
import type { Moment } from './moment.ts';

/** How many steps lie along a side of a tile. */
export const TILE_STEPS = 256;
/** How many numbers: one at each end, and one more on every side, so that the slope is known at the edge. */
export const TILE_WIDE = TILE_STEPS + 3;
/** Stands for a number that nobody measured. */
export const UNMEASURED = -32_768;

/** The numbers of a tile, as they go to the graphics chip. Each is `(middle + whole) * step`, which loses nothing. */
export interface MapNumbers {
  /** For each band `TILE_WIDE` rows of as many whole numbers. */
  readonly layers: readonly Int16Array[];
  /** One for each band. */
  readonly middle: readonly number[];
  readonly step: number;
}

/** A tile that is there to be fetched. */
export interface MapTile {
  /** The cell that it covers. It is a coarser one than was asked for, if nobody measured anything finer. */
  readonly cell: Cell;
  /** Nothing that was measured in this cell is less than the first or more than the second. */
  readonly range: readonly [least: number, most: number];
  readonly load: (stop: AbortSignal) => Promise<MapNumbers>;
}

/** One measured map. */
export interface MapSource {
  /** No other map has it, and what it says never changes. */
  readonly id: string;
  /**
   * How numbers beside each other go together. `nearest` are numbers that have no mean, so only the closest one counts.
   * `light` are colours as the eye sees them, from 0 to 255, and their light is mixed. All others are mixed as they are.
   */
  readonly mean?: 'nearest' | 'light' | undefined;
  /** The best tile for a cell. If it is a coarser one, there is none for any cell inside this one either. */
  readonly find: (cell: Cell, stop: AbortSignal) => Promise<MapTile | undefined>;
}

/** What a globe was like at a date. */
export interface MapsAt {
  /**
   * The map that holds, or the two that the date lies between, the earlier one first. Before the first map of all there is
   * only the one to come. Nothing is known then, but for places that were already so for some time at the date of that map.
   */
  readonly maps: readonly [MapSource, MapSource?] | readonly [undefined, MapSource];
  /** How far the date lies between the two, from 0 to 1. */
  readonly share: number;
  /** How many years have gone by since the date of the first, and how many are left to that of the second. */
  readonly passed: number;
  readonly left: number;
  /** From when to when these are the maps. */
  readonly from: Moment;
  readonly to: Moment;
}

/** Where measured maps come from. It has to answer at once. Where nothing was measured there is no answer. */
export interface Maps {
  at(globe: string, of: string, when: Moment): MapsAt | undefined;
}
