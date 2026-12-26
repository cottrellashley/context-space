import { type Ago, clamp, Globe, type Hand, STEP } from '@hkp/engine';
import { FASTEST, followed, type Gone, PUSH, STEEPEST, slower, TIP, tips } from '../_shared/turning.ts';
import { homeAt } from './home.ts';
import { type Held, pose, SPIN, START } from './pose.ts';
import type { EarthValues } from './values.ts';

/** A globe to do sums with, so that the one that is being drawn is left alone. */
const globe = new Globe();

interface When {
  readonly ago: Ago;
  readonly seconds: number;
  /** How tall it is on the screen, if that is known. */
  readonly px?: number;
}

/** How long it takes to unroll, in seconds. */
const UNROLLS = 1.35;

/** The same Earth, held. What it has turned by itself since the page was opened becomes its own, so it does not jump. */
const taken = ({ turn, tilt, flat, goal, free }: Held, { seconds }: When): Held => ({
  turn: free ? turn - seconds * SPIN : turn,
  tilt,
  speed: 0,
  flat,
  goal,
  free: false,
});

/** The same Earth after a finger has gone from one place to another. `gone` is how far it has gone since it took hold. */
function dragged(held: Held, from: Gone, by: Gone, gone: Gone, { ago, seconds, px }: When): Held {
  const put = (turn: number, tilt: number): void => {
    pose(globe, { ...held, turn, tilt }, seconds, ago);
  };
  const { turn, tilt } = followed(globe, put, held, from, by, tips(gone, px));
  return { ...held, turn, tilt: level(tilt, ago) };
}

/** Neither pole goes over the middle. */
function level(tilt: number, ago: Ago): number {
  const [, home] = homeAt(ago);
  return clamp(tilt, -STEEPEST - home, STEEPEST - home);
}

export const hand: Hand<EarthValues, Held> = {
  hint: 'Drag it to turn it. Touch it to unroll it into a map.',
  start: START,
  on(state, gesture, moment) {
    const held = taken(state, moment);
    const [far, down] = state.gone ?? [0, 0];
    switch (gesture.kind) {
      case 'grab':
        return held;
      case 'drag': {
        const { x, y, dx, dy } = gesture;
        const gone = [far + dx, down + dy] as const;
        return { ...dragged(held, [x - dx, y - dy], [dx, dy], gone, moment), gone };
      }
      case 'release': {
        const { x, y, vx, vy } = gesture;
        if (vx === 0 && vy === 0) return held;
        const soon = 1 / 60;
        const next = dragged(held, [x, y], [vx * soon, vy * soon], [far, down], moment);
        return { ...held, speed: clamp((next.turn - held.turn) / soon, -FASTEST, FASTEST) };
      }
      case 'tap':
        return { ...held, goal: held.goal === 1 ? 0 : 1 };
      case 'key':
        switch (gesture.key) {
          case 'left':
            return { ...held, speed: clamp(state.speed - PUSH, -FASTEST, FASTEST) };
          case 'right':
            return { ...held, speed: clamp(state.speed + PUSH, -FASTEST, FASTEST) };
          case 'up':
            return { ...held, tilt: level(held.tilt - TIP, moment.ago) };
          case 'down':
            return { ...held, tilt: level(held.tilt + TIP, moment.ago) };
          case 'enter':
            return { ...held, goal: held.goal === 1 ? 0 : 1 };
        }
    }
    return state;
  },
  step(state) {
    const { speed, flat, goal } = state;
    if (speed === 0 && flat === goal) return state;
    const left = goal - flat;
    const most = STEP / UNROLLS;
    return {
      ...state,
      turn: state.turn + speed * STEP,
      speed: slower(speed, STEP),
      flat: Math.abs(left) <= most ? goal : flat + Math.sign(left) * most,
    };
  },
  over(state, x, y, { ago, seconds }) {
    pose(globe, state, seconds, ago);
    // a finger is not so exact that it has to be on the globe itself
    if (globe.round >= 1) return Math.hypot(x, y) < globe.size * 1.06;
    return globe.find(x * 0.95, y * 0.95) !== undefined;
  },
};
