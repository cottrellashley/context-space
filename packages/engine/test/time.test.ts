import { describe, expect, it } from 'vitest';
import { blend, Clock, curve, fromBC, fromYear, sayAgo, TODAY, tempo, toYear } from '../src/index.ts';

const AGES = [0, 6e3, 3e5, 1.5e8, 6e8, 3.8e9, 4.6e9, 13.6e9, 13.79962e9, 13.8e9];
const CENTURIES = Array.from({ length: 60 }, (_, i) => i * 100);

describe('moments', () => {
  it('counts back from a fixed today', () => {
    expect(fromYear(TODAY)).toBe(0);
    expect(toYear(fromYear(1066))).toBe(1066);
    expect(fromBC(1)).toBe(fromYear(0));
    expect(fromBC(753)).toBe(fromYear(-752));
  });

  it('says a moment the way a caption would', () => {
    expect(sayAgo(0)).toBe('today');
    expect(sayAgo(4.54e9)).toBe('4.54 billion years ago');
    expect(sayAgo(6.6e7)).toBe('66 million years ago');
    expect(sayAgo(2.6e6)).toBe('2.6 million years ago');
    expect(sayAgo(3e5)).toBe('300,000 years ago');
    expect(sayAgo(fromBC(753))).toBe('753 BC');
    expect(sayAgo(fromBC(1))).toBe('1 BC');
    expect(sayAgo(fromYear(1))).toBe('1');
    expect(sayAgo(fromYear(1969))).toBe('1969');
  });
});

describe('a curve', () => {
  it('passes through every key and holds still outside them', () => {
    const c = curve([
      { at: 10, value: 4 },
      { at: 0, value: 1 },
      { at: 4, value: 3 },
    ]);
    expect([c.at(0), c.at(4), c.at(10)]).toEqual([1, 3, 4]);
    expect([c.at(-5), c.at(99)]).toEqual([1, 4]);
  });

  it('never goes past a key and comes back', () => {
    const c = curve([0, 0, 1, 1, 0.2, 0.2, 5].map((value, at) => ({ at, value })));
    for (let x = 0; x <= 6; x += 0.01) {
      const i = Math.min(5, Math.floor(x));
      const low = Math.min(c.at(i), c.at(i + 1));
      const high = Math.max(c.at(i), c.at(i + 1));
      expect(c.at(x)).toBeGreaterThanOrEqual(low - 1e-12);
      expect(c.at(x)).toBeLessThanOrEqual(high + 1e-12);
    }
  });

  it('multiplies when it is asked to go by log', () => {
    const c = curve(
      [
        { at: 0, value: 1 },
        { at: 2, value: 1e6 },
      ],
      'log',
    );
    expect(c.at(1)).toBeCloseTo(1e3, 6);
    expect(() => curve([{ at: 0, value: 0 }], 'log')).toThrow();
  });

  it('turns the short way round', () => {
    const c = curve(
      [
        { at: 0, value: 0.1 },
        { at: 1, value: Math.PI * 2 - 0.1 },
      ],
      'turn',
    );
    expect(c.at(0.5)).toBeCloseTo(0, 9);
  });

  it('carries lists, and refuses a jump', () => {
    const c = curve(
      [
        { at: 0, value: [0, 10] },
        { at: 1, value: [1, 20] },
      ],
      'linear',
    );
    expect(c.at(0.5)).toEqual([0.5, 15]);
    expect(() =>
      curve([
        { at: 1, value: 0 },
        { at: 1, value: 1 },
      ]),
    ).toThrow(/jump/);
    expect(() =>
      curve<readonly number[]>([
        { at: 0, value: [0] },
        { at: 1, value: [0, 1] },
      ]),
    ).toThrow();
  });
});

describe('a stretch of a curve', () => {
  const keys = [0, 4, 1, 5, 2, 2, 7].map((value, i) => ({ at: i * i * 3, value }));

  it('is the mean of what is in it', () => {
    for (const between of ['smooth', 'linear'] as const) {
      const c = curve(keys, between);
      for (const [a, b] of [
        [1, 2],
        [2, 40],
        [-10, 5],
        [90, 200],
        [-50, 300],
        [-9, -3],
        [30, 30.001],
      ] as const) {
        const n = 20000;
        let sum = 0;
        for (let i = 0; i < n; i++) sum += c.at(a + ((b - a) * (i + 0.5)) / n);
        expect(c.over(a, b)).toBeCloseTo(sum / n, 4);
      }
    }
  });

  it('closes in on the moment as it gets shorter', () => {
    const c = curve(keys);
    for (const w of [1, 1e-3, 1e-6, 1e-9, 0])
      expect(Math.abs(c.over(20 - w, 20 + w) - c.at(20))).toBeLessThan(w + 1e-7);
  });

  it('turns quick changes into one steady value', () => {
    const c = curve(Array.from({ length: 401 }, (_, i) => ({ at: i, value: i % 2 })));
    for (let x = 100; x < 300; x += 0.37) expect(Math.abs(c.over(x - 40, x + 40) - 0.5)).toBeLessThan(0.01);
  });
});

describe('a tempo', () => {
  it('goes one step to each stop, and can be turned round', () => {
    const t = tempo(AGES);
    AGES.forEach((ago, i) => {
      expect(t.stepAt(ago)).toBeCloseTo(i, 9);
      expect(Math.abs(t.agoAt(i) - ago)).toBeLessThanOrEqual(ago * 1e-12 + 1e-6);
    });
    for (let s = 0; s <= 9; s += 0.013) expect(t.stepAt(t.agoAt(s))).toBeCloseTo(s, 8);
  });

  it('slows down as the reader goes in', () => {
    const far = tempo(AGES);
    const near = tempo(CENTURIES);
    const years = (share: number) => {
      const t = blend(far, near, share);
      return t.agoAt(t.stepAt(2000) + 0.1) - 2000;
    };
    expect(years(0)).toBeGreaterThan(400);
    // evenly spaced stops are run through evenly
    expect(tempo(CENTURIES).agoAt(0.5)).toBeCloseTo(50, 0);
    // and the last centuries get more room than their share
    expect(far.stepAt(100)).toBeGreaterThan(0.1);
    expect(years(1)).toBeCloseTo(10, 0);
    for (let i = 0; i < 10; i++) expect(years((i + 1) / 10)).toBeLessThan(years(i / 10));
  });

  it('goes on at the outer pace where the inner one has nothing to say', () => {
    const far = tempo(AGES);
    const t = blend(far, tempo(CENTURIES), 1);
    expect(t.agoAt(t.stepAt(1e8) + 0.1)).toBeCloseTo(far.agoAt(far.stepAt(1e8) + 0.1), -2);
  });
});

describe('the clock', () => {
  it('comes back to the same moment, however far in the reader is', () => {
    for (const share of [0, 0.3, 1]) {
      const clock = new Clock({ tempo: tempo(AGES), ago: 1200 });
      clock.lean([[tempo(CENTURIES), share]]);
      for (let i = 0; i < 50; i++) clock.step(0.037);
      for (let i = 0; i < 50; i++) clock.step(-0.037);
      expect(clock.ago).toBeCloseTo(1200, 4);
    }
  });

  it('stops at today and at the beginning', () => {
    const clock = new Clock({ tempo: tempo(AGES) });
    clock.step(-3);
    expect(clock.ago).toBe(0);
    clock.step(400);
    expect(clock.ago).toBe(13.8e9);
  });

  it('travels through everything between, and arrives', () => {
    const clock = new Clock({ tempo: tempo(AGES) });
    clock.travel(3.8e9, 1);
    let before = -1;
    let ticks = 0;
    while (clock.tick(1 / 60)) {
      expect(clock.ago).toBeGreaterThan(before);
      before = clock.ago;
      ticks++;
      // a change of tempo on the way does no harm
      clock.lean([[tempo(CENTURIES), ticks / 60]]);
    }
    expect(clock.ago).toBe(3.8e9);
    expect(ticks).toBeGreaterThan(55);
  });

  it('glides to a stop, the same distance whatever the frame rate', () => {
    const run = (dt: number) => {
      const clock = new Clock({ tempo: tempo(AGES), ago: 6e8 });
      clock.glide(2);
      while (clock.tick(dt)) {}
      return clock.pace.stepAt(clock.ago);
    };
    expect(run(1 / 120)).toBeCloseTo(run(1 / 30), 2);
  });

  it('plays up to today and no further', () => {
    const clock = new Clock({ tempo: tempo(AGES), ago: 6e8 });
    clock.play(-1);
    while (clock.tick(1 / 30)) {}
    expect(clock.ago).toBe(0);
  });

  it('goes on by the clicks of a wheel, which add up, and back by them to the same moment', () => {
    const clock = new Clock({ tempo: tempo(AGES), ago: 6e8 });
    const before = clock.pace.stepAt(clock.ago);
    const run = (): void => {
      for (let i = 0; i < 200 && clock.tick(1 / 60); i++);
      expect(clock.moving).toBe(false);
    };
    clock.nudge(0.5);
    clock.tick(1 / 60);
    // quickly, and not all at once
    expect(clock.pace.stepAt(clock.ago) - before).toBeGreaterThan(0.05);
    expect(clock.pace.stepAt(clock.ago) - before).toBeLessThan(0.2);
    clock.nudge(0.5);
    run();
    expect(clock.pace.stepAt(clock.ago) - before).toBeCloseTo(1, 9);
    clock.nudge(-1);
    run();
    expect(clock.ago / 6e8).toBeCloseTo(1, 9);
  });

  it('knows where it is going, and stays where it is when it is sent nowhere', () => {
    const clock = new Clock({ tempo: tempo(AGES), ago: 6e8 });
    clock.travel(3e5);
    expect(clock.goal).toBe(3e5);
    clock.stop();
    expect(clock.goal).toBe(6e8);
    clock.set(Number.NaN);
    expect(clock.ago).toBe(6e8);
    clock.set(Number.POSITIVE_INFINITY);
    expect(clock.ago).toBe(13.8e9);
  });
});
