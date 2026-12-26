import { type Ago, clamp, ease, extentOf, facing, type Globe, mix } from '@hkp/engine';
import type { Gone } from '../_shared/turning.ts';
import { homeAt } from './home.ts';

/**
 * How the Earth is being held. One plain value, so a page can set it as well as a finger can: a lesson on maps unrolls it by
 * setting `flat`, or sends it there by setting `goal`.
 */
export interface Held {
  /** How far it has been turned to the east of where it would be by itself, in radians. */
  readonly turn: number;
  /** How far it has been tipped towards the reader, to show more of the north, in radians. */
  readonly tilt: number;
  /** How fast it is turning since it was thrown, in radians a second. */
  readonly speed: number;
  /** How far it is unrolled: 0 is a globe and 1 is a flat map. */
  readonly flat: number;
  /** Where `flat` is on its way to. */
  readonly goal: 0 | 1;
  /** Nobody has taken hold of it yet, so it turns by itself. */
  readonly free: boolean;
  /** How far a finger has gone that has hold of it. It is there only as long as the finger is. */
  readonly gone?: Gone;
}

export const START: Held = { turn: 0, tilt: 0, speed: 0, flat: 0, goal: 0, free: true };

/** The radius of the globe, and half the width of the map, in units of the drawing. */
export const RADIUS = 0.5;
const MAP = 0.62;
/** The axis leans as far as the Earth's own does. In radians. */
const LEAN = 0.409;
/** Once round in about seventy seconds, from west to east. In radians a second. */
export const SPIN = (2 * Math.PI) / 70;

/** Put the globe as it is held at a moment. */
export function pose(globe: Globe, held: Held, seconds: number, ago: Ago): Globe {
  const flat = ease(held.flat);
  // the map has its parallels level, so the axis comes upright while it unrolls
  const leaning = 1 - ease(held.flat, 0.05, 0.95);
  const [lon, lat] = homeAt(ago);
  const turned = lon + held.turn - (held.free ? seconds * SPIN : 0);
  const tipped = clamp(lat + held.tilt, -1.5, 1.5) * leaning;
  const size = mix(RADIUS, MAP, flat) / extentOf(1 - flat)[0];
  return globe.set(facing(turned, tipped, LEAN * leaning), 1 - flat, size);
}
