import { within } from './beat.ts';
import type { Now } from './event.ts';
import { DAY, DAYS } from './moment.ts';

/**
 * Where something is that goes round, such as a planet or the hand of a clock. The angle is the true one for the date,
 * at any pace. When time runs so fast that one picture covers a good part of a round, or many, the thing is no longer in
 * one place. Then it is drawn as the band that it sweeps, and never as if it went round at a speed that it did not have.
 */
export interface Swept {
  /** How far round it is at the date, 0 to 1. */
  readonly round: number;
  /** How many rounds go by in this picture, half of them before the date and half after. 0 while time is held still. */
  readonly arc: number;
}

/**
 * For something that goes round once in so many days, and the other way if they are less than 0. `start` is how far round
 * it was at noon on 1 January 2000.
 */
export const swept = (now: Pick<Now, 'when' | 'shutter'>, days: number, start = 0): Swept => {
  const once = Math.abs(days);
  const rest = within(within(now.when.day, once) + now.when.second / DAY - 0.5, once);
  return { round: within(rest / days + start, 1), arc: (now.shutter * DAYS) / once };
};
