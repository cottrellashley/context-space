/** What it does by itself, a step at a time. */
import { STEP } from '@hkp/engine';
import { type Arms, armsAt, placesOf } from './arms.ts';
import { type Finger, gripOf, nearest } from './hold.ts';
import { advance, energyOf, type Grip, type Motion } from './motion.ts';
import { hairFrom, startAt } from './start.ts';

/** All that has happened to it and still matters. */
export interface Swing {
  /** The value it was last moved with. When the reader changes it, the pendulum is lifted and let go again. */
  readonly second: number;
  /** It is lifted to its start, waits there and swings. Or a finger has held it, and then it is thrown. */
  readonly doing: 'lifted' | 'waits' | 'swings' | 'held' | 'thrown';
  /** For how many steps it has been doing that. */
  readonly since: number;
  readonly at: Motion;
  /** Which way the arms pointed after every other step, the latest last: one, two, one, two… */
  readonly past: readonly number[];
  readonly twin: Twin | null;
  readonly finger: Finger | null;
}

/** A second pendulum, let go a hair's breadth from the first. */
export interface Twin {
  readonly at: Motion;
  readonly past: readonly number[];
  /** For how many steps the two have gone separate ways. */
  readonly parted: number;
}

/** How much of its path is remembered: 1.6 seconds, in steps. */
export const MEMORY = 1.6 / STEP;
/** The time it takes for its path to be drawn, once it has been lifted, and then the time until it is let go. */
export const DRAWN = 0.8 / STEP;
const WAITS = DRAWN + 0.6 / STEP;
/** When the two have been apart for so long the twin thins out, and comes again out of the first. */
export const LEAVES = 4 / STEP;
export const GONE = LEAVES + 0.5 / STEP;
/** The two have parted when their weights are this far from each other. */
const APART = 0.05;
/** How gently it is lifted. */
const LIFT = 7;
/** With less energy than this nobody can see it move. */
const REST = 1e-6;

export const waiting = (second: number, since: number): Swing => ({
  second,
  doing: 'waits',
  since,
  at: startAt(second),
  past: [],
  twin: null,
  finger: null,
});

export function step(state: Swing | null, second: number): Swing {
  let is = state ?? waiting(second, DRAWN);
  if (is.second !== second) is = { ...(is.doing === 'held' ? is : lifted(is)), second };
  const arms = armsAt(second);
  switch (is.doing) {
    case 'lifted':
      return rise(is, arms);
    case 'waits':
      return is.since < WAITS ? { ...is, since: is.since + 1 } : { ...is, doing: 'swings', since: 0 };
    case 'held':
      return move(is, arms, gripOf(is.finger!, is.at, arms));
    case 'swings':
    case 'thrown':
      return energyOf(is.at, arms) < REST && !is.twin?.parted ? is : move(is, arms);
  }
}

/** Take it up again, from wherever it is. */
export const lifted = (is: Swing): Swing =>
  is.doing === 'lifted' ? is : { ...is, doing: 'lifted', since: 0, finger: null, twin: leaving(is.twin) };

/** A twin that is still one with the first is not missed. One that has gone its own way needs time to leave. */
export const leaving = (twin: Twin | null): Twin | null =>
  twin?.parted ? { ...twin, parted: Math.max(twin.parted, LEAVES) } : null;

function rise(is: Swing, arms: Arms): Swing {
  const [a, b] = startAt(is.second);
  const [one, two] = [nearest(a, is.at[0]), nearest(b, is.at[1])];
  const at = advance(is.at, arms, { grip: { one, two, firm: LIFT } });
  const left = Math.abs(at[0] - one) + Math.abs(at[1] - two) + Math.abs(at[2]) + Math.abs(at[3]);
  // it is let go from the very same place every time, so that it goes the very same way
  if (left < 0.004) return waiting(is.second, 0);
  return { ...is, at, since: is.since + 1, twin: follow(is.twin, at, arms, is.since) };
}

function move(is: Swing, arms: Arms, grip?: Grip): Swing {
  const at = advance(is.at, arms, { grip });
  const since = is.since + 1;
  const born = is.doing === 'held' ? null : { at: hairFrom(at, arms), past: [], parted: 0 };
  return {
    ...is,
    at,
    since,
    past: remember(is.past, at, since),
    twin: is.twin ? follow(is.twin, at, arms, since) : born,
  };
}

function follow(twin: Twin | null, first: Motion, arms: Arms, since: number): Twin | null {
  if (!twin || twin.parted > GONE) return null;
  const at = advance(twin.at, arms);
  const [, , x, y] = placesOf(arms, first[0], first[1]);
  const [, , u, v] = placesOf(arms, at[0], at[1]);
  const parted = twin.parted > 0 || Math.hypot(x - u, y - v) > APART ? twin.parted + 1 : 0;
  return { at, past: remember(twin.past, at, since), parted };
}

const remember = (past: readonly number[], [one, two]: Motion, since: number): readonly number[] =>
  since % 2 ? past : [...past.slice(Math.max(0, past.length + 2 - MEMORY)), one, two];
