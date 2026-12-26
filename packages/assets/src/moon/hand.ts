import { clamp, Globe, type Hand, STEP } from '@hkp/engine';
import { FASTEST, followed, type Gone, PUSH, STEEPEST, slower, TIP, tips } from '../_shared/turning.ts';
import { type Held, homeAt, pose, START, strayed, type When } from './pose.ts';
import type { MoonValues } from './values.ts';

/** A globe to do sums with, so that the one that is being drawn is left alone. */
const globe = new Globe();

/** The same Moon, held. How far it has moved by itself becomes its own, so it does not jump. */
function taken(held: Held, when: When): Held {
  const [across, up] = held.free ? strayed(when) : [0, 0];
  return { turn: held.turn + across, tilt: level(held.tilt + up, when), speed: 0, free: false };
}

/** Neither pole goes over the middle. */
function level(tilt: number, when: When): number {
  const [, home] = homeAt(when);
  return clamp(tilt, -STEEPEST - home, STEEPEST - home);
}

/** The same Moon after a finger has gone from one place to another. `gone` is how far it has gone since it took hold. */
function dragged(held: Held, from: Gone, by: Gone, gone: Gone, when: When & { readonly px?: number }): Held {
  const put = (turn: number, tilt: number): void => {
    pose(globe, { ...held, turn, tilt }, when);
  };
  const { turn, tilt } = followed(globe, put, held, from, by, tips(gone, when.px));
  return { ...held, turn, tilt: level(tilt, when) };
}

export const hand: Hand<MoonValues, Held> = {
  hint: 'Drag it to turn it, and see the side that never faces us.',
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
      case 'key':
        switch (gesture.key) {
          case 'left':
            return { ...held, speed: clamp(state.speed - PUSH, -FASTEST, FASTEST) };
          case 'right':
            return { ...held, speed: clamp(state.speed + PUSH, -FASTEST, FASTEST) };
          case 'up':
            return { ...held, tilt: level(held.tilt - TIP, moment) };
          case 'down':
            return { ...held, tilt: level(held.tilt + TIP, moment) };
        }
    }
    return state;
  },
  step(state) {
    const { speed } = state;
    if (speed === 0) return state;
    return { ...state, turn: state.turn + speed * STEP, speed: slower(speed, STEP) };
  },
  // a finger is not so exact that it has to be on the Moon itself
  over: (_, x, y) => Math.hypot(x, y) < 0.53,
};
