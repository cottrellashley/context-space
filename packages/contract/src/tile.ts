import type { Event } from './event.ts';
import type { Moment } from './moment.ts';
import type { Vec3 } from './place.ts';

/** At most so many entries lie in one tile. */
export const ENTRIES = 1024;

/**
 * Things that lie close together in place, scale and time, ready for the graphics chip. A view fetches only the tiles
 * it touches, and nothing in one has to be worked on after it arrives.
 */
export interface Tile {
  /** Never changes, and names no other tile. */
  readonly id: string;
  /** The set of data it is from. */
  readonly set: string;
  /** The frame of its places. */
  readonly in: string;
  readonly count: number;
  /** Everything in it lies in this ball. Metres, in the axes of the frame. */
  readonly middle: Vec3;
  readonly radius: number;
  /** The closest and the widest view in which anything in it is there. */
  readonly closest: number;
  readonly widest: number;
  readonly from: Moment;
  readonly to: Moment;
  /** The decimal year from which the years of the entries are counted. */
  readonly epoch: number;

  /** Three numbers each: metres from the middle, in the axes of the frame. On a globe, at the level of the sea. */
  readonly place: Float32Array;
  /** Metres above the ground. 0 stands on it, and the engine finds the ground. */
  readonly height?: Float32Array;
  /** Years from the epoch. Infinite where an end is open. */
  readonly since: Float32Array;
  readonly until: Float32Array;
  /** The widest view in which this one is still shown. The most important come first. */
  readonly widestOf: Float32Array;
  /** To find the record again. */
  readonly key: Uint32Array;
  /** The numbers that the set brings with it, one or more to each entry, by name. */
  readonly columns: Readonly<{ [name: string]: Column }>;
}

export type Column = Float32Array | Uint32Array | Int32Array;

/** A tile that a view needs, or soon will. */
export interface Wanted {
  readonly id: string;
  /** How much it matters, about as large as its largest entry would be on the screen, in pixels. */
  readonly worth: number;
}

/**
 * Where tiles come from. The engine asks; whoever keeps the data answers. `ahead` starts with the event the view is at
 * and goes on with those it will reach next, each with the seconds until then.
 */
export interface Store {
  /** What to fetch for these events, the most needed first. It has to answer at once, from what it already knows. */
  want(
    ahead: readonly { readonly event: Event; readonly pace: number; readonly in: number }[],
  ): readonly Wanted[];
  /** Fetches one tile. */
  fetch(id: string, stop: AbortSignal): Promise<Tile>;
}
