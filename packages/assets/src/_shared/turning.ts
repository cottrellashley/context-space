import { clamp, ease, type Globe, mix } from '@hkp/engine';

/** How far a globe has been turned to the east, and how far it has been tipped towards the reader, in radians. */
export interface Turned {
  readonly turn: number;
  readonly tilt: number;
}

/** How long a throw takes to lose most of its speed, in seconds. */
const SLOWS = 1.5;
/** Slower than this it is at rest, and it is never thrown faster than that. In radians a second. */
const REST = 0.012;
export const FASTEST = 7;
/** One press of a key. */
export const PUSH = 1;
export const TIP = 0.14;
/** Neither pole goes over the middle. */
export const STEEPEST = 1.45;

/**
 * How steeply a finger goes, up or down for every step to the side, when it begins to tip a globe besides turning it, and when it does
 * so with its whole weight.
 */
const STEEP = [0.27, 0.7] as const;
/** At these heights on the screen a globe goes over into a map that is moved about under the finger. In pixels. */
const MAP = [700, 1600] as const;

/** How far a finger has gone since it took hold of something, to the right and down, in units of the drawing. */
export type Gone = readonly [x: number, y: number];

/**
 * How much a finger tips a globe, from 0 to 1. One that goes sideways spins it on its axis, as it would on its stand, and leaves that
 * leaning as it is. Otherwise every such stroke would bring a pole a little nearer, until it was in the middle.
 */
export const tips = ([x, y]: Gone, px = 0): number =>
  Math.max(ease(Math.abs(y) / Math.max(Math.abs(x), 1e-9), ...STEEP), ease(px, ...MAP));

/** The speed after so many seconds, for what has been thrown. */
export function slower(speed: number, seconds: number): number {
  const left = speed * Math.exp(-seconds / SLOWS);
  return Math.abs(left) < REST ? 0 : left;
}

/**
 * Turn and tip a globe so that the place which was under the finger is under it again. `put` brings the globe to where it would be
 * for a turn and a tilt. On a globe that is seen from far away there is no plain sum for that, so it is found by trying: which way
 * does the place go for a little more turn, and for a little more tilt (Levenberg, 1944). Close to the edge a place hardly moves on
 * the page however far the globe turns, and there the globe moves as if it were held in the middle.
 *
 * With less `tipping` than 1 the place goes less to where the finger is and more along its own parallel, until it is only straight
 * above or below the finger, and the globe is only turned.
 */
export function followed(
  globe: Globe,
  put: (turn: number, tilt: number) => void,
  held: Turned,
  [fromX, fromY]: readonly [number, number],
  [dx, dy]: readonly [number, number],
  tipping = 1,
): Turned {
  put(held.turn, held.tilt);
  const { size, round } = globe;
  const inside = round < 1 || Math.hypot(fromX, fromY) < size * 0.86;
  const place = (inside && globe.find(fromX, fromY)) || globe.find(0, 0);
  if (!place) return held;
  globe.see(place);
  const [atX, atY] = [globe.x, globe.y];
  let { turn, tilt } = held;
  const little = 1e-3;
  put(turn + little, tilt);
  globe.see(place);
  // how steeply its parallel runs on the page
  const slope = globe.x === atX ? 0 : clamp((globe.y - atY) / (globe.x - atX), -1, 1);
  const [toX, toY] = [atX + dx, atY + mix(slope * dx, dy, tipping)];
  for (let i = 0; i < 3; i++) {
    put(turn, tilt);
    globe.see(place);
    const [x, y] = [globe.x, globe.y];
    const [offX, offY] = [toX - x, toY - y];
    put(turn + little, tilt);
    globe.see(place);
    const [ax, ay] = [(globe.x - x) / little, (globe.y - y) / little];
    put(turn, tilt + little);
    globe.see(place);
    const [bx, by] = tipping > 0 ? [(globe.x - x) / little, (globe.y - y) / little] : [0, 0];
    const give = 0.012 * size * size;
    const aa = ax * ax + ay * ay + give;
    const bb = bx * bx + by * by + give;
    const ab = ax * bx + ay * by;
    const a = ax * offX + ay * offY;
    const b = bx * offX + by * offY;
    const whole = aa * bb - ab * ab;
    turn += clamp((a * bb - b * ab) / whole, -0.6, 0.6);
    tilt += clamp((b * aa - a * ab) / whole, -0.6, 0.6);
  }
  return { turn, tilt };
}
