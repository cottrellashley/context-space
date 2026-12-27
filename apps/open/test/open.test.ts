import { describe, expect, it } from 'vitest';
import { AHEAD, ground, R, RIGHT, UP } from '../src/ground.ts';
import { BLOW, dateOn, LONG, moonAway, THEN, way } from '../src/journey.ts';
import { Lava, top } from '../src/lava.ts';
import { height } from '../src/loose.ts';
import { pieces, span, tile } from '../src/terrain.ts';
import { build, EACH, facing, middle, N, side } from '../src/tiles.ts';

/** The piece of ground at a level that the site stands on. */
function under(level: number) {
  let best = tile(0, 0, 0, 0);
  let near = 9;
  for (let f = 0; f < 6; f++) {
    let [x, y] = [0, 0];
    for (let l = 1; l <= level; l++) {
      let least = 9;
      let to = [0, 0];
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        const m = middle(tile(f, l, x * 2 + i, y * 2 + j));
        const d = Math.hypot(m[0] - UP[0], m[1] - UP[1], m[2] - UP[2]);
        if (d < least) [least, to] = [d, [x * 2 + i, y * 2 + j]];
      }
      [x, y] = to as [number, number];
      if (l === level && least < near) [near, best] = [least, tile(f, level, x, y)];
    }
  }
  return best;
}
const point = (d: Float32Array, i: number, j: number, from = 0) =>
  [0, 1, 2].map((c) => d[(j * (N + 1) + i) * EACH + from + c]!);

/** As if every piece had been made: its lowest and highest ground, from a few points of it. */
function measured(key: string): boolean {
  if (!span.has(key)) {
    const [face, level, x, y] = key.split('/').map(Number) as [number, number, number, number];
    const all: number[] = [];
    for (let i = 0; i <= 6; i++)
      for (let j = 0; j <= 6; j++) {
        const n = facing(face, (x + i / 6) / 2 ** level, (y + j / 6) / 2 ** level);
        all.push(Math.max(0, ground(n, side(level) / N).high));
      }
    span.set(key, [Math.min(...all), Math.max(...all)]);
  }
  return true;
}

describe('the way down', () => {
  const HIGH = way(13.4);
  it('never goes back up, and never jumps', () => {
    for (let t = 0; t < LONG; t += 0.05) {
      const step = HIGH.at(t) - HIGH.at(t + 0.05);
      expect(step).toBeGreaterThanOrEqual(-1e-9);
      expect(step).toBeLessThan(0.06);
    }
  });
  it('goes back in time all the way, from today to the date it says', () => {
    let last = 0;
    for (let t = 0; t <= LONG; t += 0.05) {
      const ago = dateOn(t, 0, BLOW - THEN);
      expect(ago).toBeGreaterThanOrEqual(last - 1);
      last = ago;
    }
    expect(dateOn(0, 0, BLOW - THEN)).toBeCloseTo(0, 6);
    expect(BLOW - last).toBeCloseTo(THEN, 0);
  });
  it('finds the Moon several times nearer than today', () => {
    expect(moonAway(0) / moonAway(BLOW - THEN)).toBeGreaterThan(6);
  });
});

describe('the ground', () => {
  it('is kept to less than a millimetre in short numbers, on a planet of six thousand kilometres', () => {
    const t = under(19);
    const o = middle(t);
    const d = build(t);
    const n = facing(t.face, (t.x + 0.5) / 2 ** 19, (t.y + 0.5) / 2 ** 19);
    const h = Math.max(0, ground(n, side(19) / N).high);
    const p = point(d, N / 2, N / 2);
    for (let c = 0; c < 3; c++)
      expect(Math.abs(p[c]! - ((n[c]! - o[c]!) * R + n[c]! * h))).toBeLessThan(1e-3);
  });
  it('changes into what its parent shows, point for point', () => {
    const kid = under(15);
    const parent = tile(kid.face, 14, kid.x >> 1, kid.y >> 1);
    const [a, b] = [build(kid), build(parent)];
    const [oa, ob] = [middle(kid), middle(parent)];
    for (const [i, j] of [
      [0, 0],
      [4, 10],
      [32, 32],
      [16, 2],
    ] as const) {
      const p = point(a, i, j);
      const step = point(a, i, j, 3);
      const q = point(b, i / 2 + (kid.x & 1) * (N / 2), j / 2 + (kid.y & 1) * (N / 2));
      for (let c = 0; c < 3; c++) {
        expect(Math.abs(p[c]! + step[c]! + oa[c]! * R - (q[c]! + ob[c]! * R))).toBeLessThan(0.002);
      }
    }
  });
  it('has rock under the feet of the reader and lava before them', () => {
    expect(height(0, 0)).toBeGreaterThan(0.5);
    expect(height(60, 0)).toBeLessThan(0);
  });
  it('is drawn with a number of pieces that a phone can hold, from every height', () => {
    for (const high of [2, 100, 1e4, 1e6, 1e7]) {
      const eye = [UP[0] * (R + 3 + high), UP[1] * (R + 3 + high), UP[2] * (R + 3 + high)] as const;
      const back = [-AHEAD[0], -AHEAD[1], -AHEAD[2]] as const;
      const { draw } = pieces(
        { eye, view: [...RIGHT, ...UP, ...back], sides: [-0.36, 0.36, -0.85, 0.7], keen: 1.75 },
        measured,
      );
      expect(draw.length).toBeLessThan(420);
    }
  });
});

describe('the skin of the lava', () => {
  it('is cooler the thicker it is', () => {
    expect(top(0.005)).toBeGreaterThan(top(0.05));
    expect(top(0.05)).toBeGreaterThan(top(0.4));
    expect(top(0.4)).toBeLessThan(800);
  });
  it('thickens as the square root of the time where nothing stirs it, as Stefan found', () => {
    const l = new Lava();
    l.thick.fill(0.004);
    // a quarter of an hour, and then three more
    for (let i = 0; i < 450; i++) l.step(1 / 30, 60, 0);
    const one = l.thick[0]!;
    for (let i = 0; i < 1350; i++) l.step(1 / 30, 60, 0);
    expect(l.thick[0]! / one).toBeGreaterThan(1.9);
    expect(l.thick[0]! / one).toBeLessThan(2.1);
  });
  it('is torn in some places and piled up in others when it is stirred', () => {
    const l = new Lava();
    for (let i = 0; i < 900; i++) l.step(1 / 30, 60, 1);
    const s = [...l.thick].sort((a, b) => a - b);
    expect(s[Math.floor(s.length * 0.95)]! / s[Math.floor(s.length * 0.05)]!).toBeGreaterThan(3);
  });
});
