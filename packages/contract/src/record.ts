import type { Region } from './region.ts';
import type { Track } from './track.ts';

/** The name of a source in the list of sources, and where in it: a page, a table, an address. */
export type SourceRef = string | { readonly source: string; readonly where?: string };

/**
 * How sure it is.
 *
 * - `measured`: seen, counted or written down at the time;
 * - `worked out`: follows from what was measured, by a method that has been published;
 * - `disputed`: those who know it disagree;
 * - `guess`: ours, or an example of what is usual.
 */
export type Sure = 'measured' | 'worked out' | 'disputed' | 'guess';

/**
 * Anything in the block. It says what it is, where and when it was, and where that is known from. How it looks is left
 * to a form.
 */
export interface Record {
  /** The set it belongs to and its name there: `solar-system/disc`, `migration/it-us-1905`. It never changes. */
  readonly id: string;
  /** What it is: `planet`, `battle`, `migration`. The form for that kind draws it, unless it names one of its own. */
  readonly kind: string;
  readonly name: string;
  /**
   * The parts of the block it takes up. Most things have one. A migration is found where it left and where it went, and
   * a book both where it was written and at what it is about.
   */
  readonly regions: readonly { readonly role: Role; readonly region: Region }[];
  readonly tags?: readonly string[];
  readonly sources: readonly SourceRef[];
  readonly sure: Sure;
  /** One or two plain sentences. */
  readonly about?: string;

  /** The form that draws it, if not the one for its kind. */
  readonly form?: string;
  /** The numbers that its form asks for. Any of them can change through time. */
  readonly numbers?: Readonly<{ [name: string]: Track }>;
  /** The files that its form asks for, beside this record. */
  readonly files?: Readonly<{ [name: string]: string }>;
  /** Which way it faces on a globe, in degrees from north. */
  readonly facing?: number;

  /** Whatever else its kind knows. Only the form for that kind reads it. */
  readonly body?: unknown;
}

/** What a region is to a thing. `at`: it is there. `from` and `to`: it went. `about`: it tells of it. `made`: it arose there. */
export type Role = 'at' | 'from' | 'to' | 'about' | 'made';
