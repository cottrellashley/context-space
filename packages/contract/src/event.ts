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

/** An event, and how it is looked at. This is all there is to say about a view. */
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

/** An event, and how time runs through it while it is drawn. */
export interface Now extends Event {
  /** Years that go by in a second. 0 when time stands still. */
  readonly pace: number;
  /**
   * Years that this one picture covers, like the shutter of a camera. What moves faster than this is shown as it is on
   * average: from far away the Earth has no day and no night.
   */
  readonly shutter: number;
  /**
   * Seconds. Only for movement that is far too fast for the date, such as swirling gas or waves. It never says where a
   * thing is or what state it is in, because that comes from the date alone.
   */
  readonly beat: number;
}
