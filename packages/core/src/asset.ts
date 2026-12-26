import type { Atlas, LonLat } from '@hkp/finder';

/** Anything in the universe, with its coordinates. Nothing else is needed to put it there. */
export interface Asset {
  readonly id: string;
  readonly name: string;
  /** What it is: a person, an event, a planet. A lens chooses by this. */
  readonly type: string;
  /** Which of those it is: a battle, a supergiant. */
  readonly kind: string;
  /** Around which object it is. */
  readonly on: string;
  /** When it was, in years of the calendar. */
  readonly from: number;
  readonly to: number;
  /** In how wide a view, in metres, and in how long a time, in years, it is still worth showing. */
  readonly across: number;
  readonly over: number;
  /** The view in which it is seen best. */
  readonly arrive: { readonly year: number; readonly across: number; readonly at?: LonLat };
  readonly links: readonly Tie[];
  readonly say?: string;
  readonly source: { readonly title: string; readonly url: string };
  /** It came in with many others, and no person has read it. */
  readonly imported?: boolean;
}

/** How two assets have to do with each other, read from one of them. */
export interface Tie {
  readonly as: string;
  readonly to: string;
  readonly name: string;
}

/** A set of assets that are all around one object. */
export interface Shelf {
  readonly on: string;
  readonly atlas: Atlas;
  asset(id: string): Asset | undefined;
}

/** Something that has no place, such as an idea. It is wherever something holds it. */
export interface Placeless {
  readonly asset: Asset;
  holders(year: number): readonly string[];
}
