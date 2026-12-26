/** How it is held before it is let go, and the path it takes from there. */
import { mix, STEP } from '@hkp/engine';
import { type Arms, armsAt, placesOf } from './arms.ts';
import { METRES } from './facts.ts';
import { advance, type Motion } from './motion.ts';

/** A hair's breadth: a tenth of a millimetre. */
const HAIR = 1e-4 / METRES;

/** The more there is of the second arm, the higher both are lifted. */
export const startAt = (second: number): Motion => [mix(0.36, 2.3, second), mix(0.36, 2.35, second), 0, 0];

/** The same, but for the lower weight, which is a hair's breadth to one side. */
export const hairFrom = ([one, two, v, w]: Motion, arms: Arms): Motion => [one, two + HAIR / arms.two, v, w];

/** Where the lower weight will be after each step: x, y, x, y… */
export interface Ahead {
  readonly path: readonly number[];
  /** How long that path is. */
  readonly length: number;
  /** The same for a pendulum that is let go a hair's breadth away. */
  readonly twin: readonly number[];
}

/** One swing of the simple one, and as much of the double one as it takes for the two paths to part. */
const secondsAhead = (second: number): number => mix(1, 2.56, second);

function pathOf(from: Motion, arms: Arms, steps: number): number[] {
  const path: number[] = [];
  let at = from;
  for (let i = 0; i <= steps; i++) {
    const [, , x, y] = placesOf(arms, at[0], at[1]);
    path.push(x, y);
    at = advance(at, arms);
  }
  return path;
}

function lengthOf(path: readonly number[]): number {
  let length = 0;
  for (let i = 2; i < path.length; i += 2) {
    length += Math.hypot(path[i]! - path[i - 2]!, path[i + 1]! - path[i - 1]!);
  }
  return length;
}

const known = new Map<number, Ahead>();

/** The path it will take once it is let go. It is worked out once, because many drawings ask for the same one. */
export function aheadOf(second: number): Ahead {
  let ahead = known.get(second);
  if (!ahead) {
    const arms = armsAt(second);
    const steps = Math.round(secondsAhead(second) / STEP);
    const start = startAt(second);
    const path = pathOf(start, arms, steps);
    ahead = { path, length: lengthOf(path), twin: pathOf(hairFrom(start, arms), arms, steps) };
    // while the reader changes `second` every drawing wants another path, and the old ones are not needed again
    if (known.size > 24) known.clear();
    known.set(second, ahead);
  }
  return ahead;
}
