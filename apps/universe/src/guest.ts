import { finds } from './finds/index.ts';
import { lives } from './lives/index.ts';
import type { Name } from './names.ts';
import type { Span } from './pace.ts';
import type { PlaceId } from './places.ts';
import type { Fit, Lens } from './universe.ts';

/** What the world tells everything in it, each time it is drawn: where the reader is, when, and what they look for. */
export interface View {
  readonly place: PlaceId;
  /** Years before 2026, and the same as a year of the calendar. */
  readonly ago: number;
  readonly year: number;
  /** How far off the eye is, and how wide the page is on the ground under it, in metres. */
  readonly high: number;
  readonly across: number;
  /** The middle of the page, in degrees. */
  readonly lon: number;
  readonly lat: number;
  readonly lens: Lens;
  readonly running: boolean;
  /** Seconds since the last time, and in all. */
  readonly dt: number;
  readonly sec: number;
  readonly phone: boolean;
  readonly dark: boolean;
  readonly width: number;
  readonly height: number;
  /** Seconds since the reader last moved the view by hand. */
  readonly idle: number;
  /** A point of the ground on the page, or nothing when it is round the back. */
  put(lon: number, lat: number): { readonly x: number; readonly y: number } | undefined;
}
/** A line on the ground, between two points in degrees that are not far apart. */
export interface Stroke {
  readonly from: readonly [lon: number, lat: number];
  readonly to: readonly [lon: number, lat: number];
  /** In pixels. */
  readonly wide: number;
  /** From 0 to 1. */
  readonly dark: number;
  /** Ink, unless it is told to be the highlighter, or as hot as a number from 0 to 1. */
  readonly pen?: 'hi' | number;
}
export interface Shown {
  readonly names?: readonly Name[];
  readonly strokes?: readonly Stroke[];
  /** What to say at the head of the page instead of what the Earth would. */
  readonly heading?: { readonly name: string; readonly say: string };
}
export interface World {
  /** Goes anywhere on the Earth by the way that everything uses. `across` is how wide the page should be there. */
  go(to: { lon: number; lat: number; across: number; year?: number; run?: boolean }): void;
  run(on: boolean): void;
  /** Keeps something in the middle, a little more in every frame. A hand on the page and a journey both come first. */
  hold(to: { lon: number; lat: number; across: number }, dt: number): void;
  /** Says that the reader has chosen something, so that an open page can turn to it. */
  chose(id: string): void;
  readonly view: View;
}
/** Something that lives on the Earth and is not part of it, such as the people in the records. */
export interface Guest {
  /** Where it has anything to show. Without this it is asked whenever the Earth is held. */
  readonly seen?: readonly Fit[];
  wake?(world: World): void;
  show(view: View): Shown;
  /** How fast it would like time to go, in years before 2026. The slowest wish in view is the one that is kept. */
  spans?(view: View): readonly Span[];
  /** Anything that is different when the wishes are. */
  readonly mood?: string;
  /** What the reader is with now, by the name of its record. */
  readonly now?: string | undefined;
  /** Goes to something that it knows, and to a date in years before 2026. Says whether it knows it. */
  open?(id: string, ago?: number): boolean;
  /** Lets go of whatever it was with. */
  leave?(): void;
  /** A touch on the ground. Says whether it was taken. */
  touch?(view: View, x: number, y: number, spot?: readonly [lon: number, lat: number]): boolean;
}
/** Everything that has been asked in. */
export const guests: Guest[] = [lives, finds];
