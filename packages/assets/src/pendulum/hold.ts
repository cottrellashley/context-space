/** A finger on a weight: which weight it has, where that puts the arms, and how fast they go when it lets go. */
import { clamp, STEP, TAU } from '@hkp/engine';
import { type Arms, placesOf } from './arms.ts';
import { energyOf, type Grip, type Motion } from './motion.ts';

export interface Finger {
  readonly on: 1 | 2;
  readonly x: number;
  readonly y: number;
  /** From the finger to the middle of the weight, so that the weight does not jump to the finger. */
  readonly dx: number;
  readonly dy: number;
}

/** How hard a finger holds on. */
const HOLD = 150;
/** A finger is late for what moves, so where a weight was up to a quarter of a second ago will do. In steps. */
const LATE = 0.25 / STEP;
/** The furthest to one side that a weight can be taken and still be in the picture. */
const WIDE = 0.6;

/** The same direction, as few turns as possible away from another one. */
export const nearest = (angle: number, to: number): number => angle + TAU * Math.round((to - angle) / TAU);

/** The weight nearest to a finger, now or a moment ago, and how far away it is. */
export function weightAt(
  arms: Arms,
  past: readonly number[],
  x: number,
  y: number,
): { readonly finger: Finger; readonly far: number } {
  let best = { finger: { on: 1 as 1 | 2, x, y, dx: 0, dy: 0 }, far: Number.POSITIVE_INFINITY };
  const consider = (on: 1 | 2, dx: number, dy: number): void => {
    const far = Math.hypot(dx, dy);
    if (far < best.far) best = { finger: { on, x, y, dx, dy }, far };
  };
  const seen = past.slice(-LATE);
  for (let i = 0; i < seen.length; i += 2) {
    const [x1, y1, x2, y2] = placesOf(arms, seen[i]!, seen[i + 1]!);
    consider(1, x1 - x, y1 - y);
    // there is no second weight to take hold of until it has come out of the first
    if (arms.two > arms.big) consider(2, x2 - x, y2 - y);
  }
  return best;
}

/** How far to one side the arms can go, in radians. Once they are short enough they can go right round. */
function roomOf({ one, two, small }: Arms): number {
  const far = one + two + small;
  return far > WIDE ? Math.asin(WIDE / far) : Math.PI;
}

/** Where a finger wants the arms. */
export function gripOf(finger: Finger, at: Motion, arms: Arms): Grip {
  const { one: a, two: b } = arms;
  const x = finger.x + finger.dx;
  const y = finger.y + finger.dy - arms.pivot;
  const room = roomOf(arms);
  const way = clamp(Math.atan2(x, y), -room, room);
  if (finger.on === 1) return { one: nearest(way, at[0]), firm: HOLD };
  // The arms make a triangle with the way to the weight. It can bend to either side, and bends as little as it can.
  const far = clamp(Math.hypot(x, y), Math.abs(a - b) + 0.01, a + b - 1e-4);
  const bend = Math.acos(clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1));
  const [left, right] = [nearest(way - bend, at[0]), nearest(way + bend, at[0])];
  const one = Math.abs(left - at[0]) < Math.abs(right - at[0]) ? left : right;
  const two = Math.atan2(far * Math.sin(way) - a * Math.sin(one), far * Math.cos(way) - a * Math.cos(one));
  return { one, two: nearest(two, at[1]), firm: HOLD };
}

/** How it goes on when a weight is let go by a finger that was moving, as nearly the finger's way as the arms allow. */
export function thrown([one, two, , w]: Motion, arms: Arms, on: 1 | 2, vx: number, vy: number): Motion {
  const { one: a, two: b } = arms;
  // how fast the finger went in the direction that each arm can turn
  const first = vx * Math.cos(one) - vy * Math.sin(one);
  const second = vx * Math.cos(two) - vy * Math.sin(two);
  if (on === 1) return calmed([one, two, first / a, w], arms);
  // Two arms in one line cannot move a weight along it. So this is least squares, and a little less than exact.
  const cos = Math.cos(one - two);
  const k = 1.02;
  const by = 1 / (k * k - cos * cos);
  return calmed(
    [one, two, ((k * first - cos * second) * by) / a, ((k * second - cos * first) * by) / b],
    arms,
  );
}

/** Slowed down, if it would swing out of the picture or be too quick to see. */
function calmed([one, two, v, w]: Motion, arms: Arms): Motion {
  const room = roomOf(arms);
  const most = energyOf([room, room, 0, 0], arms) * (room < Math.PI ? 1 : 2);
  const still = energyOf([one, two, 0, 0], arms);
  const moving = energyOf([one, two, v, w], arms) - still;
  const by = moving > 0 ? Math.sqrt(clamp((most - still) / moving)) : 1;
  return [one, two, v * by, w * by];
}
