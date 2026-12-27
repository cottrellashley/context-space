import type { Atlas, LonLat } from '@hkp/finder';

/** Anything in the universe, with its coordinates. Nothing else is needed to put it there. */
export interface Asset {
  readonly id: string;
  readonly name: string;
  /** What it was called at other times, and from when to when. */
  readonly names?: readonly { readonly name: string; readonly from: number; readonly to: number }[];
  /** What it is: a person, an event, a planet. */
  readonly type: string;
  /** Which of those it is: a battle, a supergiant. */
  readonly kind: string;
  /** Everything else that can be said of it in a word. A lens chooses by these, by the type and by the kind. */
  readonly tags: readonly string[];
  /** The object that it belongs to. What has no place of its own has none. */
  readonly on?: string | undefined;
  /** When it was, in years of the calendar. */
  readonly from: number;
  readonly to: number;
  /**
   * In how wide a view, in metres, and in how long a time, in years, it is still worth showing, and in how narrow a view it
   * still means something.
   */
  readonly across: number;
  readonly over: number;
  readonly close?: number | undefined;
  /** The view in which it is seen best, and what to go to if it has no place of its own. */
  readonly arrive: { readonly year: number; readonly across: number; readonly at?: string };
  /** It goes from place to place, so the view can go along with it. */
  readonly goes?: boolean;
  readonly links: readonly Tie[];
  readonly say?: string;
  /** The page that explains it, by name. */
  readonly page?: string;
  readonly source: { readonly title: string; readonly url: string };
  /** It came in with many others, and no person has read it. */
  readonly imported?: boolean;
}

/** What an asset was called at a date. */
export const nameAt = (asset: Asset, year: number): string =>
  asset.names?.findLast((n) => year >= n.from && year < n.to)?.name ?? asset.name;

/** How two assets have to do with each other, read from one of them. */
export interface Tie {
  readonly as: string;
  readonly to: string;
  readonly name: string;
}

/**
 * Something that has no marks on any ground. If it has nothing but its name it is out in space, round the object that it
 * belongs to.
 */
export interface Loose {
  readonly asset: Asset;
  /** Who and what holds it at a date. */
  holders?(year: number): readonly string[];
  /** Where it is on the ground, for something that goes a way that is worked out, such as the yearly way of a bird. */
  where?(year: number): LonLat | undefined;
}

/** A set of assets, from one place. That is what is put into the universe. */
export interface Shelf {
  /** Those that lie on the ground of something, by what they are on. */
  readonly atlases: Readonly<Record<string, Atlas>>;
  readonly loose?: readonly Loose[];
  /** What these are called in other sets. Where one of them is in such a set as well, only the one here is shown. */
  readonly same?: readonly string[];
  asset(id: string): Asset | undefined;
  /** Where one is on the ground at a date, or was last, or will be first. */
  where(id: string, year: number): LonLat | undefined;
}

/** Something that the view can be held on. */
export interface Held {
  /** What holds it: the Moon belongs to the Earth, and the Earth to the Solar System. */
  readonly within?: string | undefined;
  /** Half of how wide it is, in metres, if it has ground to stand on. */
  readonly radius?: number | undefined;
  /** What the records call it, if it has another name here, as the black hole that stands for its type has. */
  readonly record?: string | undefined;
}
