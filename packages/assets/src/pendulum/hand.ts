/** What a reader can do to it. */
import type { Hand } from '@hkp/engine';
import { armsAt } from './arms.ts';
import type { pendulum } from './facts.ts';
import { thrown, weightAt } from './hold.ts';
import { leaving, lifted, type Swing, step, waiting } from './swing.ts';

/** How near to a weight a finger has to come, in pixels. It moves, so this is generous. */
const REACH = 30;

const under = (is: Swing, x: number, y: number) =>
  weightAt(armsAt(is.second), [...is.past, is.at[0], is.at[1]], x, y);

/** `null` is a pendulum that nothing has happened to yet. It has been lifted, and is about to be let go. */
export const hand: Hand<typeof pendulum.values, Swing | null> = {
  hint: 'Take hold of a weight and let it go.',
  start: null,
  runs: true,
  over(state, x, y, { now, px }) {
    const is = state ?? waiting(now.second, 0);
    return under(is, x, y).far < Math.max(armsAt(is.second).big, REACH / px);
  },
  on(state, gesture, { now }) {
    const is = state ?? waiting(now.second, 0);
    switch (gesture.kind) {
      case 'grab': {
        const { finger } = under(is, gesture.x, gesture.y);
        return { ...is, doing: 'held', since: 0, finger, twin: leaving(is.twin) };
      }
      case 'drag':
        return is.finger ? { ...is, finger: { ...is.finger, x: gesture.x, y: gesture.y } } : is;
      case 'release': {
        if (!is.finger) return is;
        const at = thrown(is.at, armsAt(is.second), is.finger.on, gesture.vx, gesture.vy);
        return { ...is, doing: 'thrown', since: 0, at, finger: null };
      }
      case 'tap':
        return lifted(is);
      case 'key':
        return gesture.key === 'enter' ? lifted(is) : is;
    }
  },
  step: (state, { now }) => step(state, now.second),
};
