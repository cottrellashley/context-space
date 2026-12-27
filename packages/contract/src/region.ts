import type { Event } from './event.ts';
import { type LengthText, metres } from './length.ts';
import { between, type Moment, type MomentText, moment, span, years } from './moment.ts';
import { onGlobe, type Place, type Point, upAt, type Vec3 } from './place.ts';

/** The part of the block that a thing takes up: all the events at which it is there to be seen. */
export interface Region {
  /** The frame that its place is told in. */
  readonly in: string;
  readonly place: Place;
  /**
   * The closest and the widest view in which it is there, in metres across. For a thing that is not at the middle of
   * the view, the width of the view at its own distance counts.
   */
  readonly scale: readonly [closest: LengthText, widest: LengthText];
  /** From when to when. `null` leaves an end open. The last year, month or day is counted in full. */
  readonly time: readonly [from: MomentText | null, to: MomentText | null];
  /**
   * The longest stretch of time that may go by in a second while it is still worth showing. An afternoon does not show
   * while the ice ages run past.
   */
  readonly over?: number | string;
}

/** A region in plain numbers, as the engine and compiled files hold it. */
export interface Bounds {
  readonly in: string;
  /** The middle of the ball that holds it, in metres in the axes of its frame. */
  readonly middle: Vec3;
  /** Infinite when it fills its frame. */
  readonly radius: number;
  readonly closest: number;
  readonly widest: number;
  readonly from: Moment;
  readonly to: Moment;
  /** Years. */
  readonly over: number;
}

/** What has to be known of a frame to put a point in it. */
export interface Globe {
  readonly radii?: readonly [equator: number, pole: number] | undefined;
}

/** A point in metres in the axes of its frame. */
export const pointIn = (frame: Globe, p: Point): Vec3 =>
  frame.radii ? onGlobe(upAt(p[0], p[1]), frame.radii, p[2] ?? 0) : [p[0], p[1], p[2] ?? 0];

/** Turns what a person wrote into numbers. Anything that makes no sense is said in plain words. */
export const boundsOf = (region: Region, frame: Globe): Bounds => {
  const [closest, widest] = [metres(region.scale[0]), metres(region.scale[1])];
  if (!(closest > 0 && widest > closest)) {
    throw new Error(`The scale has to go from the closest view to the widest: ${region.scale.join(' to ')}.`);
  }
  const [from, to] = span(region.time[0], region.time[1]);
  if (!(between(from, to) > 0)) {
    throw new Error(`The time has to go forwards: ${JSON.stringify(region.time)}.`);
  }
  const over = region.over === undefined ? Number.POSITIVE_INFINITY : years(region.over);
  return { in: region.in, ...ballOf(region.place, frame), closest, widest, from, to, over };
};

const ballOf = (place: Place, frame: Globe): { middle: Vec3; radius: number } => {
  if ('all' in place) return { middle: [0, 0, 0], radius: Number.POSITIVE_INFINITY };
  const own = 'radius' in place && place.radius !== undefined ? metres(place.radius) : 0;
  if ('at' in place) return { middle: pointIn(frame, place.at), radius: own };
  const points = place.along.map(([, at]) => pointIn(frame, at));
  if (!points.length) throw new Error('A path needs at least one point.');
  const low = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k]!)));
  const high = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k]!)));
  const middle: Vec3 = [(low[0]! + high[0]!) / 2, (low[1]! + high[1]!) / 2, (low[2]! + high[2]!) / 2];
  const radius = Math.max(
    ...points.map((p) => Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2])),
  );
  return { middle, radius: radius + own };
};

/** Where a thing with a path is at a moment, in metres in the axes of its frame. `known` says if that is a dated point. */
export const alongPath = (
  place: Extract<Place, { along: unknown }>,
  frame: Globe,
  when: Moment,
): { at: Vec3; known: boolean } => {
  const keys = place.along.map(([m, p]) => [moment(m), pointIn(frame, p)] as const);
  const first = keys[0]!;
  const last = keys[keys.length - 1]!;
  if (between(when, first[0]) >= 0) return { at: first[1], known: true };
  if (between(last[0], when) >= 0) return { at: last[1], known: true };
  let i = 0;
  while (between(keys[i + 1]![0], when) > 0) i++;
  const [a, b] = [keys[i]!, keys[i + 1]!];
  const t = between(a[0], when) / between(a[0], b[0]);
  const mix = (k: 0 | 1 | 2) => a[1][k] + (b[1][k] - a[1][k]) * t;
  return { at: [mix(0), mix(1), mix(2)], known: t === 0 || t === 1 };
};

/**
 * Whether a thing is there at an event. This is the law that decides what can be seen and what can be chosen, and
 * nothing else does. `across` is the width of the view at the distance of the thing, and `pace` the years that go by
 * in a second. Whether it is in front of the eye is left to whoever draws.
 */
export const isThere = (b: Bounds, when: Moment, across: number, pace = 0): boolean =>
  across >= b.closest &&
  across <= b.widest &&
  between(b.from, when) >= 0 &&
  between(when, b.to) > 0 &&
  Math.abs(pace) <= b.over;

/** Whether an event at the middle of a thing's frame lies inside its region, in place as well. For lists and tests. */
export const holds = (b: Bounds, e: Event, frame: Globe, pace = 0): boolean => {
  if (e.in !== b.in || !isThere(b, e.when, e.across, pace)) return false;
  const p = pointIn(frame, e.at);
  const d = Math.hypot(p[0] - b.middle[0], p[1] - b.middle[1], p[2] - b.middle[2]);
  return d <= b.radius + e.across / 2;
};
