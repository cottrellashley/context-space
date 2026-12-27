import type { Role, Sure, Vec3 } from '@hkp/contract';
import type { Columns } from './columns.ts';
import type { Written } from './times.ts';

/**
 * What the compiler writes and the reader reads.
 *
 * `block.json` is the only file whose name stays the same. All others have the hash of what is in them as their name. So
 * they can be kept for ever once fetched, and a new set of data changes no pack but its own.
 *
 * A pack has tiles, then pages of records, then lists by which a record is found from its name, and a head. The
 * directory knows where every tile of every pack is in place, scale and time. Both lie in files of no more than `FILE`
 * bytes, and no part goes over the end of one.
 */
export const FORMAT = 'block@2';
/** The most records in a page, and lines in a page of the directory. */
export const PAGE = 128;
export const LEAF = 256;
/**
 * The most lines in the first page of a directory. With this many, a view of anything up to about 500,000 tiles takes four
 * trips to the server from nothing: `block.json`, the first page, the pages under it, and the tiles.
 */
export const ROOT = 2048;
/**
 * The most bytes in a file. When a server cannot send parts, this is what it costs, and when a copy nearby has to be
 * filled, this is what has to be fetched for it.
 */
export const FILE = 4 * 2 ** 20;

/**
 * Where something is in the files of a pack: in which of them, how many bytes from its beginning, how many bytes long, and
 * the sum by which its packing can tell whether anything in it was changed.
 */
export type Spot = readonly [file: number, at: number, size: number, check: number];

/** A list in the order of its first column, cut in parts if it is long. At `level` 0 the parts are what was looked for. */
export interface Tree<K extends string | number> {
  readonly level: number;
  readonly list: readonly (readonly [first: K, spot: Spot])[];
}

export interface PackEntry {
  /** The beginning of the names of its files. `battles.3558145d08c2064a` lies in `….0.pack`, `….1.pack` and so on. */
  readonly file: string;
  readonly files: number;
  readonly bytes: number;
  readonly head: Spot;
  readonly sets: readonly string[];
  readonly sorts: readonly Sort[];
  readonly records: number;
  readonly pieces: number;
}
export interface BlockFile {
  readonly format: typeof FORMAT;
  /** The beginning of the names of its files, which end in `.dir`. */
  readonly directory: string;
  /** For each frame, the first page of its directory. */
  readonly frames: Readonly<Record<string, Spot>>;
  readonly packs: readonly PackEntry[];
}

export const ROLES: readonly Role[] = ['at', 'from', 'to', 'about', 'made'];

/** Which set something is from, and which kind of thing it is. All that lies in one tile is of the same sort. */
export interface Sort {
  readonly set: string;
  readonly kind: string;
  /** What `value` counts, if it counts anything. */
  readonly of?: Measure;
}

/** Something that can be counted or measured, called the same in every set. */
export interface Measure {
  readonly id: string;
  /** What follows the number: `people who left`. */
  readonly name: string;
  /** Written straight after the number, such as `%`. */
  readonly unit?: string;
  /** Whether two of them can be added up. Shares and sizes cannot. */
  readonly adds?: boolean;
}

export interface Source {
  readonly title: string;
  readonly by?: string;
  readonly url: string;
  readonly licence: string;
  readonly version?: string;
  /** The day on which it was read. */
  readonly read?: string;
  /** When it came out. That is not when the things in it were so. */
  readonly published?: string;
}

/** What there is to know of a whole set. */
export interface SetAbout {
  readonly id: string;
  readonly name: string;
  readonly about: string;
  readonly subjects: readonly string[];
  /** Left out where each record names its own. */
  readonly source?: Source;
  /** What somebody has to know before they rely on it. */
  readonly mind?: string;
  /** What is in the source and not here, because nobody could place it: so many rows, and so large a part of the whole. */
  readonly left?: { readonly rows: number; readonly part?: number };
  readonly records: number;
  readonly pieces: number;
}

export interface PackHead {
  readonly sets: readonly SetAbout[];
  /** Pages of records, by the key of the first one on each. */
  readonly pages: Tree<number>;
  /** Pages of `[id, key]` in the order of the alphabet, by the first id on each. */
  readonly ids: Tree<string>;
  /** Names that records had before. */
  readonly moved?: Readonly<Record<string, string>>;
}

/** The head of a tile. The numbers are in its columns. */
export interface TileHead {
  readonly frame: string;
  /** Its place in the list of sorts of the pack. */
  readonly sort: number;
  /** In metres along the axes of the frame. Places in the tile are measured from here. */
  readonly middle: Vec3;
  /** `null` when something in it fills the whole frame. */
  readonly radius: number | null;
  readonly closest: number;
  readonly widest: number;
  readonly from: Written;
  readonly to: Written;
  /** The day that the dates in the tile are counted from. */
  readonly epoch: number;
  readonly count: number;
}

/**
 * The columns that a tile can have. All but the first six are left out where nobody needs them, and a set can add
 * columns of its own under the names that it gives them.
 */
export interface TileColumns extends Columns {
  /** Three for each piece, in metres from the middle of the tile. */
  readonly place: Float32Array;
  /**
   * In seconds from the start of the epoch, and infinite where it is open. Any day that there has ever been is exact in
   * that. So where one thing ends and the next begins there is no gap, and nothing is there twice.
   */
  readonly since: Float64Array;
  readonly until: Float64Array;
  /** The widest view, in metres, in which it is still shown. */
  readonly widestOf: Float32Array;
  /** The most years a second, at which it is still shown. */
  readonly over: Float32Array;
  /** The number of its record in the pack. */
  readonly key: Uint32Array;
  /** Where it is at the end of its time, if it moves, and how far it reaches from its middle. */
  readonly by?: Float32Array;
  readonly radius?: Float32Array;
  /**
   * Two for each piece, from the epoch: from when to when it was there for certain. Left out where that is all of its
   * time. Where the second is not after the first, it was there at some moment that nobody knows.
   */
  readonly surely?: Float64Array;
  /** Why there is no value: one of `GAPS`, counted from 1. 0 says that there is one. */
  readonly gap?: Uint8Array;
}

/** Nobody knows it, or somebody does and does not say. Neither of them is a zero. */
export const GAPS = ['unknown', 'withheld'] as const;
export type Gap = (typeof GAPS)[number];

/** The words of a tile. They come straight after it, and are fetched only when somebody wants to read them. */
export interface TileWords {
  readonly names: readonly string[];
  /** Places with an outline. The column `area` counts them from 1. */
  readonly areas: readonly string[];
}

/** One record, as a page of a pack keeps it. */
export interface Kept {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  readonly say?: string;
  readonly tags?: readonly string[];
  readonly sure: Sure;
  readonly page?: string;
  readonly links?: readonly { readonly as: string; readonly to: string }[];
  /** Its regions by what they are to it. Each step is `[from, to, lon, lat, up, radius]`, or with x, y, z in space. */
  readonly where: readonly {
    readonly role: Role;
    readonly in: string;
    readonly place?: string;
    readonly steps: readonly (readonly [from: Written, to: Written, ...place: (number | null)[]])[];
  }[];
  /** What was counted, and `[from, to, value]` for each count. */
  readonly values?: {
    readonly of: string;
    readonly steps: readonly (readonly [from: Written, to: Written, value: number | null])[];
    /** For each step, why it has no number. */
    readonly gaps?: readonly (Gap | null)[];
  };
  /** For each step, its date in the words of the source, where a plain date would say more than is known. */
  readonly dates?: readonly (string | null)[];
  /** Since when people have known of it. That is not when it was so. */
  readonly known?: string;
  /** More numbers by name, one for each step. */
  readonly numbers?: Readonly<Record<string, readonly (number | null)[]>>;
  /** Where its outline is in the pack. The rough one is for views in which it is small. */
  readonly outline?: { readonly rough: Spot; readonly fine: Spot };
  /** Where it is known from, if not from the source of its set. `at` is a page, a table or a chapter. */
  readonly sources?: readonly (Partial<Source> & { readonly title: string; readonly at?: string })[];
  /** The line of the file that it was first read from. */
  readonly line?: number;
}
