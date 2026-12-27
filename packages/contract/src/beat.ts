/**
 * Time for what moves all the time and has no angle of its own that anybody knows: waves, flames, swirling gas.
 *
 * Waves take seconds. When a thousand years go by in a second they are far too quick to see. So one beat then stands for
 * 2, 4, 8 or more of the real ones. How many is worked out from the date and the pace alone, so the same date at the
 * same pace always looks the same, going back shows it all backwards, and holding time still holds everything.
 *
 * It is only for texture. Whatever has a true place on a date is shown there, at any pace: see `swept`.
 */
import { DAY, type Moment, SECONDS } from './moment.ts';

/** After so many beats they start again, because a graphics chip cannot tell seconds apart in larger numbers. */
export const BEATS = 4096;

/** One showing, and the next slower one that it blends into. The two are far apart, so blend what they show and not the beats. */
export interface Beating {
  readonly beat: number;
  /** How many seconds of the date one beat stands for. */
  readonly stands: number;
  readonly next: number;
  /** How much of the next one to show, 0 to 1. Mostly 0. */
  readonly mix: number;
}

/**
 * The beat of a date. `tempo` is how many seconds of the date one beat stands for while time is held still, or runs
 * slower than that: 1 for waves, a year for a disc of gas. It belongs to the thing. So a held picture never depends on
 * how fast time ran before. The engine works this out for every picture and blends the two showings.
 */
export const beatOf = (when: Moment, pace: number, tempo = 1): Beating => {
  const { step, mix } = slowed((Math.abs(pace) * SECONDS) / tempo);
  const at = (k: number): number => {
    const stands = tempo * 2 ** k;
    const all = BEATS * stands;
    // the days are put inside the round first, so that nothing is lost by adding small to large
    return within(within(when.day * DAY, all) + when.second, all) / stands;
  };
  return { beat: at(step), stands: tempo * 2 ** step, next: at(step + 1), mix };
};

/** By how many doublings to slow what is so many times too quick, and how far the next one has come in. */
const slowed = (times: number): { step: number; mix: number } => {
  const x = times > 0 ? Math.log2(times) + 0.5 : 0;
  if (!(x > 0)) return { step: 0, mix: 0 };
  const step = Math.floor(x);
  // late and soon over, so that nearly always one of them is seen by itself
  const t = Math.max(0, (x - step - 0.75) * 4);
  return { step, mix: t * t * (3 - 2 * t) };
};

/** What is left of a number after whole rounds, from 0 up to one round. */
export const within = (x: number, round: number): number => {
  const rest = x % round;
  if (rest >= 0) return rest + 0;
  // a hair less than nothing can round up to a whole round
  return rest + round < round ? rest + round : 0;
};
