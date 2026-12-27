import type { Cell, LonLat } from './cells.ts';
import type { Above, Setting } from './rules.ts';

/** Everything that stands on a tile, as columns, so that many copies of one thing can be drawn at once. */
export interface Things {
  readonly count: number;
  /** Those of one kind lie next to each other, and of those the ones that can be seen from furthest off come first. */
  readonly runs: readonly { readonly kind: string; readonly first: number; readonly count: number }[];
  /** Three to a thing: metres east and north of the middle of the tile, in its flat plane, and how high the ground is there. */
  readonly at: Float32Array;
  /** How high and how wide it gets, in metres, and which way it looks, in radians from east to north. */
  readonly high: Float32Array;
  readonly wide: Float32Array;
  readonly turn: Float32Array;
  /** How close one has to be to see it. `shown()` makes a strength of it. */
  readonly rank: Float32Array;
  /** The years in which it came and went. */
  readonly from: Float64Array;
  readonly to: Float64Array;
  /** The number that is only its own. Everything else about it can be taken from that, by chance and always the same. */
  readonly seed: Uint32Array;
}
/** A square of land. It stays the same object for as long as nothing on it is another. */
export interface Tile {
  readonly id: string;
  readonly cell: Cell;
  readonly level: number;
  /** Its middle, and about how wide it is, in metres. */
  readonly at: LonLat;
  readonly wide: number;
  /** A net of `n` by `n` points over the ground. */
  readonly ground: {
    readonly n: number;
    /** Three to a point: metres east and north of the middle of the tile, in its flat plane, and the height of the ground. */
    readonly at: Float32Array;
    /**
     * Four to a point: how much of the ground there is wood, field, town and water, from 0 to 255. The border of each runs
     * where it is a half, as smoothly between the points as it should.
     */
    readonly cover: Uint8Array;
    /** The same for what is not covered: how much of it is sand, rock, ice and marsh. What is none of all these is green. */
    readonly bare: Uint8Array;
    /** From 0 to 255 for each point: how much the pieces are too small to be told apart, so that borders must be soft. */
    readonly soft: Uint8Array;
    /** How far it is from each point to the nearest bank or shore, in metres. It is less than nothing in the water. */
    readonly bank: Float32Array;
    /** How far inland each point is, in metres. It is less than nothing in the sea and in a lake. */
    readonly shore: Float32Array;
    /**
     * Rivers that nobody wrote down, four sorts of them, so four numbers to a point: how far it is from the middle of the
     * nearest one of each sort, in metres, and half its width there. The sign says on which side of it the point is. So a
     * river runs where the first is between less and more than the second, however fine it is against the net.
     */
    readonly aside: Float32Array;
    readonly half: Float32Array;
    /**
     * Which of the `settings` each point is in, and which patch of that. Less than nothing is none: -2 for water, -3 for a
     * beach, -4 where the patches are too small to be told apart, and from -5 on down one of those in `above`.
     */
    readonly whose: Int8Array;
    readonly patch: Int8Array;
  };
  readonly things: Things;
  /**
   * The streets of a town, if there is one: they run at an angle of `turn` from east to north, and across that. They are
   * `wide` metres wide, and it is `over` metres from one to the next along the first way and `up` along the other. In the
   * middle of the tile it is `x` and `y` metres since the last ones began.
   */
  readonly streets:
    | {
        readonly turn: number;
        readonly wide: number;
        readonly over: number;
        readonly up: number;
        readonly x: number;
        readonly y: number;
      }
    | undefined;
  /** The squares of that town that have their middle on the tile, unless it is wider than a few kilometres. */
  readonly squares: readonly Square[];
  /** The setting that its middle is in, and all that it may have a part of. */
  readonly setting: Setting;
  readonly settings: readonly Setting[];
  /** What lies where the land is so high, such as snow. */
  readonly above: readonly Pick<Above, 'name' | 'made'>[];
  /** From which year to which it holds, and how many years something had to last to be on it. */
  readonly from: number;
  readonly to: number;
  readonly brief: number;
  /**
   * The years round its date in which everything that is known there stays as it is: no dam is built, and no town becomes much
   * larger or smaller.
   */
  readonly quiet: Quiet;
  /** The time by the clock of `Land` at which it was first given out. What only finer squares have can fade in from then. */
  readonly since: number;
}

/** A part of a town where no houses stand: a market, a garden, or the ground before a great building. */
export interface Square {
  /** Its middle, in metres east and north of the middle of the tile. */
  readonly at: readonly [east: number, north: number];
  /** Which way its length runs, in radians from east to north. */
  readonly turn: number;
  /** How long and how deep it is, and how wide the streets round it are, in metres. */
  readonly long: number;
  readonly deep: number;
  readonly street: number;
  /** The great building at one side of it, if there is one at the date of the tile. */
  readonly great:
    | {
        /** Its middle, and which way its front looks, told as for the square. */
        readonly at: readonly [east: number, north: number];
        readonly turn: number;
        readonly high: number;
        readonly wide: number;
        readonly deep: number;
      }
    | undefined;
}

/** Since when nothing has changed, and until when nothing will. */
export type Quiet = readonly [since: number, until: number];
export const ALWAYS: Quiet = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
/** What is left of such a time if there are changes in some years. The first year with a change in it is not in it any more. */
export function quietIn([since, until]: Quiet, date: number, changes: Iterable<number>): Quiet {
  let [a, b] = [since, until];
  for (const year of changes) {
    if (year <= date) a = Math.max(a, year);
    else b = Math.min(b, year);
  }
  return [a, b];
}

/** What has to be left free for something that is known to have been there. */
export interface Kept {
  readonly at: LonLat;
  readonly wide: number;
}
