import type { Mat, Piece, Vec } from '@hkp/solid';

/** What a level is told when it is asked how it looks. */
export interface Seen {
  /** How many pixels one of its units is, at the point that is looked at. */
  readonly px: number;
  /** How tall the page is in its units, at that point. */
  readonly tall: number;
  /** How wide it is. */
  readonly wide: number;
  /** How it is turned to the reader. */
  readonly turn: Mat;
  readonly sec: number;
  readonly dt: number;
  readonly dark: boolean;
}
/** A word that stands beside a thing, for as long as the thing is of a size to be looked at. */
export interface Word {
  readonly name: string;
  readonly at: Vec;
  /** How tall the page is, in units, when it is first there and when it has gone. */
  readonly from: number;
  readonly to: number;
  /** It says how large something is, and is no name. */
  readonly measure?: true;
}
/** How well it is known. What is `drawn` is made up to be like what is known, and nothing is known of the rest. */
export type Sure = 'measured' | 'drawn' | 'unknown';

/**
 * One size of things. The point that the reader goes to is always 0, in every level, and z comes towards the reader at
 * first. So a level has only to be right about what is around that point, and what comes next is already in it.
 */
export interface Level {
  readonly id: string;
  readonly name: string;
  readonly say: string;
  readonly sure: Sure;
  /** Metres in one unit. It is about as large as the thing itself. */
  readonly unit: number;
  /** How tall the page is, in units, when it begins to be drawn and when it is no longer. */
  readonly from: number;
  readonly to: number;
  /** How tall the page is, in units, from where its name stands at the head. */
  readonly named: number;
  readonly words?: readonly Word[];
  begin(seed: number): (seen: Seen) => readonly Piece[];
}
