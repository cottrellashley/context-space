import { readFileSync } from 'node:fs';
import { type Gesture, Globe, STEP } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { PAGES } from '../src/earth/borders.ts';
import { hand } from '../src/earth/hand.ts';
import { type Held, pose, START } from '../src/earth/pose.ts';

type When = Parameters<typeof hand.on>[2];
const when = (seconds: number, ago = 0): When => ({ seconds, ago }) as When;

describe('the hand of the Earth', () => {
  const globe = new Globe();
  /** The longitude and latitude under a point of the page, in radians. */
  const under = (held: Held, x: number, y: number, seconds: number, ago = 0): readonly number[] | undefined =>
    pose(globe, held, seconds, ago).find(x, y);
  const does = (held: Held, seconds: number, ...gestures: Gesture[]): Held =>
    gestures.reduce((state, gesture) => hand.on(state, gesture, when(seconds)), held);

  it('does not let it jump when it is taken hold of', () => {
    for (const seconds of [0, 3.7, 41, 260]) {
      const before = under(START, 0.1, -0.2, seconds)!;
      const held = does(START, seconds, { kind: 'grab', x: 0.1, y: -0.2 });
      const after = under(held, 0.1, -0.2, seconds)!;
      for (const c of [0, 1, 2]) expect(after[c]).toBeCloseTo(before[c]!, 9);
      // and from then on it stays where it is put
      expect(under(held, 0.1, -0.2, seconds + 30)).toEqual(after);
    }
  });

  it('keeps the place that was taken hold of under the finger', () => {
    for (const flat of [0, 0.4, 1] as const) {
      let held = does({ ...START, flat, goal: flat === 1 ? 1 : 0 }, 5, { kind: 'grab', x: -0.2, y: 0.05 });
      const place = under(held, -0.2, 0.05, 5)!;
      const steps = 24;
      for (let i = 1; i <= steps; i++) {
        const [dx, dy] = [0.4 / steps, flat > 0 ? 0 : -0.2 / steps];
        held = does(held, 5, { kind: 'drag', x: -0.2 + dx * i, y: 0.05 + dy * i, dx, dy });
      }
      pose(globe, held, 5, 0).see(place);
      expect(globe.x).toBeCloseTo(0.2, 1.7);
      expect(globe.y).toBeCloseTo(flat > 0 ? 0.05 : -0.15, flat > 0 ? 0 : 1.7);
    }
  });

  it('never turns it upside down, however far it is dragged', () => {
    let held = does(START, 0, { kind: 'grab', x: 0, y: 0 });
    for (let i = 0; i < 200; i++) held = does(held, 0, { kind: 'drag', x: 0, y: 0, dx: 0.02, dy: 0.05 });
    const north = under(held, 0, 0, 0)!;
    expect(Math.abs(Math.asin(north[2]!))).toBeLessThan(1.46);
    expect(Number.isFinite(held.turn)).toBe(true);
  });

  it('goes on when it is thrown, slows, and comes to rest', () => {
    let held = does(START, 2, { kind: 'grab', x: 0, y: 0 }, { kind: 'release', x: 0, y: 0, vx: 1.4, vy: 0 });
    expect(Math.abs(held.speed)).toBeGreaterThan(1.5);
    const from = held.turn;
    let steps = 0;
    for (; steps < 120 * 30; steps++) {
      const next = hand.step!(held, when(2));
      if (next === held) break;
      expect(Math.abs(next.speed)).toBeLessThanOrEqual(Math.abs(held.speed));
      held = next;
    }
    expect(steps * STEP).toBeGreaterThan(3);
    expect(steps * STEP).toBeLessThan(12);
    expect(Math.abs(held.turn - from)).toBeGreaterThan(1.5);
    expect(held.speed).toBe(0);
  });

  it('unrolls at a touch, and rolls up at another', () => {
    let held = does(START, 1, { kind: 'tap', x: 0, y: 0 });
    const run = (): void => {
      for (let next = hand.step!(held, when(1)); next !== held; next = hand.step!(held, when(1))) held = next;
    };
    run();
    expect(held.flat).toBe(1);
    // the corners of the map are inside its bounds, and can be taken hold of
    expect(hand.over!(held, 0.6, 0.29, when(1))).toBe(true);
    expect(hand.over!(held, 0.6, 0.4, when(1))).toBe(false);
    held = does(held, 1, { kind: 'tap', x: 0, y: 0 });
    run();
    expect(held.flat).toBe(0);
    expect(hand.over!(held, 0.6, 0.29, when(1))).toBe(false);
  });
});

describe('the borders of the Earth', () => {
  it('are asked for by the same years as their files have', () => {
    const index = JSON.parse(
      readFileSync(new URL('../src/history/data/borders.json', import.meta.url), 'utf8'),
    );
    expect(
      PAGES.map(({ from, to, url }) => ({ from: 2026 - from, to: 2026 - to, file: url.split('/').at(-1) })),
    ).toEqual(index.periods);
  });
});
