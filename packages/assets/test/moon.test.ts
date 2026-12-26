import { type Gesture, Globe, type Placement } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { afterwards } from '../src/_shared/struck.ts';
import { moon } from '../src/earth/moon.ts';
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

describe('the round of the Moon about the Earth', () => {
  type Round = Parameters<Exclude<typeof moon.at, Placement>>[0];
  /** How far its middle is from the middle of the Earth, how far its edge is from its own middle, and whether it is behind. */
  const seen = (seconds: number, ago: number) => {
    const moment = { seconds, ago } as unknown as Round;
    const { x, y, size } = (moon.at as (moment: Round) => Placement)(moment);
    const behind = (moon.behind as (moment: Round) => boolean)(moment);
    return { x, y, off: Math.hypot(x, y), wide: size / 2, behind };
  };
  const EDGE = 0.5;

  it('goes before the Earth and behind it, and changes over where the two do not touch', () => {
    for (const ago of [0, 1e9, 3e9, 4.4e9, 4.49e9, afterwards(200)]) {
      let last = seen(0, ago);
      let changes = 0;
      for (let seconds = 0.1; seconds < 151; seconds += 0.1) {
        const now = seen(seconds, ago);
        expect(Math.hypot(now.x - last.x, now.y - last.y)).toBeLessThan(0.004);
        if (now.behind !== last.behind) {
          changes++;
          expect(now.off).toBeGreaterThan(EDGE + now.wide);
        }
        last = now;
      }
      expect(changes).toBe(2);
    }
  });

  it('is never lost behind the Earth, so that who goes to it finds it', () => {
    for (const ago of [0, 1e8, 1e9, 3e9, 4.4e9]) {
      for (let seconds = 0; seconds < 150; seconds += 0.5) {
        const { off, behind } = seen(seconds, ago);
        if (behind) expect(off).toBeGreaterThan(EDGE - 0.01);
      }
    }
  });
});
