import type { Moment } from './moment.ts';
import type { Vec3 } from './place.ts';

/**
 * Where a view is: a time and a region, and a region is a point and a scale. A view is always at one event, and the
 * same event always gives the same picture.
 */
export interface Event {
  /** The frame that the point is told in, such as `earth` or `solar-system`. */
  readonly in: string;
  /**
   * The point the view is centred on. On a globe: longitude and latitude in degrees, and metres above the ground.
   * In space: x, y and z in metres.
   */
  readonly at: Vec3;
  /** The scale: a ball so many metres across fits the shorter side of the view. */
  readonly across: number;
  /** The time. */
  readonly when: Moment;
}

/**
 * An event, and how it is looked at. This is all there is to say about a view.
 *
 * In space a thing can be turned. Near the ground there is one angle for everything, and `turn` and `lift` wait there
 * until the view is wide again. See `page.ts`.
 */
export interface View extends Event {
  /** Which way the eye looks, in degrees from north, or from the x axis in space. */
  readonly turn: number;
  /** How steeply it looks down, in degrees: 90 is straight down, 0 is level, and less is up from below. */
  readonly lift: number;
  /** The asset that is chosen. The view stays with it as it moves. */
  readonly on?: string;
  /** What kind of thing is looked for. */
  readonly lens?: string;
}

/** From when to when a picture shows. The earlier end comes first, also while time runs back. The later end belongs to the next picture. */
export type Covers = readonly [from: Moment, to: Moment];

/** An event, and how time runs through it while it is drawn. A picture follows from this alone. */
export interface Now extends Event {
  /** Years that go by in a second, less than 0 when time runs back. 0 while it is held still. */
  readonly pace: number;
  /**
   * From when to when this one picture shows, like the open shutter of a camera. `when` is the middle of it. Two pictures
   * that follow one another share an end to the last digit, so nothing is lost between them. While time is held still,
   * both are `when`.
   *
   * What moves faster than this is shown as it is on average. From far away the Earth then has no day and no night, and
   * a planet is the ring that it runs along.
   */
  readonly covers: Covers;
  /** How many years that is. 0 while time is held still. */
  readonly shutter: number;
  /**
   * Beats, for what moves all the time and has no place of its own that anybody knows, such as waves, flames and swirling
   * gas. They come from the date, so one date always looks the same, and they stop when time is held still. After 4,096
   * they start again.
   */
  readonly beat: number;
  /**
   * How many seconds of the date one beat stands for. For waves in a street that is 1. Where a century goes by in a
   * second, the waves would be a blur, so there one beat stands for many. It changes in doublings, and the engine blends
   * them. While time is held still it is the `tempo` of the form.
   */
  readonly stands: number;
}
