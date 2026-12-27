import type { Asset, Seen, Universe } from '@hkp/core';
import type { Kind } from '@hkp/minimap';
import type { Page } from '@hkp/pages';
import type { Line } from './pace.ts';

/** The universe at this moment, for whoever holds it in a page of their own. */
export interface Now {
  /** Years before 2026, and the same in words. */
  readonly ago: number;
  readonly say: string;
  readonly speed: string;
  readonly running: boolean;
  /** It is on the way to somewhere. */
  readonly going: boolean;
  /** How wide the view is, in metres. */
  readonly across: number;
  /** The object that the view is held on, and the thing that the reader is with. */
  readonly object: string;
  readonly with: string;
  /** What is at the head of the picture. */
  readonly name: string;
  readonly told: string;
  /** The type of what fills the page, if it is smaller than the object. */
  readonly type: string | undefined;
}
/**
 * What the universe gives to a page that it stands in as a frame. There it has no bar, no small map, no line of time and no
 * page beside it, because all of those belong to the whole screen.
 */
export interface Inside {
  readonly universe: Universe;
  readonly line: Line;
  now(): Now;
  speedAt(ago: number): number;
  youngest(): number;
  goTo(id: string, year?: number): void;
  /** Another date. At once is for a hand that drags. */
  date(ago: number, atOnce: boolean): void;
  /** Moves time by so many seconds of watching. */
  nudge(seconds: number): void;
  run(on?: boolean): void;
  scale(across: number): void;
  kinds(id: string, ago: number): readonly Kind[];
  nearest(id: string, ago: number): number | undefined;
  thereAt(id: string, ago: number): boolean;
  asset(id: string): Asset | undefined;
  seen(): readonly Seen[];
  plain(id: string): Page | undefined;
  surface(dark: boolean): void;
  /** So many pixels at the right are under something else, and the middle of the picture moves out of the way. */
  cover(right: number): void;
  /** Told when the reader puts a hand on it. */
  ontouch: (() => void) | undefined;
  /** Told when the reader touches a way into the mind, with the place that they come from. */
  onidea: ((idea: string, from?: { place: string; at: readonly [number, number] }) => void) | undefined;
}
/** Whether it is a frame in a page. */
export const isInside = new URLSearchParams(location.search).has('inside');
declare global {
  interface Window {
    inside?: Inside;
  }
}
