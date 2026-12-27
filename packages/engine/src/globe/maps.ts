import type { Cell, Moment } from '@hkp/contract';
import type { Range } from './seen.ts';

/** How many steps lie along a side of a tile. */
export const STEPS = 256;
/** How many numbers: one at each end, and one more on every side for the slope. */
export const WIDE = STEPS + 3;
/** Stands for a number that nobody measured. */
export const NONE = -32_768;
/** The tiles lie side by side in the layers of one texture, so many each way. */
export const SIDE = 4;

/** The numbers of a tile, as they go to the chip. Each is `(middle + whole) * step`. */
export interface Numbers {
  /** `WIDE` rows of `WIDE` whole numbers, for each band. */
  readonly layers: readonly Int16Array[];
  readonly middle: readonly number[];
  readonly step: number;
}

/** A tile that is there to be fetched. */
export interface MapTile {
  /** The cell that it covers. It may be a coarser one than was asked for, if nobody measured anything finer. */
  readonly cell: Cell;
  /** Nothing that was measured in this cell is less than the first or more than the second. */
  readonly range: Range;
  readonly load: (stop: AbortSignal) => Promise<Numbers>;
}

/** One measured map. */
export interface MapSource {
  readonly id: string;
  /** Whether its numbers have no mean, so that only the closest one counts. */
  readonly nearest: boolean;
  /** The best tile for a cell. */
  readonly find: (cell: Cell, stop: AbortSignal) => Promise<MapTile | undefined>;
}

/** What a globe was like at a date: one map, or the two that the date lies between, and how far between them it is. */
export interface MapsAt {
  readonly maps: readonly MapSource[];
  readonly share: number;
  /** From when until when these are the maps, in years. */
  readonly holds: readonly [from: number, until: number];
}

/** Where measured maps come from. It has to answer at once. There is no answer where nothing was measured. */
export interface Maps {
  at(globe: string, of: string, when: Moment): MapsAt | undefined;
}
