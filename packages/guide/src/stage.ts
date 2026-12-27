import type { Moment } from './story.ts';

/** Degrees to the east and to the north. */
export type LonLat = readonly [lon: number, lat: number];

/** Where a view should be. What is left out stays as it is. */
export interface Aim {
  /** A record or an object to go to, by its id. */
  readonly to?: string;
  /** A point on the ground of the Earth. */
  readonly at?: LonLat;
  /** How wide the view is, in metres. */
  readonly across?: number;
  /** A year of the calendar, with its fraction. */
  readonly year?: number;
}

/** Something that is on the page, or that was found in the records. */
export interface Brief {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly from?: number;
  readonly to?: number;
  readonly say?: string;
}
/** What the reader has before them. */
export interface Sight {
  /** What the view is held on, such as `earth` or `galaxy`. */
  readonly object: string;
  readonly name: string;
  readonly say: string;
  readonly across: number;
  readonly year: number;
  readonly at?: LonLat | undefined;
  readonly picked?: string | undefined;
  readonly sees: readonly Brief[];
  /** The story that is on the page, and how far it has come. */
  readonly story?: { readonly title: string; readonly scene: number; readonly of: number } | undefined;
}
/** All that is written about one thing. This is what the agent may state as a fact. */
export interface Card extends Brief {
  readonly say: string;
  readonly note?: string;
  readonly stays: readonly {
    readonly when?: string;
    readonly title?: string;
    readonly say?: string;
    readonly at?: LonLat;
  }[];
  readonly ties: readonly { readonly as: string; readonly id: string; readonly name: string }[];
  readonly sources: readonly { readonly title: string; readonly url: string }[];
}
/** Something that can be put into a story: somebody or something that is drawn already. */
export interface Form {
  readonly id: string;
  readonly name: string;
  readonly what: 'person' | 'animal' | 'vehicle' | 'building';
  readonly say: string;
  /** How long or broad it is, in metres. */
  readonly wide: number;
}

/**
 * What a world has to offer to an agent. This is the whole of it: whoever draws the universe writes this once, and the
 * agent, its tools and its stories do not know what they are drawn with.
 */
export interface Stage {
  look(): Sight;
  find(words: string): readonly Brief[];
  read(id: string): Card | undefined;
  /** Who and what is known to have been at a place at a date, and has a form. */
  forms(at: LonLat, year: number): Promise<readonly Form[]> | readonly Form[];
  /** The point on the ground that an aim leads to, if it leads to the ground of the Earth. */
  ground(aim: Aim): LonLat | undefined;
  /** Comes back when the eye is there and the place is ready to be seen. */
  go(aim: Aim, signal?: AbortSignal): Promise<void>;
  /** Shows one moment of a story over the universe, or takes the story away. The universe itself stays as it is. */
  show(moment: Moment | undefined): void;
}
