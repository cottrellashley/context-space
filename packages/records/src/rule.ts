import type { LonLat } from './ground.ts';
import { apart, EARTH } from './ground.ts';
import type { Entry } from './types.ts';
import type { Records } from './world.ts';

/** What the universe is set to. The reader changes the first four, and the rest follows from them. */
export interface State {
  /** The object that is held: the Earth, a star, the galaxy. */
  readonly object: string;
  /** How wide the view is, in metres. */
  readonly across: number;
  /** A year of the calendar, with its fraction. */
  readonly year: number;
  /** A lens from `lenses.json`, or any tag. Left out, everything. */
  readonly lens?: string;
  /**
   * How many years on either side of the date hold as much change as a person can take in. A slow clock is about days, and
   * a fast one about ages.
   */
  readonly stretch: number;
  /** What was touched last. It and all that it is tied to stay in sight, so that a page can show what it speaks of. */
  readonly picked?: string;
  /** What is in the middle of the view, on an object with a ground, and how far from it one can see, in metres. */
  readonly at?: LonLat;
  readonly reach?: number;
}

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** Whole up to a limit, and gone at twice that. */
const upTo = (x: number, limit: number): number => ease(1 + Math.log2(limit / x));
/** The straight line between two points of the ground that are so many metres apart along it, in Earth radii. */
const chord = (metres: number): number => 2 * Math.sin(Math.min(Math.PI, metres / EARTH) / 2);
const EDGE = 1.15;

/** Scale, clock and lens: whether it is worth showing. What is picked is always worth it, and so is what it is tied to. */
function worthy(records: Records, e: Entry, s: State): number {
  if (s.picked) {
    const picked = records.get(s.picked);
    if (picked && (picked === e || records.tied(picked).some((t) => t.other === e))) return 1;
  }
  if (!records.through(e, s.lens)) return 0;
  const { across, over, close } = e.matters;
  return upTo(s.across, across) * upTo(s.stretch, over) * (close ? upTo(close, s.across) : 1);
}

/** Whether it is there at this date. A moment is seen a little before and longer after, or the clock would run past it. */
function there(from: number, to: number, s: State): number {
  if (s.year >= from && s.year <= to) return 1;
  // the longer it lasts, the less it needs this
  const spare = Math.max(s.stretch * 0.02, s.stretch - (to - from));
  return s.year < from ? ease(1 - (from - s.year) / (spare * 0.15)) : ease(1 - (s.year - to) / (spare * 1.5));
}

/**
 * How strongly an asset is there, from 0 to 1. This is the whole of the rule: each part can only take away, and none of
 * them knows what the asset is. A finder that does the same for millions has to agree with it.
 */
export function strength(records: Records, e: Entry, s: State): number {
  let k = worthy(records, e, s);
  if (k <= 0) return 0;
  // what has no place of its own, such as an idea or an electron, is as strongly there as the strongest of its holders.
  // The lens asks about the idea, and not about who has it
  if (!e.where) {
    const { lens: _, ...bare } = s;
    return (
      k * Math.max(0, ...records.holders(e, s.year).map((h) => (h.where ? strength(records, h, bare) : 0)))
    );
  }
  const { from, to } = records.span(e);
  const where = records.where(e, Math.min(to, Math.max(from, s.year)));
  // while nobody knows where somebody was, there is no place to show them in. What is over is where it was last
  if (!where && s.year >= from && s.year <= to) return 0;
  // somebody who has gone to the Moon belongs to it while they are there
  const object = (!e.within && where?.on) || records.objectOf(e) || '';
  // what is on the ground of a world is seen only there, and what is in space from everything that is inside it too
  const seen = where?.ground
    ? object === s.object
    : records.within(s.object).includes(object) || e.id === s.object;
  if (!seen) return 0;
  k *= there(from, to, s);
  if (k <= 0 || !s.at || !s.reach) return k;
  if (!where?.ground) return k;
  const reach = (s.reach * EARTH) / records.radius(s.object);
  return k * ease((1 - chord(apart(s.at, where.ground)) / chord(reach * EDGE)) / (1 - 1 / EDGE));
}

/** Whether there is something behind it: a page, or words of its own. A bare name has nothing. */
export const opens = (e: Entry): boolean => !!(e.page || e.say);
/** Whether it can be touched. What is half gone can not. */
export const touchable = (e: Entry, k: number): boolean => k >= 0.5 && opens(e);
