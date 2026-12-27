import type { Role, Sure, Vec3 } from '@hkp/contract';
import type { Columns } from './columns.ts';

/**
 * What the compiler writes and the reader reads.
 *
 * `block.json` is the only file whose name stays the same. It names one directory and any number of packs, and all of
 * those have the hash of what is in them as their name. So they can be kept for ever once fetched, and a new set of data
 * changes no pack but its own.
 *
 * A pack has tiles, then pages of records, then lists by which a record is found from its name, and a head. The
 * directory knows where every tile of every pack is in place, scale and time. It is cut into pages in the same way.
 */
export const FORMAT = 'block@1';
/** The most records in a page, and lines in a page of the directory. */
export const PAGE = 128;
export const LEAF = 256;

/** Where something is in a file: how many bytes from its beginning, and how many bytes long. */
export type Spot = readonly [at: number, size: number];

export interface PackEntry {
  readonly file: string;
  readonly bytes: number;
  readonly head: Spot;
  readonly sets: readonly string[];
  readonly records: number;
  readonly pieces: number;
}
export interface BlockFile {
  readonly format: typeof FORMAT;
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
  readonly records: number;
  readonly pieces: number;
}

export interface PackHead {
  readonly sets: readonly SetAbout[];
  readonly sorts: readonly Sort[];
  /** Where each page of records is. Record `key` is on page `key / PAGE`. */
  readonly pages: readonly Spot[];
  /** Pages of `[id, key]` in the order of the alphabet, with the first id on each. */
  readonly ids: readonly { readonly first: string; readonly spot: Spot }[];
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
  /** In decimal years, and `null` where it is open. */
  readonly from: number | null;
  readonly to: number | null;
  /** The year that the dates in the tile are counted from. */
  readonly epoch: number;
  readonly count: number;
}

/**
 * The columns that a tile can have. All but the first five are left out where nobody needs them, and a set can add
 * columns of its own under the names that it gives them.
 */
export interface TileColumns extends Columns {
  /** Three for each piece, in metres from the middle of the tile. */
  readonly place: Float32Array;
  /** In years from the epoch, and infinite where it is open. */
  readonly since: Float32Array;
  readonly until: Float32Array;
  /** The widest view, in metres, in which it is still shown. */
  readonly widestOf: Float32Array;
  /** The number of its record in the pack. */
  readonly key: Uint32Array;
}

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
  /** Its regions by what they are to it. Each step is `[from, to, lon, lat, radius]`, or with x, y, z in space. */
  readonly where: readonly {
    readonly role: Role;
    readonly in: string;
    readonly place?: string;
    readonly steps: readonly (readonly (number | null)[])[];
  }[];
  /** What was counted, and `[from, to, value]` for each count. */
  readonly values?: {
    readonly of: string;
    readonly steps: readonly (readonly (number | null)[])[];
  };
  /** More numbers by name, one for each step. */
  readonly numbers?: Readonly<Record<string, readonly (number | null)[]>>;
  /** Where its outline is in the pack. The rough one is for views in which it is small. */
  readonly outline?: { readonly rough: Spot; readonly fine: Spot };
  /** Where it is known from, if not from the source of its set. `at` is a page, a table or a chapter. */
  readonly sources?: readonly (Partial<Source> & { readonly title: string; readonly at?: string })[];
  /** The line of the file that it was first read from. */
  readonly line?: number;
}
