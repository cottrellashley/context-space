import { finds } from './finds/index.ts';
import { lives } from './lives/index.ts';
import type { Name } from './names.ts';
import type { Span } from './pace.ts';
import type { PlaceId } from './places.ts';

/** What a picture has to know of the universe to be drawn: where the reader is, when, and what they look for. */
export interface View {
  readonly place: PlaceId;
  /** Half of how wide the ball is that is held, in metres. */
  readonly radius: number;
  /** Years before 2026, and the same as a year of the calendar. */
  readonly ago: number;
  readonly year: number;
  /** How far off the eye is, and how wide the page is on the ground under it, in metres. */
  readonly high: number;
  readonly across: number;
  /** The middle of the page, in degrees. */
  readonly lon: number;
  readonly lat: number;
  readonly running: boolean;
  /** The reader is on the way to somewhere else. */
  readonly going: boolean;
  /** Seconds since the last time, and in all. */
  readonly dt: number;
  readonly sec: number;
  readonly phone: boolean;
  readonly dark: boolean;
  readonly width: number;
  readonly height: number;
  /** Seconds since the reader last moved the view by hand. */
  readonly idle: number;
  /** A point of the ground on the page, and how squarely it faces the reader: 1 straight on, 0 at the edge. */
  put(
    lon: number,
    lat: number,
  ): { readonly x: number; readonly y: number; readonly face: number } | undefined;
}
/** Ground that faces the reader less than this is too near the edge of the ball to be named. */
export const EDGE_ON = 0.42;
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
  /** What to say at the head of the page instead of what the ground would. */
  readonly heading?: { readonly name: string; readonly say: string } | undefined;
}
/** What only the one who carries the eye can do. Everything else is asked of the universe. */
export interface World {
  /** Keeps something in the middle, a little more in every frame. A hand on the page and a journey both come first. */
  hold(to: { lon: number; lat: number; across: number }, dt: number): void;
  readonly view: View;
}
/** Something that lies on the ground of what is held and is not part of it, such as the people in the records. */
export interface Guest {
  wake?(world: World): void;
  show(view: View): Shown;
  /** How fast it would like time to go, in years before 2026. The slowest wish in view is the one that is kept. */
  spans?(view: View): readonly Span[];
  /** Anything that is different when the wishes are. */
  readonly mood?: string;
  /** A touch on the ground. Says whether it was taken. */
  touch?(view: View, x: number, y: number, spot?: readonly [lon: number, lat: number]): boolean;
}
/** Everything that has been asked in. */
export const guests: Guest[] = [lives, finds];
