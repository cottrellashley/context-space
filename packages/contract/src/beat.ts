/**
 * Movement that a person can watch, whatever the pace.
 *
 * Waves take seconds and the planets take years. When a thousand years go by in a second, both are far too quick to
 * see. So what is shown is slowed: one beat, or one round, then stands for 2, 4, 8 or more of the real ones. How many
 * is worked out from the date and the pace alone. So the same date at the same pace always looks the same, going back
 * shows it all backwards, and holding time still holds everything.
 */
import type { Now } from './event.ts';
import { BANG, DAYS, daysOf, type Moment, SECONDS } from './moment.ts';

/** After so many beats they start again, because a graphics chip cannot tell seconds apart in larger numbers. */
export const BEATS = 4096;

/** A round is shown no quicker than about this many seconds, unless something else is asked for. */
const WATCHABLE = 8;

/** One showing, and the next slower one that it blends into. The angle leaps from one to the other, so blend pictures and not angles. */
export interface Beating {
  readonly beat: number;
  readonly stands: number;
  readonly next: number;
  /** How much of the next one to show, 0 to 1. Mostly 0. */
  readonly mix: number;
}

/**
 * The beat of a date. `fine` is how many seconds to add to it, because a decimal year from long ago cannot tell seconds
 * apart. The engine works this out for every picture and blends the two, so a form reads `now.beat` and is done.
 */
export const beatOf = (when: Moment, pace: number, fine = 0): Beating => {
  const { step, mix } = slowed(Math.abs(pace) * SECONDS);
  const at = (k: number): number => {
    const stands = 2 ** k;
    const all = BEATS * stands;
    // each part is put inside the round first, so that nothing is lost by adding small to large
    const [whole, rest] =
      typeof when === 'number' ? [daysOf(when) * 86_400, 0] : [daysOf(BANG) * 86_400, when.bang * SECONDS];
    return within(within(whole, all) + within(rest, all) + within(fine, all), all) / stands;
  };
  return { beat: at(step), stands: 2 ** step, next: at(step + 1), mix };
};

export interface Turning {
  /** How far round it is, 0 to 1. */
  readonly round: number;
  /** How many real rounds one round on the screen stands for. 1 is the thing itself. */
  readonly stands: number;
  /** How far round the next slower showing is, and how much of that one to show, 0 to 1. Mostly 0. */
  readonly next: number;
  readonly mix: number;
}

/**
 * How far round something is that turns once in `period` years, counted from noon on 1 January 2000. While a round
 * takes long enough to be seen, this is the true angle. Things that belong together, such as the planets of one star,
 * have to be slowed together, or the slow ones would seem as quick as the quick ones: give the period of the quickest
 * as `with`.
 */
export const turning = (now: Pick<Now, 'when' | 'pace'>, period: number, quickest = period): Turning => {
  const { step, mix } = slowed((Math.abs(now.pace) / Math.abs(quickest)) * WATCHABLE, 0);
  const at = (k: number): number => {
    const days = period * DAYS * 2 ** k;
    const [whole, rest] =
      typeof now.when === 'number' ? [daysOf(now.when), 0] : [daysOf(BANG), now.when.bang * DAYS];
    return within(within(whole, Math.abs(days)) / days + within(rest, Math.abs(days)) / days, 1);
  };
  return { round: at(step), stands: 2 ** step, next: at(step + 1), mix };
};

/** By how many doublings to slow what is so many times too quick, and how far the next one has come in. */
const slowed = (times: number, least = -1000): { step: number; mix: number } => {
  const x = times > 0 ? Math.log2(times) + 0.5 : least === 0 ? 0 : 0.5;
  const step = Math.floor(x);
  if (step < least) return { step: least, mix: 0 };
  // late and soon over, so that nearly always one of them is seen by itself
  const t = Math.max(0, (x - step - 0.75) * 4);
  return { step, mix: t * t * (3 - 2 * t) };
};

/** What is left of a number after whole rounds, never less than 0. */
const within = (x: number, round: number): number => {
  const rest = x % round;
  return rest < 0 ? rest + round : rest;
};
