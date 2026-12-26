/** The curve that the point runs along. It is closed, and it is run through at a pace that changes from place to place. */
import { TAU } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';

/** Once round takes so many beats. */
export const BEATS = 12;

/**
 * The curve is a sum of three turning motions, one, two and three times round. Each has how far it goes across with
 * the cosine and with the sine, and how far down with the cosine and with the sine.
 */
const TURNS = [
  [0.41, -0.03, 0.05, 0.27],
  [-0.04, -0.07, 0.08, -0.03],
  [-0.02, 0.01, 0, 0.035],
] as const;

/** Where the point is after so many beats. */
export function placeAt(beat: number): Dot {
  let [x, y] = [0, 0];
  TURNS.forEach(([a, b, c, d], i) => {
    const angle = ((i + 1) * TAU * beat) / BEATS;
    x += a * Math.cos(angle) + b * Math.sin(angle);
    y += c * Math.cos(angle) + d * Math.sin(angle);
  });
  return [x, y];
}

/** Which way it is going there and how fast: the way it would go in one beat if it neither turned nor changed pace. */
export function velocityAt(beat: number): Dot {
  let [x, y] = [0, 0];
  TURNS.forEach(([a, b, c, d], i) => {
    const turn = ((i + 1) * TAU) / BEATS;
    x += turn * (b * Math.cos(turn * beat) - a * Math.sin(turn * beat));
    y += turn * (d * Math.cos(turn * beat) - c * Math.sin(turn * beat));
  });
  return [x, y];
}

/** The beat at which the point is nearest to a place. It looks only a beat or so either way, so that the point never leaps across. */
export function beatNear([x, y]: Dot, from: number): number {
  const far = (beat: number): number => {
    const [u, v] = placeAt(beat);
    return Math.hypot(u - x, v - y);
  };
  let best = from;
  // first along the whole stretch, and then ever closer about the best that has been found
  for (let step = 0.1; step > 1e-4; step /= 5) {
    const middle = best;
    for (let i = -10; i <= 10; i++) if (far(middle + i * step) < far(best)) best = middle + i * step;
  }
  return best;
}
