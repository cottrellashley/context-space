import type { Covers, Event, Now } from './event.ts';
import { type LengthText, metres } from './length.ts';
import {
  between,
  type Moment,
  type MomentText,
  moment,
  order,
  secondsBetween,
  span,
  years,
} from './moment.ts';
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
   * From when to when it was there for certain, if the ends of `time` are known only roughly. Outside this and inside
   * `time` it was perhaps there, and it is shown as such.
   */
  readonly surely?: readonly [from: MomentText | null, to: MomentText | null];
  /**
   * The longest stretch of time that may go by in a second while it is still worth showing by itself. An afternoon does
   * not show while the ice ages run past. It then counts in a gathered mark, so it is never missing without a word.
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
  readonly surely?: readonly [from: Moment, to: Moment];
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
  const surely = region.surely && span(region.surely[0], region.surely[1]);
  if (surely && !(order(from, surely[0]) <= 0 && order(surely[1], to) <= 0)) {
    throw new Error(
      `It cannot be there for certain outside the time it is there at all: ${JSON.stringify(region.surely)}.`,
    );
  }
  const over = region.over === undefined ? Number.POSITIVE_INFINITY : years(region.over);
  return {
    ...{ in: region.in, ...ballOf(region.place, frame), closest, widest, from, to, over },
    ...(surely && { surely }),
  };
};

const ballOf = (place: Place, frame: Globe): { middle: Vec3; radius: number } => {
  if ('all' in place) return { middle: [0, 0, 0], radius: Number.POSITIVE_INFINITY };
  const own = 'radius' in place && place.radius !== undefined ? metres(place.radius) : 0;
  if ('at' in place) return { middle: pointIn(frame, place.at), radius: own };
  const ends = place.along.map(([, at]) => at);
  if (!ends.length) throw new Error('A path needs at least one point.');
  // over the ground a way bends, so it is followed in small steps, and what bends out between two of them is added
  const points = [pointIn(frame, ends[0]!)];
  let bent = 0;
  for (let i = 1; i < ends.length; i++) {
    for (let k = 1; k <= LEGS; k++) points.push(onWay(frame, ends[i - 1]!, ends[i]!, k / LEGS));
    if (frame.radii) {
      const half = angleOf(upAt(ends[i - 1]![0], ends[i - 1]![1]), upAt(ends[i]![0], ends[i]![1])) / LEGS / 2;
      const high = Math.max(0, ends[i - 1]![2] ?? 0, ends[i]![2] ?? 0);
      bent = Math.max(bent, (frame.radii[0] + high) * (1 - Math.cos(half)));
    }
  }
  const low = [0, 1, 2].map((k) => Math.min(...points.map((p) => p[k]!)));
  const high = [0, 1, 2].map((k) => Math.max(...points.map((p) => p[k]!)));
  const middle: Vec3 = [(low[0]! + high[0]!) / 2, (low[1]! + high[1]!) / 2, (low[2]! + high[2]!) / 2];
  const radius = Math.max(
    ...points.map((p) => Math.hypot(p[0] - middle[0], p[1] - middle[1], p[2] - middle[2])),
  );
  return { middle, radius: radius + bent + own };
};
const LEGS = 16;

const angleOf = (a: Vec3, b: Vec3): number =>
  Math.atan2(
    Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]),
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  );

/** The point so far along the way from a to b, 0 to 1. In space that is a straight line. On a globe it is the shortest way over the ground. */
const onWay = (frame: Globe, a: Point, b: Point, t: number): Vec3 => {
  if (!frame.radii) {
    const [p, q] = [pointIn(frame, a), pointIn(frame, b)];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  }
  const [u, v] = [upAt(a[0], a[1]), upAt(b[0], b[1])];
  const all = angleOf(u, v);
  const s = Math.sin(all);
  // two ends in one place, or right across the globe from each other, where no way is the shortest
  if (s < 1e-12) return pointIn(frame, t < 0.5 ? a : b);
  const [p, q] = [Math.sin((1 - t) * all) / s, Math.sin(t * all) / s];
  const up: Vec3 = [p * u[0] + q * v[0], p * u[1] + q * v[1], p * u[2] + q * v[2]];
  return onGlobe(up, frame.radii, (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * t);
};

/** Where a thing with a path is at a moment, in metres in the axes of its frame. `known` says if that is a dated point. */
export const alongPath = (
  place: Extract<Place, { along: unknown }>,
  frame: Globe,
  when: Moment,
): { at: Vec3; known: boolean } => {
  const keys = place.along.map(([m, p]) => [moment(m), p] as const);
  const first = keys[0]!;
  const last = keys[keys.length - 1]!;
  if (order(when, first[0]) <= 0) return { at: pointIn(frame, first[1]), known: true };
  if (order(last[0], when) <= 0) return { at: pointIn(frame, last[1]), known: true };
  let i = 0;
  while (order(keys[i + 1]![0], when) < 0) i++;
  const [a, b] = [keys[i]!, keys[i + 1]!];
  const t = between(a[0], when) / between(a[0], b[0]);
  return { at: onWay(frame, a[1], b[1], t), known: t === 0 || t === 1 };
};

/** What has to be known of time to say what is there. */
export type Passing = Pick<Now, 'pace' | 'covers'>;

/** A moment at which time is held still. */
export const held = (when: Moment): Pick<Now, 'when' | 'pace' | 'covers' | 'shutter'> => ({
  ...{ when, pace: 0, covers: [when, when], shutter: 0 },
});

/** Somebody may give the ends the wrong way round while time runs back. That must not hide anything. */
const forwards = ([a, b]: Covers): Covers => (order(a, b) > 0 ? [b, a] : [a, b]);

/**
 * How much of a picture's time something was there, 0 to 1. So nothing is too short to be met, however fast time runs:
 * it is shown as faintly as it was brief, and all pictures together show it for as long as it was there. While time is
 * held still, a thing is there or it is not.
 */
export const shareOf = (from: Moment, to: Moment, covers: Covers): number => {
  const [start, end] = forwards(covers);
  const all = secondsBetween(start, end);
  if (!(all > 0)) return order(from, start) <= 0 && order(start, to) < 0 ? 1 : 0;
  const first = Math.max(0, secondsBetween(start, from));
  const last = Math.min(all, secondsBetween(start, to));
  return Math.max(0, last - first) / all;
};

/** Whether a picture meets something at all. What is over in no time, such as a signature, is met by one picture. */
export const isMet = (from: Moment, to: Moment, covers: Covers): boolean => {
  const [start, end] = forwards(covers);
  if (order(from, to) === 0) {
    return order(start, end) < 0 ? order(start, from) <= 0 && order(from, end) < 0 : order(from, start) === 0;
  }
  if (order(start, end) < 0) return order(from, end) < 0 && order(start, to) < 0;
  return order(from, start) <= 0 && order(start, to) < 0;
};

/**
 * Whether a thing is shown by itself at an event. This is the law that decides what can be seen and what can be chosen,
 * and nothing else does. `across` is the width of the view at the distance of the thing. Whether it is in front of the
 * eye is left to whoever draws.
 *
 * What is met but fails here, because the view is too wide or time runs too fast for it, is counted in a gathered mark.
 */
export const isThere = (b: Bounds, now: Passing, across: number): boolean =>
  across >= b.closest &&
  across <= b.widest &&
  Math.abs(now.pace) <= b.over &&
  isMet(b.from, b.to, now.covers);

/** Whether an event lies inside the region of a thing, in place as well. For lists and tests. */
export const holds = (b: Bounds, e: Event & Partial<Passing>, frame: Globe): boolean => {
  if (e.in !== b.in || !isThere(b, { ...held(e.when), ...e }, e.across)) return false;
  const p = pointIn(frame, e.at);
  const d = Math.hypot(p[0] - b.middle[0], p[1] - b.middle[1], p[2] - b.middle[2]);
  return d <= b.radius + e.across / 2;
};
