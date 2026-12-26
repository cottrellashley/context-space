import { type Gesture, Globe } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { hand } from '../src/moon/hand.ts';
import { type Held, pose, START, type When } from '../src/moon/pose.ts';

type Moment = Parameters<typeof hand.on>[2];
/** By itself, or on its round about the Earth. */
const when = (seconds: number, circling = 0, ago = 0): Moment & When =>
  ({ seconds, ago, px: 280, now: { circling } }) as unknown as Moment & When;

describe('the hand of the Moon', () => {
  const globe = new Globe();
  const under = (held: Held, x: number, y: number, moment: When): readonly number[] =>
    pose(globe, held, moment).find(x, y)!;
  const does = (held: Held, moment: Moment, ...gestures: Gesture[]): Held =>
    gestures.reduce((state, gesture) => hand.on(state, gesture, moment), held);

  it('does not let it jump when it is taken hold of, by itself or beside the Earth', () => {
    for (const circling of [0, 1]) {
      for (const seconds of [0, 3.7, 41, 260]) {
        const moment = when(seconds, circling);
        const before = under(START, 0.1, -0.2, moment);
        const held = does(START, moment, { kind: 'grab', x: 0.1, y: -0.2 });
        const after = under(held, 0.1, -0.2, moment);
        for (const c of [0, 1, 2]) expect(after[c]).toBeCloseTo(before[c]!, 9);
      }
    }
  });

  it('shows the side that never faces us when it is dragged far enough', () => {
    const moment = when(2);
    let held = does(START, moment, { kind: 'grab', x: 0.3, y: 0 });
    for (let i = 0; i < 120; i++) {
      held = does(held, moment, { kind: 'drag', x: 0.3 - 0.01 * (i % 30), y: 0, dx: -0.01, dy: 0 });
    }
    // the near side has its middle where x is 1
    expect(under(held, 0, 0, moment)[0]).toBeLessThan(0);
    expect(held.tilt).toBeCloseTo(does(START, moment, { kind: 'grab', x: 0, y: 0 }).tilt, 9);
  });

  it('goes on when it is thrown, and comes to rest', () => {
    const moment = when(2);
    let held = does(
      START,
      moment,
      { kind: 'grab', x: 0, y: 0 },
      { kind: 'release', x: 0, y: 0, vx: -1.4, vy: 0 },
    );
    expect(Math.abs(held.speed)).toBeGreaterThan(1.5);
    for (let i = 0; i < 120 * 12 && held.speed !== 0; i++) held = hand.step!(held, moment);
    expect(held.speed).toBe(0);
    expect(hand.step!(held, moment)).toBe(held);
  });
});
