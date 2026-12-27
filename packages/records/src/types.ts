import type { LonLat, Orbit, Unit } from './ground.ts';

/** How far we can trust something. Without it, the source says so plainly. */
export type Sure = 'likely' | 'guess';

/**
 * A place. A name is another record, and the place is wherever that one is: a city, a ship, or a person whose household
 * somebody belongs to.
 */
export type At =
  | string
  | {
      readonly on: string;
      readonly point: LonLat;
      /** The states in `history/data/borders` whose land this is. */
      readonly borders?: readonly string[];
    }
  | { readonly round: 'sun' | 'earth'; readonly orbit: Orbit }
  | { readonly from: 'sun'; readonly toward: LonLat; readonly away: readonly [number, Unit] }
  | { readonly everywhere: true };

/** Where something was for a time. Between two stays it is on the way from the one to the other. */
export interface Stay {
  readonly at: At;
  /** A date or a span, in EDTF. Left out, it is the whole life of the record. */
  readonly when?: string;
  /** Places that the way here goes through. They are for drawing it, and nobody wrote them down. */
  readonly via?: readonly LonLat[];
  readonly by?: string;
  readonly title?: string;
  readonly say?: string;
  readonly sure?: Sure;
  readonly source?: string;
}

export const TIES = [
  'there',
  'about',
  'held by',
  'found in',
  'part of',
  'made of',
  'out of',
  'rests on',
] as const;
/** A tie to another record. It is written once, on one of the two, and can be read from both. */
export interface Link {
  /** `there` means that it was present, so the other record was at this one's place and time. */
  readonly as: (typeof TIES)[number];
  readonly to: string;
  readonly when?: string;
  readonly sure?: Sure;
  readonly source?: string;
}

/** Anything that has a time, a place, or neither but is held by something that has. */
export interface Entry {
  readonly id: string;
  /** What it is, and then what it is about, in words from `tags.json`. */
  readonly tags?: readonly string[];
  /** Read from the tags, and never written down: how it is marked, and the first of its tags. */
  readonly type: string;
  readonly kind?: string;
  /** One of the few that can be picked on the map. The rest are met on the way. */
  readonly chosen?: true;
  /** The name of its history in stages, for something that changes as it ages, such as a star. */
  readonly history?: string;
  readonly name: string;
  /** What it was called at other times, in order. `name` is what it is called outside of those. */
  readonly names?: readonly { readonly name: string; readonly when: string }[];
  readonly say?: string;
  readonly when?: string;
  readonly where?: readonly Stay[];
  /** The dates of its stays have no year, and come round again in every one. */
  readonly repeats?: 'year';
  readonly links?: readonly Link[];
  /** How large it is, in metres across. */
  readonly size?: number;
  /** The widest view, in metres, and the longest stretch of time, in years, in which it is still worth showing. */
  readonly matters: {
    readonly across: number;
    readonly over: number;
    /** The narrowest view, in metres, in which it still means something. The name of a continent has no use in a street. */
    readonly close?: number;
  };
  /** The page that explains it, by name. Without one, a plain page is made from what is in here. */
  readonly page?: string;
  /** The object it belongs to. Its place says so already, unless it is an object that others belong to. */
  readonly within?: string;
  /** Where the map puts it. Its scale comes from `size`. */
  readonly map?: { readonly region: string; readonly complexity: number };
  /** The best date and width of view to arrive at. */
  readonly arrive?: {
    readonly when: string;
    readonly across: number;
    /** Another asset to arrive at, for one that has no place of its own. */
    readonly at?: string;
  };
  /** More than 1 lets time run faster past it, and less than 1 slower. */
  readonly pace?: number;
  readonly same?: Readonly<Record<string, string>>;
  readonly note?: string;
  readonly source: string;
}

export interface Lens {
  readonly id: string;
  readonly name: string;
  /** It takes in all that has one of these tags, or a tag that is under one of them. */
  readonly tags?: readonly string[];
}
/** An asset as it is written down. */
export type Written = Omit<Entry, 'type' | 'kind'> & { readonly tags: readonly string[] };

/** A word that says what things are, or what they are about. */
export interface Tag {
  readonly name: string;
  readonly means: string;
  /** The wider tags that it is under. What has this tag has those as well. */
  readonly in?: readonly string[];
  /** Since when there have been such things, whether or not one of them that old is here. */
  readonly when?: string;
  readonly source?: string;
  readonly sure?: 'likely' | 'guess';
  /** How a thing of this sort is marked. Without it, as the nearest wider tag says. */
  readonly look?: Look;
}
/** How an asset is marked. One without a look is marked as an event is. */
export interface Look {
  readonly face?: 'caps' | 'italic';
  /** Which comes first where there is not room for all. */
  readonly rank?: number;
  /** What a touch does: goes along its way, or goes to it. */
  readonly touch?: 'follow' | 'visit';
  /** The world draws it by itself, so it needs no mark. */
  readonly drawn?: true;
}
export interface Source {
  readonly title: string;
  readonly url: string;
  /** The day it was read, because a page can change after that. */
  readonly read?: string;
  /** The licence of whatever was copied from it. Facts that are told in our own words need none. */
  readonly licence?: string;
}
