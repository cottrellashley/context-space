import type { LonLat } from './cells.ts';

/**
 * The rules that a place is grown from, as somebody writes them down. A rule is one row that a person can read: so many oaks
 * on a square kilometre of this forest, from so high to so high. There is no rule in the code that grows them.
 */
export type Range = readonly [least: number, most: number];

export interface Nature {
  readonly settings: readonly Setting[];
  readonly kinds: Readonly<Record<string, Kind>>;
  readonly charts?: readonly Chart[];
  readonly shores?: Shores;
  readonly late?: Late;
  readonly heights?: Heights;
  readonly rivers?: Rivers;
  readonly towns?: Towns;
  readonly older?: Older;
}
/** There is more to be known about the time before some year, but it is only read once somebody goes there. */
export interface Older {
  readonly before: number;
  /** All rules once more, with everything about those times as well. */
  read(): Promise<Nature>;
}
/** The same rules with nothing left to be read. */
export const known = ({ older: _, ...all }: Nature): Nature => all;
/** Rivers that are known, each as a line with how wide its water is. They come in place of the large ones that are made up. */
export interface Rivers {
  /** The year from which on they have run like that. */
  readonly from?: number;
  readonly lines: readonly {
    /** A flat list of longitude and latitude in degrees. */
    readonly line: ArrayLike<number>;
    /** In metres. If it is another at its two ends, it changes evenly from each of them to this one half way. */
    readonly wide: number;
    readonly ends?: readonly [number, number];
    /** Until some year it was not so wide, such as before there was a dam, or with 0 not there at all. */
    readonly before?: {
      readonly until: number;
      readonly wide: number;
      readonly ends?: readonly [number, number];
    };
    /** How wide the whole river usually is, and how long, in metres. It is one part of that, and is seen from as far off. */
    readonly of?: { readonly wide: number; readonly long: number };
    /** Two that meet need different sides, or nobody could say on which side of which one a spot between them lies. */
    readonly side?: 0 | 1;
  }[];
}
/**
 * Towns that are known. Each is there before anything is left to chance, though never on water, and has fields round it. Those
 * that are made up keep away from it. If a setting for one spot is about a town and nothing else, the town is as that has it.
 */
export interface Towns {
  /** The patch that they are made of. In a setting without such a patch there are none. */
  readonly cover: string;
  readonly all: readonly Town[];
}
export interface Town {
  readonly at: LonLat;
  /**
   * How wide it was in some years, in metres, as if it were round. Between two of them it grew or shrank by equal shares. Before
   * the first there was nothing of it, and after the last it stayed as it was. With 0 it was not there.
   */
  readonly wide: readonly (readonly [year: number, metres: number])[];
}
/**
 * How high the land really lies, for cells of so many degrees, row by row from the north pole and from 180 degrees west, all in
 * metres. Hills and mountains are made up between them, so that they spread round the mean by as much as is known.
 */
export interface Heights {
  readonly cell: number;
  readonly mean: ArrayLike<number>;
  readonly rough: ArrayLike<number>;
  /** The year from which on the land lies like that, and how many years before that it comes to. Before, its setting says it. */
  readonly from?: number;
  readonly comes?: number;
  /** What lies there because it is so high, from the lowest to the highest. A higher one lies on those below it. */
  readonly above?: readonly Above[];
}
/** What is found above some height, such as snow. How high that is, is a map as well, with cells of its own. */
export interface Above {
  readonly name: string;
  readonly cell: number;
  readonly from: ArrayLike<number>;
  /** What it looks like from far off, and what one goes into there. */
  readonly like?: Looks;
  readonly made: string;
  /** It only comes in place of what looks like these. Without a word about it, in place of anything. */
  readonly over?: readonly Looks[];
}
/**
 * Settings that are only made once somebody looks at a place of theirs, because there are too many to make them all at once. No
 * other setting may be at the same numbers of the same map.
 */
export interface Late {
  readonly chart: string;
  readonly on: readonly number[];
  /** All of those that are at one number, with no gap in time between them. It has to be the same each time. */
  made(number: number): readonly Setting[];
}
/**
 * Where the land ends. Each ring goes once round a piece of land, or round a lake, and is a flat list of longitude and latitude
 * in degrees. Where there are such lines, they say what is land and what is not, and the maps only say what sort of it.
 */
export interface Shores {
  readonly land: readonly (readonly number[])[];
  readonly lakes?: readonly (readonly number[])[];
  /** How far the real shore may have been from its line, in metres. It winds by about so much, and the finer the nearer one is. */
  readonly loose: number;
  /** The same shores followed much more closely. They come in place of the lines once somebody is near. */
  readonly fine?: Fine;
  /**
   * Maps of the land in older times, from the youngest to the oldest, for cells of so many degrees, row by row from the north
   * pole and from 180 degrees west. When one goes back, the lines hold until the year of the first one, which is of the same
   * land as they are. From there on the coast moves from where one map has it to where the next one does.
   */
  readonly older?: {
    readonly cell: number;
    readonly loose: number;
    readonly maps: readonly {
      readonly year: number;
      /** 1 where there was land, and 0 where there was sea. It is only asked for once somebody comes near that year. */
      readonly land: ArrayLike<number>;
    }[];
  };
}
/** Shores that are too long to be read all at once. The map is cut into squares, and one is read when somebody comes near. */
export interface Fine {
  /** How many degrees a square is wide, and how many one step of a line is. */
  readonly cell: number;
  readonly step: number;
  readonly loose: number;
  /** For each square a letter, in rows from the north pole and from 180 degrees west: `~` for sea, `#` for land, `x` for both. */
  readonly rows: readonly string[];
  /** The shores in one of those with both. If they do not come, the coarser lines do. */
  read(row: number, column: number): Promise<FineSquare>;
}
export interface FineSquare {
  /** What there is just inside its south-west corner: 0 for sea, 1 for land, and 2 more for each number of the lake it is in. */
  readonly corner: number;
  /**
   * What each line is the edge of, 1 for land and twice the number of a lake, and then its points, each as steps from the one
   * before. A line ends on the edge of the square, or where it began.
   */
  readonly lines: readonly (readonly [of: number, points: readonly number[]])[];
  /**
   * For each lake, the first of which is number 1, how large it is, some points of all of its shore, in degrees, and those
   * parts of it that were not always there.
   */
  readonly lakes: readonly (readonly [size: number, shore: readonly number[], parts?: readonly LakePart[]])[];
}
/** A lake, or what of it lies in a box, with the years from which on and until which it was there. Without it there is land. */
export interface LakePart {
  readonly box?: readonly [west: number, south: number, east: number, north: number];
  readonly from?: number;
  readonly to?: number;
}
/**
 * A map of the whole Earth that has a number for each cell of so many degrees, such as one for each kind of country. Each row
 * is written as runs: a number, and how many cells it goes on for. The first row is at the north pole, and all of them begin
 * at 180 degrees west. There can be several of one name, each for its own years.
 */
export interface Chart {
  readonly name: string;
  readonly cell: number;
  readonly rows: readonly (readonly number[])[];
  readonly from?: number;
  readonly to?: number;
  /** How many years it took until the land was as this map has it and no longer as the one before. */
  readonly comes?: number;
  /** Which of the numbers are for the sea. */
  readonly sea?: readonly number[];
  /**
   * Along a river that is known some of the numbers give way to others, as a desert does to fields. The strip on each side is
   * so many times as wide as the water, and at the most so many metres.
   */
  readonly beside?: {
    readonly as: Readonly<Record<number, number>>;
    readonly times: number;
    readonly most: number;
  };
}

/** What a part of the Earth was like from one year to another. The smallest one that fits a place and a date is used. */
export interface Setting {
  readonly id: string;
  /** Round one spot, or wherever a map has one of some numbers. Without it, it is for everywhere. */
  readonly where?: Round | Charts;
  readonly from?: number;
  readonly to?: number;
  /** How many years it took until all of it was like this. Without a word about it, a tenth of the time that it lasted. */
  readonly comes?: number;
  /** How high the ground is above the water, in metres, from its hollows to its hills. */
  readonly relief: Range;
  /** The first one that claims a spot has it, and the last one takes what is left. */
  readonly patches: readonly Patch[];
  /** What is really known to have been there comes before all that. */
  readonly known?: readonly Shape[];
}

export interface Round {
  readonly at: LonLat;
  readonly within: number;
}
export interface Charts {
  readonly chart: string;
  readonly on: readonly number[];
}

/** A line, so many metres wide, or an area with a border. It is made of the same as one of the patches, or of water. */
export interface Shape {
  readonly cover: string;
  readonly line?: readonly LonLat[];
  readonly wide?: number;
  readonly area?: readonly LonLat[];
}

/**
 * What the ground looks like from far off. The first four are what covers it: it is under trees, is worked, is built on, or
 * is water. The others are for where nothing does: then it is sand, rock, ice or wet. Without any of them it is green.
 */
export const LOOKS = ['wood', 'field', 'town', 'water', 'sand', 'rock', 'ice', 'marsh'] as const;
export type Looks = (typeof LOOKS)[number];

export interface Patch {
  /**
   * What it is called. Where a place has the same cover in one setting and in the next, it has it in the same spots, and the
   * same trees go on standing there. If the next one has more of it, it spreads.
   */
  readonly cover: string;
  /** What it looks like from far off, where nothing on it can be told apart. */
  readonly like?: Looks;
  /**
   * How much of the setting it takes up, from 0 to 1. Water that is only a small part of the land runs in rivers, unless it
   * is known where it was.
   */
  readonly share: number;
  /** How wide one piece of it is, in metres. */
  readonly wide: number;
  readonly lies?: 'high' | 'low' | 'water' | 'any';
  readonly holds: readonly Holding[];
  readonly plan?: Streets;
  /** What one goes into where nothing stands, such as soil, granite or snow. */
  readonly made?: string;
}
/** So many of one kind on a square kilometre. */
export interface Holding {
  readonly kind: string;
  readonly many: number;
  /** The years in which there were any, if those are not the years of the setting. */
  readonly from?: number;
  readonly to?: number;
}
/** Houses do not stand anywhere: they stand along streets. All in metres. */
export interface Streets {
  readonly streets: 'grid' | 'grown';
  readonly block: readonly [along: number, deep: number];
  readonly plot: readonly [wide: number, deep: number];
  readonly street: number;
  /** Which way the streets run, in degrees from east to north. */
  readonly turn: number;
  /** How many open squares there are on a square kilometre, besides those that a great building stands on. Without it, 8. */
  readonly squares?: number;
  /** Where two of them cross. Without it, that is in the middle of the setting. */
  readonly at?: LonLat;
}

export interface Kind {
  /** What is above most of them and what is below most of them, in metres, when they are fully grown. */
  readonly high: Range;
  readonly wide: Range;
  /** How long one lasts, in years, and how long it takes until it is as large as it gets. Without it, it is always there. */
  readonly life?: Range;
  readonly grows?: number;
  /** In metres a second, for what does not stay where it is. */
  readonly moves?: number;
  /** It was built, so it stands in the streets where there are any, and nothing else grows where it is. */
  readonly built?: boolean;
  /** How deep it is against its width, if it was built. Without it, it is as deep as it is wide. */
  readonly deep?: number;
  /** The widest view, in metres, in which one of them may stand for all the others. */
  readonly across?: number;
  /** What one meets first when one goes into it, such as a leaf or a skin. */
  readonly made?: string;
}
