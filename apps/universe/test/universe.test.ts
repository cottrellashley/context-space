import { readFileSync } from 'node:fs';
import { long, turned } from '@hkp/solid';
import { describe, expect, it } from 'vitest';
import { Eye } from '../src/eye.ts';
import { Line, round, together, wanted } from '../src/pace.ts';
import {
  AU,
  AWAY,
  anomaly,
  between,
  EARTH,
  HEAVY,
  neighbours,
  ofSun,
  places,
  planetAt,
  type Whereabouts,
} from '../src/places.ts';
import { area, Cutter, closed, during, inside, plainer, runsOf, steps } from '../src/shapes.ts';
import { lives, type StarId, SUN, sayOf, spansOf, stand, wide } from '../src/stars.ts';
import { finer, sayWhen } from '../src/tape.ts';
import { rings, storySpans, WORLDS } from '../src/worlds.ts';

const where: Whereabouts = {
  universe: [0, 0, 0],
  galaxy: [0, 0, 0],
  'sagittarius-a': [0, 0, 0],
  sun: ofSun(0.4),
  'solar-system': [0, 0, 0],
  ...neighbours(ofSun(0.4)),
  earth: turned(places.sun.frame, planetAt(2, 0.3)),
  moon: [3.8e8, 0, 0],
  venus: turned(places.sun.frame, planetAt(1, 0.3)),
  mars: turned(places.sun.frame, planetAt(3, 0.3)),
};

describe('the clock', () => {
  const spans = [{ from: 5000, to: 0, speed: 20 }];
  const speed = (t: number) => wanted(t, 2e7, spans);
  it('is fast in deep time and slow in history', () => {
    expect(speed(1e9)).toBeGreaterThan(1.8e7);
    expect(speed(2000)).toBeLessThan(21);
  });
  it('never jumps', () => {
    // from one picture to the next, all the way from the oldest rocks to today
    for (let t = 4e9; t > 1; ) {
      const next = t - speed(t) / 60;
      expect(Math.abs(Math.log(speed(next) / speed(t)))).toBeLessThan(0.02);
      t = next;
    }
  });
  it('comes to every stretch before it is over', () => {
    let t = 2.6e8;
    let inside_ = 0;
    for (let i = 0; i < 60 * 600 && t > 0; i++) {
      t -= speed(t) / 60;
      if (t < 5000) inside_++;
    }
    expect(inside_ / 60).toBeGreaterThan(200);
  });
  it('agrees with the line of time', () => {
    const line = new Line();
    line.set(speed, 0, 1.3787e10);
    for (const t of [3, 900, 4999, 5001, 1e5, 3e7, 2e9])
      expect(line.ago(line.seconds(t)) / t).toBeCloseTo(1, 6);
    // ten seconds of running is ten seconds of line
    let t = 3e6;
    const s = line.seconds(t);
    for (let i = 0; i < 6000; i++) t -= speed(t) / 600;
    expect(s - line.seconds(t)).toBeCloseTo(10, 0);
  });
  it('is only measured as far as somebody looks, and goes past nothing on the way', () => {
    // one day, two million years away, that takes five seconds
    const day = { from: 2e6 + 1 / 365, to: 2e6, speed: 1 / 365 / 5 };
    let asked = 0;
    const slow = (t: number): number => {
      asked++;
      return wanted(t, 3e6, [day]);
    };
    const line = new Line();
    line.set(slow, 0, 1.3787e10);
    const here = line.seconds(5e6);
    line.ago(here - 5);
    line.ago(here + 5);
    expect(asked).toBeLessThan(150);
    let exact = 0;
    for (let t = 3e6; t > 1e6; ) {
      const step = wanted(t, 3e6, [day]) / 400;
      exact += step / wanted(t - step / 2, 3e6, [day]);
      t -= step;
    }
    expect(line.seconds(3e6) - line.seconds(1e6)).toBeCloseTo(exact, 1);
    expect(line.seconds(day.from) - line.seconds(day.to)).toBeGreaterThan(4.5);
    // and it ends where there is no more
    expect(line.ago(here - 1e6)).toBe(0);
    expect(line.ago(here + 1e6)).toBe(1.3787e10);
    expect(line.seconds(-50)).toBe(line.seconds(0));
  });
  it('hands over from the wide to the close', () => {
    expect(
      together([
        { share: 1, speed: 1e8 },
        { share: 1, speed: 3 },
      ]),
    ).toBeCloseTo(3);
    expect(
      together([
        { share: 1, speed: 1e8 },
        { share: 0, speed: 3 },
      ]),
    ).toBeCloseTo(1e8, -2);
  });
  it('gives minutes beside the hole, and years among its stars', () => {
    expect(round(HEAVY, 3.3e11) * 525960).toBeLessThan(20);
    expect(round(HEAVY, 1e15)).toBeGreaterThan(1);
  });
});

describe('places', () => {
  it('keeps the Moon exact, though both are far from the middle of the galaxy', () => {
    expect(between('earth', 'moon', where)).toEqual([3.8e8, 0, 0]);
    expect(long(between('earth', 'sun', where)) / AU).toBeCloseTo(1, 1);
    expect(long(between('sagittarius-a', 'sun', where)) / AWAY).toBeCloseTo(1, 9);
  });
  it('solves the way round for the most stretched path', () => {
    for (let m = -3; m < 3; m += 0.1) {
      const E = anomaly(m, 0.9867);
      expect(E - 0.9867 * Math.sin(E)).toBeCloseTo(m, 6);
    }
  });
});

describe('the eye', () => {
  it('goes from the Earth to the black hole in one unbroken move', () => {
    const eye = new Eye();
    eye.go('sagittarius-a', where);
    let before = eye.from('galaxy', where);
    let high = eye.high;
    for (let i = 0; i < 3000 && eye.trip; i++) {
      eye.step(1 / 60, where);
      const now = eye.from('galaxy', where);
      const moved = long([now[0] - before[0], now[1] - before[1], now[2] - before[2]]);
      // never by more than a part of how far off it is, or it would be a cut
      expect(moved / Math.max(high, eye.high)).toBeLessThan(0.35);
      [before, high] = [now, eye.high];
    }
    expect(eye.place.id).toBe('sagittarius-a');
    expect(eye.high / places['sagittarius-a'].arrive).toBeCloseTo(1, 6);
  });
  it('comes to rest without a jerk when somebody stays on the way', () => {
    const eye = new Eye();
    eye.high = eye.want = 22;
    eye.go('earth', where, { high: 1e-30, seconds: 60 });
    const [dt, sizes] = [1 / 60, [Math.log(eye.high)]];
    const step = (): void => {
      eye.step(dt, where);
      sizes.push(Math.log(eye.high));
    };
    while (eye.high > 1e-9) step();
    eye.stay();
    expect(eye.trip).toBeUndefined();
    const from = eye.high;
    for (let i = 0; i < 120; i++) step();
    const pace = sizes.slice(1).map((h, i) => (sizes[i]! - h) / dt);
    const fastest = Math.max(...pace);
    // it goes on by less than a third of what it was off, and never turns back
    expect(eye.high / from).toBeGreaterThan(0.67);
    expect(Math.min(...pace)).toBeGreaterThanOrEqual(0);
    expect(pace.at(-1)).toBeLessThan(fastest / 1000);
    for (const [i, now] of pace.entries())
      if (i) expect(Math.abs(now - pace[i - 1]!)).toBeLessThan(fastest * 0.16);
  });
  it('goes on to another place when somebody wants to stay on the way there', () => {
    const eye = new Eye();
    eye.go('sun', where);
    eye.step(1, where);
    eye.stay();
    expect(eye.trip?.to).toBe('sun');
  });
  it('keeps the ground under the finger', () => {
    const eye = new Eye();
    eye.high = eye.want = 1e6;
    const spot = (): readonly number[] => [eye.view[6], eye.view[7], eye.view[8]];
    const a = spot();
    eye.drag(100, 0, 800);
    const b = spot();
    const angle = Math.acos(a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!);
    // sideways the ground is as much shorter as the latitude makes it
    const off = Math.sin(
      Math.acos(
        a[0]! * places.earth.frame[1] + a[1]! * places.earth.frame[4] + a[2]! * places.earth.frame[7],
      ),
    );
    expect(angle / (((100 / 800) * 1e6) / EARTH)).toBeCloseTo(off, 2);
  });
});

describe('shapes', () => {
  const d = JSON.parse(
    readFileSync(new URL('../../../packages/assets/src/earth/data/today.json', import.meta.url), 'utf8'),
  );
  it('covers as much of the ball with triangles as the coasts go round', () => {
    const biggest = d.shapes
      .filter((s: { kind: string }) => s.kind === 'coast')
      .map((s: { ring: number[] }) => closed(steps(s.ring, d.step)))
      .sort((a: number[], b: number[]) => area(b) - area(a))[0];
    const c = new Cutter();
    c.add([biggest], [0, 0, 0]);
    const { points, order } = c.mesh();
    let sum = 0;
    const at = (i: number): number[] => [0, 1, 2].map((k) => points[order[i]! * 6 + k]!);
    for (let i = 0; i < order.length; i += 3) {
      const [p, q, r] = [at(i), at(i + 1), at(i + 2)] as [number[], number[], number[]];
      const [u, v] = [q.map((x, k) => x - p[k]!), r.map((x, k) => x - p[k]!)] as [number[], number[]];
      sum +=
        Math.hypot(
          u[1]! * v[2]! - u[2]! * v[1]!,
          u[2]! * v[0]! - u[0]! * v[2]!,
          u[0]! * v[1]! - u[1]! * v[0]!,
        ) / 2;
    }
    const want = area(biggest) * (Math.PI / 180) ** 2;
    expect(sum / want).toBeGreaterThan(0.99);
    expect(sum / want).toBeLessThan(1.01);
  });
  it('draws only the borders of a date', () => {
    const land = new Cutter();
    const square = (x: number): number[] => [x, 0, x + 40, 0, x + 40, 40, x, 40];
    for (let k = 0; k < 30; k++) land.add([square(k)], [k, k * 100, k * 100 + 100]);
    const mesh = land.mesh();
    const runs = runsOf(mesh);
    expect(runs.length).toBe(30);
    const parts = during(runs, 1449, 1451);
    expect(parts.length).toBe(1);
    const [first, count] = parts[0]!;
    expect(count).toBeLessThan(mesh.order.length / 20);
    expect(mesh.points[mesh.order[first]! * 6 + 4]).toBe(1400);
    expect(during(runs, -1e4, 1e4)).toEqual([[0, mesh.order.length]]);
  });
  it('knows inside from outside, and keeps the ends of a line', () => {
    expect(inside([0, 0, 10, 0, 10, 10, 0, 10], 5, 5)).toBe(true);
    expect(inside([0, 0, 10, 0, 10, 10, 0, 10], 15, 5)).toBe(false);
    expect(plainer([0, 0, 1, 0.001, 2, 0], 0.01)).toEqual([0, 0, 2, 0]);
  });
});

describe('dates', () => {
  it('has no year 0', () => {
    expect(sayWhen(2025, 1)).toBe('AD 1');
    expect(sayWhen(2026, 1)).toBe('1 BC');
    expect(sayWhen(276, 1)).toBe('1750');
    expect(sayWhen(6.6e7, 1e6)).toBe('66 million years ago');
  });
});

describe('the stars', () => {
  const all = Object.keys(lives) as StarId[];
  it('grow and shrink without a jump, until they burst', () => {
    for (const id of all) {
      const { born, last, end } = lives[id];
      // walked as the page walks it: at the slowest speed asked for at each moment
      const spans = spansOf(id);
      let t = spans[0]!.from;
      let was = wide(id, t);
      while (t > last) {
        const speeds = spans.filter((k) => t <= k.from && t > k.to).map((k) => k.speed);
        const next = spans.filter((k) => k.from < t).map((k) => k.from);
        t = Math.max(t - Math.min(...speeds, (born - last) / 12) / 30, ...next, last);
        const is = wide(id, t);
        if (t > end.at || t < end.at - end.first)
          expect(Math.abs(Math.log(is / was)), `${id} ${t}`).toBeLessThan(0.35);
        was = is;
      }
      expect(born).toBeGreaterThan(last);
    }
  });
  it('never stand inside themselves', () => {
    for (const id of all)
      for (let i = 0; i <= 4000; i++) {
        const t = lives[id].born + ((lives[id].last - lives[id].born) * i) / 4000;
        expect(stand(id, t), `${id} ${t}`).toBeGreaterThan(wide(id, t) * 1.35);
      }
  });
  it('have something to say at every moment of their lives', () => {
    for (const id of all)
      for (let i = 1; i < 2000; i++) {
        const from = lives[id].born;
        const t = from + ((lives[id].last - from) * i) / 2000;
        expect(sayOf(id, t), `${id} ${t}`).not.toBe('');
      }
  });
  it('are as wide today as they have been measured', () => {
    expect(wide('sun', 0) / SUN).toBeCloseTo(1);
    expect(wide('supergiant', 0) / SUN).toBeCloseTo(764, 0);
    expect(wide('sun', -7.59e9) / SUN).toBeCloseTo(256, 0);
  });
});

describe('the furthest that the eye can go', () => {
  it('goes through the sizes nobody has measured faster by hand, and comes back the same way', () => {
    const eye = new Eye();
    eye.high = eye.want = 1;
    eye.zoom(0.1);
    expect(eye.want).toBeCloseTo(0.1, 9);
    eye.high = eye.want = 1e-24;
    eye.zoom(0.1);
    expect(Math.log10(eye.want)).toBeCloseTo(-26, 6);
    eye.zoom(10);
    expect(Math.log10(eye.want)).toBeCloseTo(-24, 6);
  });
  it('takes along whoever stands there, and nobody else', () => {
    const eye = new Eye();
    eye.want = eye.high = eye.far;
    eye.end(6e27);
    expect(eye.want).toBe(6e27);
    eye.want = eye.high = 1e27;
    eye.end(4e27);
    expect(eye.want).toBe(1e27);
  });
  it('is where a journey there ends, though the page gets less room on the way', () => {
    const eye = new Eye();
    eye.high = eye.want = 1e27;
    eye.go('universe', where, { high: 1e30 });
    eye.step(0.5, where);
    eye.end(5e27);
    for (let i = 0; i < 40; i++) eye.step(0.5, where);
    expect(eye.high / 5e27).toBeCloseTo(1, 6);
  });
});

describe('the planets', () => {
  it('each have a history with a pace, and a place to be', () => {
    for (const id of WORLDS) {
      expect(places[id].radius).toBeGreaterThan(0);
      const spans = storySpans(id);
      expect(spans.length).toBeGreaterThan(1);
      for (const s of spans) expect(s.speed).toBeGreaterThan(0);
    }
  });
  it('have rings only where there are some, partly in front and partly behind', () => {
    expect(rings('mars', [1, 1, 0], [1, 0, 0])).toBeUndefined();
    const [behind, before] = rings('saturn', [1, 0.4, 0], [0, 1, 0])!;
    for (let i = 0; i < behind.length; i += 10) expect(behind[i]).toBeLessThanOrEqual(0);
    for (let i = 0; i < before.length; i += 10) expect(before[i]).toBeGreaterThan(0);
  });
});

it('always finds a finer gap for the line of time, from ages down to a minute', () => {
  for (const from of [1e9, 7, 1, 0.5, 30.4 / 365, 10 / 365, 1 / 365, 1 / 8 / 365, 1 / 24 / 365])
    for (let [gap, i] = [from, 0]; gap > 2e-6; i++) {
      const next = finer(gap);
      expect(next, `${gap}`).toBeLessThan(gap);
      expect(i).toBeLessThan(80);
      gap = next;
    }
});
