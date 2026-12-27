import type { Event } from './event.ts';
import type { Moment } from './moment.ts';
import type { Vec3 } from './place.ts';

/** At most so many entries lie in one tile. */
export const ENTRIES = 1024;

/**
 * Things of one kind that lie close together in place, scale and time, ready for the graphics chip. A view fetches only
 * the tiles it touches, and nothing in one has to be worked on after it arrives.
 */
export interface Tile {
  /** Never changes, and names no other tile. */
  readonly id: string;
  /** The set of data it is from. */
  readonly set: string;
  /** What all of its entries are. The form for that kind draws them. */
  readonly kind: string;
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
  /** The start of a day. The times of the entries are counted from it. */
  readonly epoch: Moment;

  /** Three numbers each: metres from the middle, in the axes of the frame. On a globe, at the level of the sea. */
  readonly place: Float32Array;
  /** Metres above the ground. 0 stands on it, and the engine finds the ground. */
  readonly height?: Float32Array;
  /**
   * Seconds from the epoch, and infinite where an end is open. In 64-bit every day that there has ever been is exact, so
   * where one thing ends and the next begins there is no gap, and nothing is there twice. The engine works out from them
   * who is there. A shader gets how many years ago it began and in how many it ends.
   */
  readonly since: Float64Array;
  readonly until: Float64Array;
  /**
   * Two for each entry: from when to when it was there for certain, in seconds from the epoch. Before the first and after
   * the second it was perhaps there, and it is shown as such. Left out if all ends are known.
   */
  readonly surely?: Float64Array;
  /** The widest view in which this one is still shown. The most important come first. */
  readonly widestOf: Float32Array;
  /** To find the record again. */
  readonly key: Uint32Array;
  /** The numbers that the set brings with it, one or more to each entry, by name. */
  readonly columns: Readonly<{ [name: string]: Column }>;
}

export type Column = Float32Array | Uint32Array | Int32Array;

/** An event that the view is at, or will be at in so many seconds. */
export interface Ahead {
  readonly event: Event;
  /** Years that go by in a second. */
  readonly pace: number;
  /** Years that one picture covers. What lasts less than that is still met, so it has to be fetched as well. */
  readonly shutter: number;
  /** Seconds until then. */
  readonly in: number;
}

/** A tile that a view needs, or soon will, and what it costs to have it. */
export interface Wanted {
  readonly id: string;
  /** How much the picture misses without it: about as many pixels as its largest entry is wide. */
  readonly worth: number;
  /** Seconds until the view needs it. 0 when it does now. */
  readonly in: number;
  /** How many bytes come over the line for it, and how many it takes once it is unpacked. */
  readonly bytes: number;
  readonly room: number;
  /** Milliseconds of work to unpack it, about, if it takes more than its size says. */
  readonly work?: number;
  /**
   * What it cannot be used without, by id. Two tiles that need the same thing are worth more together than one by one,
   * and the engine chooses by that.
   */
  readonly needs: readonly string[];
  /** The tile that is shown until it comes, if it takes the place of one. The two are never shown together. */
  readonly until?: string;
}

/** So many things that are there and are not shown one by one, and why. There is always a mark for them. */
export interface Gathered {
  readonly why: 'over too soon' | 'too small';
  /** What they are, if they are all of one kind. */
  readonly kind?: string;
  readonly count: number;
  /** The ball and the time that they lie in. */
  readonly in: string;
  readonly middle: Vec3;
  readonly radius: number;
  readonly from: Moment;
  readonly to: Moment;
}

/** Where tiles come from. The engine asks, and whoever keeps the data answers. */
export interface Store {
  /**
   * What to fetch for these events, the most needed first. The first is where the view is, and the others are where it
   * will be next. It has to answer at once, from what it already knows. It names what the engine has as well, because
   * only the engine knows what it let go of.
   */
  want(ahead: readonly Ahead[]): readonly Wanted[];
  /** Fetches one tile. */
  fetch(id: string, stop: AbortSignal): Promise<Tile>;
  /** What there is at an event besides what is shown one by one. `held` are the tiles that the engine has. */
  gathered(at: Ahead, held: ReadonlyMap<string, Tile>): readonly Gathered[];
}
