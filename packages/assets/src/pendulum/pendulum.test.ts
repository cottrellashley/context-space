import { type Moment, STEP, TAU, valuesOf } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { armsAt, placesOf } from './arms.ts';
import { METRES, pendulum } from './facts.ts';
import { hand } from './hand.ts';
import { advance, energyOf, type Motion } from './motion.ts';
import { aheadOf } from './start.ts';
import type { Swing } from './swing.ts';

const momentAt = (second: number): Moment<typeof pendulum.values> => ({
  now: valuesOf(pendulum, [0, 0], 300, second) as typeof pendulum.values,
  ago: 0,
  span: [0, 0],
  seconds: 0,
});

/** What has become of it some seconds later, if nobody touches it. */
function after(seconds: number, second: number, from: Swing | null = null): Swing {
  let state = from;
  for (let i = 0; i < seconds / STEP; i++) state = hand.step!(state, momentAt(second));
  return state!;
}

const lower = ({ at, second }: Swing) => placesOf(armsAt(second), at[0], at[1]).slice(2) as [number, number];
const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);

/** Pi over the mean of the arithmetic and the geometric mean: the exact period of a simple pendulum (Gauss). */
function periodOf(metres: number, amplitude: number): number {
  let [a, b] = [1, Math.cos(amplitude / 2)];
  while (Math.abs(a - b) > 1e-14) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return (TAU * Math.sqrt(metres / 9.81)) / a;
}

describe('pendulum', () => {
  it('keeps its energy for ten minutes when nothing rubs', () => {
    for (const second of [0, 0.2, 0.6, 1]) {
      const arms = armsAt(second);
      let at: Motion = [2.4, 2.9, 0, 0];
      const start = energyOf(at, arms);
      let most = 0;
      for (let i = 0; i < 600 / STEP; i++) {
        at = advance(at, arms, { free: true });
        most = Math.max(most, Math.abs(energyOf(at, arms) / start - 1));
      }
      expect(most, `second ${second}`).toBeLessThan(2e-4);
    }
  });

  it('beats seconds with one arm, and longer beats when it swings wider, as the theory says', () => {
    const arms = armsAt(0);
    for (const wide of [0.02, 0.36, 1.2]) {
      let at: Motion = [wide, 0, 0, 0];
      const passes: number[] = [];
      for (let i = 0; passes.length < 21; i++) {
        const next = advance(at, arms, { free: true });
        if (at[0] > 0 && next[0] <= 0) passes.push((i + at[0] / (at[0] - next[0])) * STEP);
        at = next;
      }
      const period = (passes.at(-1)! - passes[0]!) / 20;
      expect(period, `${wide} radians`).toBeCloseTo(periodOf(arms.one * METRES, wide), 5);
    }
    expect(periodOf(arms.one * METRES, 0.02)).toBeCloseTo(2, 3);
  });

  it('goes the same way from the same start, and the way that was drawn before it was let go', () => {
    expect(after(9, 1)).toEqual(after(9, 1));
    const { path } = aheadOf(1);
    let state = after(STEP, 1);
    while (state.doing === 'waits') state = after(STEP, 1, state);
    for (let i = 1; i < path.length / 2; i++) {
      state = after(STEP, 1, state);
      expect(apart(lower(state), path.slice(2 * i))).toBeLessThan(1e-9);
    }
  });

  it('parts from one that was let go a hair away once there are two arms, and not before', () => {
    const most = (second: number): number => {
      let state = after(0.7, second);
      let far = 0;
      for (let i = 0; i < 5 / STEP; i++) {
        state = after(STEP, second, state);
        if (state.twin) far = Math.max(far, apart(lower(state), lower({ ...state, at: state.twin.at })));
      }
      return far;
    };
    expect(most(0)).toBeLessThan(1e-3);
    expect(most(0.5)).toBeLessThan(1e-3);
    expect(most(1)).toBeGreaterThan(0.5);
  });

  it('comes to rest in a few minutes, and then is no longer moving', () => {
    for (const second of [0, 1]) {
      const state = after(300, second);
      expect(hand.step!(state, momentAt(second))).toBe(state);
      const [x, y] = lower(state);
      expect(apart([x, y], [0, armsAt(second).pivot + armsAt(second).one + armsAt(second).two])).toBeLessThan(
        2e-3,
      );
    }
  });

  it('is lifted again when the reader gives it more of a second arm', () => {
    const state = after(0.1, 1, after(5, 0));
    expect(state.doing).toBe('lifted');
    expect(after(4, 1, state).doing).toBe('swings');
  });

  it('is one plain value, that can be kept and gone on with', () => {
    const state = after(4, 1);
    expect(after(3, 1, JSON.parse(JSON.stringify(state)))).toEqual(after(3, 1, state));
  });
});

describe('pendulum in a hand', () => {
  const moment = momentAt(1);
  const view = { ...moment, px: 312, turn: 0, presence: 1, open: 0, complexity: 1, data: {} };

  /** A finger that takes hold at a point and draws the weight away at some speed, for a third of a second. */
  function dragged(state: Swing, [x, y]: readonly [number, number], vx: number, vy: number): Swing {
    let is = hand.on(state, { kind: 'grab', x, y }, moment)!;
    const steps = 40;
    for (let i = 1; i <= steps; i++) {
      const [u, v] = [x + vx * i * STEP, y + vy * i * STEP];
      is = hand.on(is, { kind: 'drag', x: u, y: v, dx: vx * STEP, dy: vy * STEP }, moment)!;
      is = hand.step!(is, moment)!;
    }
    return is;
  }

  it('is taken hold of near a weight, and where the weight was a moment ago, and nowhere else', () => {
    const state = after(1.1, 1);
    const [x, y] = lower(state);
    const reach = { ...view, hand: state };
    expect(hand.over!(state, x + 25 / 312, y, reach)).toBe(true);
    const later = after(0.2, 1, state);
    expect(apart(lower(later), [x, y])).toBeGreaterThan(0.2);
    expect(hand.over!(later, x, y, reach)).toBe(true);
    expect(hand.over!(later, -0.6, 0.45, reach)).toBe(false);
  });

  it('goes where the finger goes, and does not jump to it', () => {
    const state = after(0.1, 1);
    const [x, y] = lower(state);
    const held = dragged(state, [x + 0.05, y], -0.9, 0.9);
    expect(apart(lower(held), [x - 0.3, y + 0.3])).toBeLessThan(0.02);
    expect(held.twin).toBeNull();
  });

  it('is thrown at the speed the finger had', () => {
    const state = after(0.1, 1);
    const held = dragged(state, lower(state), -0.9, 0.9);
    const thrown = hand.on(held, { kind: 'release', x: 0, y: 0, vx: -1.2, vy: 1.5 }, moment)!;
    const [x, y] = lower(thrown);
    const [u, v] = lower(after(STEP, 1, thrown));
    expect((u - x) / STEP).toBeCloseTo(-1.2, 0);
    expect((v - y) / STEP).toBeCloseTo(1.5, 0);
  });

  it('cannot be thrown out of the picture', () => {
    const slow = momentAt(0);
    let is = hand.on(null, { kind: 'grab', x: 0.3, y: 0.3 }, slow)!;
    is = hand.on(is, { kind: 'release', x: 0.3, y: 0.3, vx: 40, vy: 0 }, slow)!;
    let most = 0;
    for (let i = 0; i < 3 / STEP; i++) {
      is = hand.step!(is, slow)!;
      most = Math.max(most, Math.abs(lower(is)[0]));
    }
    expect(most).toBeLessThan(0.62);
  });
});
