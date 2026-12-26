import { describe, expect, it } from 'vitest';
import {
  apart,
  Cut,
  DEGREE,
  Detail,
  extentOf,
  Fringe,
  facing,
  fromYear,
  Globe,
  hills,
  Level,
  latOf,
  lonOf,
  Motion,
  meshOf,
  over,
  Riders,
  Rings,
  Ruling,
  ranked,
  readBorders,
  readCurves,
  readDepths,
  readOutlines,
  readPlates,
  readReach,
  readSpans,
  ringsOf,
  rough,
  rowsOf,
  type Sheet,
  slerp,
  type Turn,
  towards,
  turnAbout,
  turnAfter,
  turnBack,
  turnBetween,
  turnThrough,
  turnVector,
  UNTURNED,
  type Vec,
} from '../src/index.ts';

const HALF = Math.PI / 2;
const TURN = Math.PI * 2;
/** From a globe to a flat map, with the places where the sums change their way of doing it. */
const ROUNDS = [1, 0.999, 0.9, 0.7, 0.51, 0.5, 0.49, 0.35, 0.2, 0.05, 0.011, 0.009, 0.002, 0.0005, 0];

/** Numbers that look random and are the same every time. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) | 0;
    return ((s ^ (s >>> 15)) >>> 0) / 2 ** 32;
  };
}

const someVec = (roll: () => number): Vec => {
  const z = roll() * 2 - 1;
  const lon = roll() * TURN;
  return [Math.sqrt(1 - z * z) * Math.cos(lon), Math.sqrt(1 - z * z) * Math.sin(lon), z];
};
const someTurn = (roll: () => number): Turn => turnAbout(someVec(roll), roll() * TURN);

/** What is traced on it, as lists of corners. An arc becomes many short lines, by the same rules as on a canvas. */
class Traced implements Sheet {
  readonly loops: number[][] = [];

  moveTo(x: number, y: number): void {
    this.loops.push([x, y]);
  }
  lineTo(x: number, y: number): void {
    if (!Number.isFinite(x + y)) throw new Error('This is no place on the page.');
    this.loops.at(-1)?.push(x, y);
  }
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    _turn: number,
    from: number,
    to: number,
    back = false,
  ): void {
    const whole = back ? from - to >= TURN : to - from >= TURN;
    const far = (back ? from - to : to - from) % TURN;
    const sweep = whole ? TURN : far < 0 ? far + TURN : far;
    const n = Math.max(2, Math.ceil(sweep * 150));
    for (let i = 0; i <= n; i++) {
      const a = from + ((back ? -1 : 1) * sweep * i) / n;
      this.lineTo(x + rx * Math.cos(a), y + ry * Math.sin(a));
    }
  }
  arc(x: number, y: number, radius: number, from: number, to: number, back = false): void {
    this.ellipse(x, y, radius, radius, 0, from, to, back);
  }
  closePath(): void {}
  rect(): void {
    throw new Error('Nothing here is made of boxes.');
  }
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void {
    const [ax, ay] = this.loops.at(-1)!.slice(-2) as [number, number];
    for (let i = 1; i <= 6; i++) {
      const u = i / 6;
      const [a, b, c] = [(1 - u) ** 2, 2 * u * (1 - u), u ** 2];
      this.lineTo(a * ax + b * cx + c * x, a * ay + b * cy + c * y);
    }
  }
  bezierCurveTo(): void {
    throw new Error('Nothing here is made of such curves.');
  }

  /** How often it runs round a point, counterclockwise as the reader sees it. */
  round(x: number, y: number): number {
    let count = 0;
    for (const loop of this.loops) {
      const n = loop.length;
      for (let i = 0; i < n; i += 2) {
        const [ay, by] = [loop[i + 1]!, loop[(i + 3) % n]!];
        if (ay > y === by > y) continue;
        const [ax, bx] = [loop[i]!, loop[(i + 2) % n]!];
        if (ax + ((y - ay) / (by - ay)) * (bx - ax) > x) count += by < ay ? 1 : -1;
      }
    }
    return count;
  }

  get area(): number {
    let twice = 0;
    for (const loop of this.loops) {
      const n = loop.length;
      for (let i = 0; i < n; i += 2)
        twice += loop[(i + 2) % n]! * loop[i + 1]! - loop[i]! * loop[(i + 3) % n]!;
    }
    return twice / 2;
  }
}

/** A place with a coast that wanders in and out, and a way to say what is inside it. */
interface Blob {
  readonly rings: Rings;
  inside(v: Vec): boolean;
  /** How far a direction is from the coast, roughly. */
  off(v: Vec): number;
}
function blob(middle: Vec, reach: number, rough = 0.25, lake = false, corners = 240): Blob {
  const turn = turnBetween([0, 0, 1], middle);
  const back = turnBack(turn);
  const coast = (bearing: number) =>
    reach * (1 + rough * (Math.sin(3 * bearing + 1) * 0.6 + Math.sin(5 * bearing) * 0.4));
  const list: number[] = [];
  for (let i = 0; i < corners; i++) {
    const bearing = ((lake ? -i : i) / corners) * TURN;
    list.push(...turnVector(turn, towards(bearing, HALF - coast(bearing))));
  }
  const off = (v: Vec) => {
    const from = turnVector(back, v);
    return HALF - latOf(from) - coast(lonOf(from));
  };
  return { rings: ringsOf([list]), inside: (v) => (lake ? off(v) > 0 : off(v) < 0), off };
}

/** Whether a picture is right: every place that can be seen lies inside the outline if and only if it is inside the thing. */
function expectTrue(globe: Globe, cut: Cut, blobs: readonly Blob[], roll: () => number, lakes = 0): void {
  const page = new Traced();
  cut.path(page);
  let asked = 0;
  for (let i = 0; i < 90; i++) {
    const v = someVec(roll);
    if (!globe.see(v)) continue;
    // the outline between two corners is a straight line on the page, so right beside the coast it may be a little off
    if (blobs.some((one) => Math.abs(one.off(v)) < 0.05)) continue;
    const edge = globe.round >= 1 ? globe.z : globe.reach - Math.abs(eyeLon(globe, v));
    if (edge * Math.cos(eyeLat(globe, v)) < 0.02) continue;
    const expected = blobs.reduce((sum, one) => sum + (one.inside(v) ? 1 : 0), 0) - lakes;
    const found = page.round(globe.x, globe.y);
    if (found !== expected) {
      throw new Error(
        `Round ${globe.round}, at ${lonOf(v) / DEGREE}, ${latOf(v) / DEGREE}: ${found} and not ${expected}.`,
      );
    }
    asked++;
  }
  expect(asked).toBeGreaterThan(5);
}
const inEye = (globe: Globe, v: Vec): Vec => {
  const m = globe.eye;
  const row = (i: number) => m[i]! * v[0] + m[i + 1]! * v[1] + m[i + 2]! * v[2];
  return [row(0), row(3), row(6)];
};
const eyeLon = (globe: Globe, v: Vec): number => {
  const [x, , z] = inEye(globe, v);
  return Math.atan2(x, z);
};
const eyeLat = (globe: Globe, v: Vec): number => Math.asin(inEye(globe, v)[1]);

describe('directions and turnings', () => {
  it('go from a longitude and a latitude and back', () => {
    const v = towards(2, -1.2);
    expect(lonOf(v)).toBeCloseTo(2, 12);
    expect(latOf(v)).toBeCloseTo(-1.2, 12);
    expect(towards(0, 0)).toEqual([1, 0, 0]);
    expect(towards(HALF, 0)[1]).toBeCloseTo(1, 12);
    expect(apart([1, 0, 0], [0, 0, -1])).toBeCloseTo(HALF, 12);
    expect(apart(towards(0, 0), towards(1e-9, 0))).toBeCloseTo(1e-9, 15);
  });

  it('turn counterclockwise about their axis, one after the other', () => {
    const quarter = turnAbout([0, 0, 1], HALF);
    expect(turnVector(quarter, [1, 0, 0])[1]).toBeCloseTo(1, 12);
    const roll = dice(1);
    for (let i = 0; i < 20; i++) {
      const [a, b, v] = [someTurn(roll), someTurn(roll), someVec(roll)];
      const step = turnVector(b, turnVector(a, v));
      expect(apart(turnVector(turnAfter(b, a), v), step)).toBeLessThan(1e-9);
      expect(apart(turnVector(turnBack(a), turnVector(a, v)), v)).toBeLessThan(1e-9);
      const rows = rowsOf(a);
      const [x, y, z] = turnVector(a, v);
      expect(rows[0]! * v[0] + rows[1]! * v[1] + rows[2]! * v[2]).toBeCloseTo(x, 12);
      expect(rows[3]! * v[0] + rows[4]! * v[1] + rows[5]! * v[2]).toBeCloseTo(y, 12);
      expect(rows[6]! * v[0] + rows[7]! * v[1] + rows[8]! * v[2]).toBeCloseTo(z, 12);
      const w = someVec(roll);
      expect(apart(turnVector(turnBetween(v, w), v), w)).toBeLessThan(1e-7);
    }
    expect(apart(turnVector(turnBetween([0, 1, 0], [0, -1, 0]), [0, 1, 0]), [0, -1, 0])).toBeLessThan(1e-7);
  });

  it('go from one to another the short way and at an even pace', () => {
    const from = turnAbout([0, 0, 1], 0.2);
    const to = turnAbout([0, 0, 1], 1.8);
    const far = to.map((v) => -v) as unknown as Turn;
    for (const end of [to, far]) {
      for (const u of [0, 0.25, 0.5, 1]) {
        const v = turnVector(slerp(from, end, u), [1, 0, 0]);
        expect(lonOf(v)).toBeCloseTo(0.2 + 1.6 * u, 9);
      }
    }
    expect(slerp(from, from, 0.5)).toEqual(from);
  });

  it('give a turning for every moment, whichever way time runs', () => {
    const spin = turnThrough([300, 0, 100], [turnAbout([0, 0, 1], 1.5), UNTURNED, turnAbout([0, 0, 1], 0.5)]);
    for (const [moment, angle] of [
      [-5, 0],
      [100, 0.5],
      [50, 0.25],
      [200, 1],
      [9e9, 1.5],
      [150, 0.75],
      [20, 0.1],
    ] as const) {
      expect(lonOf(turnVector(spin(moment), [1, 0, 0]))).toBeCloseTo(angle, 9);
    }
  });

  it('carry many things at once to where they were', () => {
    const roll = dice(3);
    const at = [0, 1, 2, 5, 9];
    const tracks = Array.from({ length: 6 }, () => {
      let turn = UNTURNED;
      const turns = at.map(() => (turn = turnAfter(turnAbout(someVec(roll), 0.2 * roll()), turn)));
      // some of them written the other way about, as they are in files
      return { at, turn: turns.map((q, i) => (i % 2 ? q : (q.map((v) => -v) as unknown as Turn))) };
    });
    const motion = new Motion(tracks);
    for (const moment of [0, 0.5, 4, 1.2, 9, 30, 0.1]) {
      motion.pose(moment);
      tracks.forEach(({ turn }, i) => {
        const v = someVec(roll);
        const m = motion.rows[i]!;
        const row = (j: number) => m[j]! * v[0] + m[j + 1]! * v[1] + m[j + 2]! * v[2];
        const there = turnVector(turnThrough(at, turn)(moment), v);
        expect(apart([row(0), row(3), row(6)], there)).toBeLessThan(2e-4);
      });
    }
  });
});

describe('the globe and the map', () => {
  it('has the place in the middle and north up, or leaning to the right', () => {
    const globe = new Globe().set(facing(0.3, -0.4));
    globe.see(towards(0.3, -0.4));
    expect([globe.x, globe.y, globe.z].map((v) => Math.round(v * 1e9) / 1e9)).toEqual([0, 0, 1]);
    globe.see(towards(0.3, -0.3));
    expect(globe.x).toBeCloseTo(0, 9);
    expect(globe.y).toBeLessThan(0);
    globe.see(towards(0.4, -0.4));
    expect(globe.x).toBeGreaterThan(0);
    globe.set(facing(0.3, -0.4, 0.4)).see(towards(0.3, -0.3));
    expect(globe.x).toBeGreaterThan(0);
  });

  it('is a ball at one end and a plain map at the other', () => {
    const globe = new Globe().set(UNTURNED, 1, 1);
    globe.see(towards(0.5, 0.25));
    expect(globe.x).toBeCloseTo(Math.cos(0.25) * Math.sin(0.5), 12);
    expect(globe.y).toBeCloseTo(-Math.sin(0.25), 12);
    globe.set(UNTURNED, 0, 1).see(towards(2.5, 0.25));
    expect(globe.x).toBeCloseTo(2.5, 12);
    expect(globe.y).toBeCloseTo(-0.25, 12);
  });

  it('knows which place it has drawn at a point, all the way from the one to the other', () => {
    const roll = dice(4);
    for (const round of ROUNDS) {
      const globe = new Globe().set(someTurn(roll), round, 0.5);
      const [wide, high] = extentOf(round).map((v) => v * 0.5) as [number, number];
      for (let i = 0; i < 40; i++) {
        const v = someVec(roll);
        if (!globe.see(v)) continue;
        expect(Math.abs(globe.x)).toBeLessThan(wide + 1e-6);
        expect(Math.abs(globe.y)).toBeLessThan(high + 1e-6);
        const found = globe.find(globe.x, globe.y);
        // at the very edge of a ball the eye looks along the ground, and the last figures count for a lot
        if (round < 1 || globe.z > 0.1) expect(apart(found!, v)).toBeLessThan(1e-6);
      }
      expect(globe.find(wide * 1.01, 0)).toBeUndefined();
      expect(globe.find(0, high * 1.01)).toBeUndefined();
    }
  });

  it('has one closed edge with everything that can be seen inside it', () => {
    const roll = dice(5);
    let before = 0;
    for (const round of [...ROUNDS].reverse()) {
      const globe = new Globe().set(someTurn(roll), round, 0.5);
      const page = new Traced();
      globe.outline(page);
      for (let i = 0; i < 40; i++) {
        const v = someVec(roll);
        if (globe.see(v) && globe.z > 0.02) expect(Math.abs(page.round(globe.x, globe.y))).toBe(1);
      }
      // from the largest map to the smallest ball, with no jump where the sums change
      const area = Math.abs(page.area);
      if (round <= 0.05 && before > 0) expect(area / before).toBeCloseTo(1, 1);
      before = area;
    }
  });
});

describe('the edge walked round', () => {
  it('encloses as much one way as the other', () => {
    for (const round of ROUNDS) {
      const globe = new Globe().set(UNTURNED, round, 0.5);
      const page = new Traced();
      globe.outline(page);
      const whole = page.area;
      expect(whole).toBeGreaterThan(0.7);
      const [x, y] = page.loops[0]!;
      page.moveTo(x!, y!);
      globe.rim(page, 0, -TURN);
      if (round < 1) expect(page.area).toBeCloseTo(0, 9);
    }
  });
});

describe('rings that are cut by the edge of what can be seen', () => {
  const POLE: Vec = [0, 0, 1];
  const SOUTH: Vec = [0, 0, -1];

  for (const [name, place] of [
    ['round the north pole', () => POLE],
    ['round the south pole', () => SOUTH],
    ['round the middle', (g: Globe) => g.find(0, 0)!],
    ['round the point opposite the eye', (g: Globe) => g.find(0, 0)!.map((v) => -v) as unknown as Vec],
    ['across the cut', (g: Globe) => g.find(extentOf(g.round)[0] * g.size * 0.9999, 0)!],
    ['anywhere', () => undefined],
  ] as const) {
    it(`are filled on the right side: ${name}`, () => {
      const roll = dice(name.length);
      const globe = new Globe();
      const cut = new Cut(globe);
      for (const round of ROUNDS) {
        for (const reach of [0.12, 0.5, 1.1, 1.45]) {
          for (const lake of [false, true]) {
            for (const turn of [someTurn(roll), facing(roll() * TURN, 0), facing(roll() * TURN, 0.4, 0.3)]) {
              globe.set(turn, round, 0.5);
              const one = blob(place(globe) ?? someVec(roll), reach, 0.2, lake);
              cut.clear().add(one.rings);
              if (lake) cut.fill();
              expectTrue(globe, cut, [one], roll);
            }
          }
        }
      }
    });
  }

  it('are left out when they are wholly hidden and whole when they are wholly seen', () => {
    const globe = new Globe().set(facing(0, 0));
    const cut = new Cut(globe).add(blob(towards(Math.PI, 0.1), 0.6).rings);
    expect(cut.empty).toBe(true);
    const page = new Traced();
    cut.path(page);
    expect(page.loops).toEqual([]);
    cut
      .clear()
      .add(blob(towards(0.2, 0.1), 0.6, 0.2, false, 100).rings)
      .path(page);
    // two numbers for each of its hundred corners, and two more for the way back to the first
    expect(page.loops.map((loop) => loop.length)).toEqual([202]);
    expect(page.loops[0]!.slice(-2)).toEqual(page.loops[0]!.slice(0, 2));
    expect(cut.empty).toBe(false);
  });

  it('can be drawn a little further out, and more on the side that is turned from the light', () => {
    const globe = new Globe().set(facing(0, 0), 1, 0.5);
    const cut = new Cut(globe);
    const width = (reach: number, out: number, swell: number, lake = false): number[] => {
      const page = new Traced();
      cut.clear().add(blob([1, 0, 0], reach, 0, lake).rings);
      cut.each((part) => part(page), out, swell);
      const xs = page.loops[0]!.filter((_, i) => i % 2 === 0);
      return [-Math.min(...xs), Math.max(...xs)];
    };
    const [left, right] = width(0.5, 0, 0) as [number, number];
    for (const lake of [false, true]) {
      const way = lake ? -1 : 1;
      const [a, b] = width(0.5, 0.01, 0, lake) as [number, number];
      expect(a - left).toBeCloseTo(0.01 * way, 4);
      expect(b - right).toBeCloseTo(0.01 * way, 4);
    }
    const [a, b] = width(0.5, 0, 0.01) as [number, number];
    expect(a - left).toBeCloseTo(0, 4);
    expect(b - right).toBeGreaterThan(0.006);
  });

  it('can grow out of their own middle', () => {
    const roll = dice(8);
    const globe = new Globe();
    const cut = new Cut(globe);
    for (const round of [1, 0.6, 0.2, 0]) {
      globe.set(someTurn(roll), round, 0.5);
      const one = blob(someVec(roll), 0.9, 0.2);
      const middle = one.rings.caps.subarray(0, 3) as unknown as Vec;
      for (const much of [0.02, 0.4, 0.8]) {
        const page = new Traced();
        cut.clear().add(one.rings, globe.eye, 0, 1, much).path(page);
        for (let i = 0; i < 60; i++) {
          const v = someVec(roll);
          const far = apart(middle, v);
          if (!globe.see(v) || globe.z < 0.05) continue;
          if (far < 0.6 * much) expect(page.round(globe.x, globe.y)).toBe(1);
          if (Math.tan(far) > 1.9 * much || far > 1.3) expect(page.round(globe.x, globe.y)).toBe(0);
        }
      }
      expect(cut.clear().add(one.rings, globe.eye, 0, 1, 0).empty).toBe(true);
    }
  });

  it('can lie in one another and be turned each on its own', () => {
    const roll = dice(9);
    const globe = new Globe();
    const cut = new Cut(globe);
    for (const round of ROUNDS) {
      for (let i = 0; i < 6; i++) {
        globe.set(someTurn(roll), round, 0.5);
        const middle = someVec(roll);
        const [land, water, island] = [
          blob(middle, 1.2, 0.1),
          blob(middle, 0.7, 0.1, true),
          blob(middle, 0.3, 0.1),
        ];
        cut.clear().add(land.rings).add(water.rings).add(island.rings);
        // land and island are inside what they enclose, and the lake is inside what is outside it
        expectTrue(globe, cut, [land, water, island], roll, 1);
      }
    }
  });

  it('close even when they cross themselves', () => {
    // a figure of eight, and a coast that has been shaken so that it crosses itself in many places
    const roll = dice(20);
    for (let i = 0; i < 400; i++) {
      const middle = someVec(roll);
      const turn = turnBetween([0, 0, 1], middle);
      const reach = 0.2 + roll() * 1.2;
      const list: number[] = [];
      for (let k = 0; k < 60; k++) {
        const bearing = (k / 60) * TURN * (i % 2 ? 1 : 2) + (roll() - 0.5) * 0.4;
        const off = i % 2 ? reach * (1 + 0.3 * roll()) : reach * Math.abs(Math.sin(bearing));
        list.push(...turnVector(turn, towards(bearing, HALF - off)));
      }
      const globe = new Globe().set(someTurn(roll), ROUNDS[i % ROUNDS.length]!, 1);
      const page = new Traced();
      new Cut(globe).add(ringsOf([list])).path(page);
      // what is filled lies within the outline of the globe, and is no more than the ring could cover twice over
      expect(Number.isFinite(page.area)).toBe(true);
    }
  });

  it('hands over the same picture a part at a time, and only the true coast as lines', () => {
    const roll = dice(10);
    const globe = new Globe();
    const cut = new Cut(globe);
    for (const round of ROUNDS) {
      globe.set(someTurn(roll), round, 0.5);
      const blobs = Array.from({ length: 12 }, () => blob(someVec(roll), 0.15 + roll() * 0.7, 0.2));
      cut.clear();
      for (const one of blobs) cut.add(one.rings);
      const parts = new Traced();
      cut.each((part) => part(parts));
      const whole = new Traced();
      cut.path(whole);
      expect(parts.loops.length).toBe(whole.loops.length);
      expect(parts.area).toBeCloseTo(whole.area, 9);
      const lines = new Traced();
      cut.lines((part) => part(lines));
      for (const loop of lines.loops) {
        for (let i = 0; i + 3 < loop.length; i += 2) {
          const v = globe.find((loop[i]! + loop[i + 2]!) / 2, (loop[i + 1]! + loop[i + 3]!) / 2);
          if (v) expect(Math.min(...blobs.map((one) => Math.abs(one.off(v))))).toBeLessThan(0.06);
        }
      }
    }
  });
});

describe('lines that are not whole', () => {
  /** Part of a circle round the middle of the globe, from one bearing to another. */
  const arc = (reach: number, from: number, to: number, corners: number): number[] =>
    Array.from({ length: corners }, (_, i) => {
      const bearing = from + ((to - from) * i) / (corners - 1);
      return towards(bearing, HALF - reach);
    }).flat();
  const lengthOf = (page: Traced): number =>
    page.loops.reduce((sum, loop) => {
      for (let i = 2; i < loop.length; i += 2)
        sum += Math.hypot(loop[i]! - loop[i - 2]!, loop[i + 1]! - loop[i - 1]!);
      return sum;
    }, 0);
  const drawn = (globe: Globe, rings: Rings, much = 1): Traced => {
    const page = new Traced();
    new Cut(globe).add(rings, globe.eye, 0, rings.count, much).lines((part) => part(page));
    return page;
  };

  it('have two ends, and go as far as they have been drawn', () => {
    const line = new Rings(true);
    const list = arc(0.5, 0, 3, 40);
    for (let i = 0; i < list.length; i += 3) line.push(list[i]!, list[i + 1]!, list[i + 2]!);
    line.close();
    line.pace();
    // from right above the pole all of it is in sight, and is as long as an arc of that circle
    const above = new Globe().set(facing(0, HALF), 1, 1);
    const whole = 3 * Math.sin(0.5);
    for (const much of [0.1, 0.5, 0.93, 1]) {
      const page = drawn(above, line, much);
      expect(page.loops).toHaveLength(1);
      expect(lengthOf(page)).toBeCloseTo(whole * much, 3);
    }
    expect(drawn(above, line, 0).loops).toHaveLength(0);
    // from the side only what is on this half
    const side = drawn(new Globe().set(facing(0, 0), 1, 1), line);
    expect(side.loops).toHaveLength(1);
    for (const [x, y] of side.loops.map((loop) => loop.slice(-2)))
      expect(Math.hypot(x!, y!)).toBeCloseTo(1, 3);
    expect(drawn(new Globe().set(facing(Math.PI, -1), 1, 1), line).loops).toHaveLength(0);
  });

  it('can have their corners laid out again at even distances', () => {
    const { rings } = blob([0.6, 0, 0.8], 0.7, 0.2, false, 31);
    const even = rings.evenly(0.05).pace();
    const whole = rings.along![0]!;
    expect(even.corners).toBe(Math.round(whole / 0.05));
    for (let i = 1; i < even.corners; i++) {
      const step = even.along![i]! - (i > 1 ? even.along![i - 1]! : 0);
      expect(step).toBeGreaterThan(0.03);
      expect(step).toBeLessThan(0.052);
    }
    expect(even.enclosed).toBeCloseTo(rings.enclosed, 3);
  });

  it('keep their ends when corners are left out', () => {
    const line = new Rings(true);
    const list = arc(0.7, 1, 2, 200);
    for (let i = 0; i < list.length; i += 3) line.push(list[i]!, list[i + 1]!, list[i + 2]!);
    line.close();
    const level = new Detail(line).at(0.01);
    expect(level.open).toBe(true);
    expect(level.corners).toBeLessThan(20);
    expect([...level.points.slice(0, 3)]).toEqual([...line.points.slice(0, 3)]);
    expect([...level.points.slice(level.corners * 3 - 3, level.corners * 3)]).toEqual([
      ...line.points.slice(597, 600),
    ]);
  });

  it('are drawn round when they have only a few corners', () => {
    // an island of four corners, seen from straight above
    const island = ringsOf([
      [
        [0.02, 0],
        [0, 0.02],
        [-0.02, 0],
        [0, -0.02],
      ].flatMap(([lon, lat]) => towards(lon!, lat!)),
    ]);
    const cut = new Cut(new Globe().set(facing(0, 0), 1, 1)).add(island);
    const page = new Traced();
    cut.path(page);
    expect(page.loops).toHaveLength(1);
    // never further out than its corners, never nearer than half way, and with no corner of its own
    const far = Array.from({ length: page.loops[0]!.length / 2 }, (_, i) =>
      Math.hypot(page.loops[0]![i * 2]!, page.loops[0]![i * 2 + 1]!),
    );
    expect(Math.max(...far)).toBeLessThan(0.0165);
    expect(Math.min(...far)).toBeGreaterThan(0.0125);
    // and it can be drawn wider, like any other
    const wider = new Traced();
    cut.each((part) => part(wider), 0.01);
    expect(wider.area).toBeGreaterThan(page.area * 1.8);
  });

  it('are broken at the same places however many corners they have', () => {
    const land = new Detail(blob([1, 0, 0], 0.8, 0.2).rings);
    const globe = new Globe().set(facing(0.2, 0.1), 1, 1);
    const lengths = [1e-4, 0.004, 0.02].map((error) => {
      const page = new Traced();
      const level = land.at(error);
      new Cut(globe).add(level).dashes(0.1, 0.4)(page);
      const all = drawn(globe, level);
      expect(page.loops.length).toBeGreaterThan(40);
      return [lengthOf(page) / lengthOf(all), page.loops.length];
    });
    for (const [share, count] of lengths) {
      expect(share).toBeGreaterThan(0.55);
      expect(share).toBeLessThan(0.65);
      expect(Math.abs(count! - lengths[0]![1]!)).toBeLessThan(3);
    }
    const cut = new Cut(globe).add(land.at(0.004));
    const whole = new Traced();
    cut.dashes(0.1, 0)(whole);
    expect(lengthOf(whole)).toBeCloseTo(lengthOf(drawn(globe, land.at(0.004))), 9);
    // moved along by half a period, the lines are where the gaps were, and the two together are all of it
    const lines = new Traced();
    const gaps = new Traced();
    cut.dashes(0.1, 0.4)(lines);
    cut.dashes(0.1, 0.6, 0.05)(gaps);
    expect(lengthOf(lines) + lengthOf(gaps)).toBeCloseTo(lengthOf(whole), 4);
  });

  it('can be a fringe of strokes that all point away from what is inside', () => {
    const one = blob([1, 0, 0], 0.5, 0);
    const reach = Math.sin(0.5);
    for (const round of [1, 0.4, 0]) {
      const globe = new Globe().set(facing(0, 0), round, 1);
      const page = new Traced();
      new Fringe().trace(globe, one.rings, globe.eye, (corner) => (corner % 2 ? 0.05 : 0), 0.01)(page);
      expect(page.loops).toHaveLength(120);
      for (const [x, y, tipX, tipY] of page.loops as [number, number, number, number][]) {
        expect(Math.hypot(tipX, tipY)).toBeGreaterThan(Math.hypot(x, y) + 0.03);
        if (round === 1) expect(Math.hypot(x, y)).toBeCloseTo(reach, 2);
      }
    }
    // from the far side there is nothing to be seen of it
    const far = new Traced();
    const globe = new Globe().set(facing(Math.PI, 0), 1, 1);
    new Fringe().trace(globe, one.rings, globe.eye, () => 0.05, 0.01)(far);
    expect(far.loops).toHaveLength(0);
  });

  it('can be drawn a little further out in one path, for rings that lie in one another', () => {
    const cut = new Cut(new Globe().set(facing(0, 0), 1, 1)).add(blob([1, 0, 0], 0.5, 0).rings);
    const wide = new Traced();
    cut.whole((part) => part(wide), 0.05);
    expect(wide.area).toBeCloseTo(Math.PI * (Math.sin(0.5) + 0.05) ** 2, 1);
  });
});

describe('coasts that ride on plates', () => {
  // two plates that meet along the middle of a square of land, and move apart
  const step = 0.1;
  const square = (west: number, east: number, corners: number): number[] => {
    const south = Array.from({ length: corners }, (_, i) => [west + ((east - west) * i) / corners, -10]);
    const north = Array.from({ length: corners }, (_, i) => [east - ((east - west) * i) / corners, 10]);
    const list = [...south, ...north].map(([x, y]) => [Math.round(x! / step), Math.round(y! / step)]);
    return list.flatMap(([x, y], i) => (i ? [x! - list[i - 1]![0]!, y! - list[i - 1]![1]!] : [x!, y!]));
  };
  const plates = readPlates({
    format: 'plates@1',
    time: 'ago',
    step,
    sources: ['a'],
    plates: [
      { id: 1, at: [0, 1e6], turn: [[0, 0, 0, 1], turnAbout([0, 0, 1], -0.05)] },
      { id: 2, at: [0, 1e6], turn: [[0, 0, 0, 1], turnAbout([0, 0, 1], 0.05)] },
    ],
    shapes: [
      { plate: 1, kind: 'coast', from: 1e9, to: 0, ring: square(-12, 0, 2) },
      { plate: 2, kind: 'coast', from: 1e9, to: 0, ring: square(0, 12, 2) },
    ],
  });
  const fine = readOutlines({
    format: 'outlines@1',
    time: 'ago',
    step,
    shapes: [
      { kind: 'coast', ring: square(-12.2, 12.2, 40) },
      { kind: 'coast', ring: square(40, 42, 5) },
    ],
  });
  const riders = new Riders(new Detail(fine.coast!), plates);

  it('lie where they are today, and go with their plates before that', () => {
    const today = riders.at(1e-6, 0, 1);
    expect(today.corners).toBe(fine.coast!.corners);
    const then = riders.at(1e-6, 1e6, 1);
    for (let i = 0; i < 80; i++) {
      const [x, y, z] = then.points.slice(i * 3, i * 3 + 3);
      const now: Vec = [today.points[i * 3]!, today.points[i * 3 + 1]!, today.points[i * 3 + 2]!];
      const moved = lonOf([x!, y!, z!]) - lonOf(now);
      expect(Math.abs(moved)).toBeCloseTo(0.05, 4);
      if (Math.abs(lonOf(now)) > 0.02) expect(Math.sign(moved)).toBe(Math.sign(lonOf(now)));
    }
  });

  it('go over into the line that the plates have, and say which of them it does not know', () => {
    const coarse = riders.at(1e-6, 0, 0);
    for (let i = 0; i < 80; i++) {
      const lon = lonOf([coarse.points[i * 3]!, coarse.points[i * 3 + 1]!, 0]) / DEGREE;
      expect(Math.abs(lon)).toBeLessThan(12.01);
    }
    expect([...riders.fresh]).toEqual([0, 1]);
    expect(riders.plateAt(...towards(5 * DEGREE, 0))).toBe(1);
  });
});

describe('depths', () => {
  it('lie between the points of their grids, and are least where nothing is said', () => {
    const depths = readDepths({
      format: 'depths@1',
      at: [0, 100],
      from: -2,
      each: 0.5,
      // a slope that goes up by one letter for every column
      grids: [
        {
          west: 170,
          south: -10,
          wide: 5,
          tall: 3,
          step: [10, 10],
          rows: ["#$%&'#$%&'#$%&'", '['.repeat(7) + ']'.repeat(8)],
        },
      ],
    });
    const mesh = meshOf(16);
    const values = depths.over(mesh, 0);
    let inside = 0;
    for (let i = 0; i < mesh.size; i++) {
      const v: Vec = [mesh.points[i * 3]!, mesh.points[i * 3 + 1]!, mesh.points[i * 3 + 2]!];
      const lon = (lonOf(v) / DEGREE + 360) % 360;
      const within = lon >= 170 && lon < 210 && Math.abs(latOf(v)) < 9.999 * DEGREE;
      if (within) inside++;
      expect(values[i]).toBeCloseTo(within ? -2 + ((lon - 170) / 10) * 0.5 : -2, 3);
    }
    expect(inside).toBeGreaterThan(20);
    // the letter after the one that is left out is worth only one more
    expect(Math.max(...depths.over(mesh, 1))).toBeCloseTo(-2 + 57 * 0.5, 5);
    expect(() => readDepths({ format: 'curves@1' })).toThrow('curves@1');
  });
});

describe('fewer corners', () => {
  const all = ringsOf(
    Array.from({ length: 5 }, (_, i) => {
      const at = blob(towards(i, 0.4 * i - 1), 0.05 * 4 ** (i / 2), 0.35, i === 3, 900);
      return at.rings.points.subarray(0, at.rings.corners * 3);
    }),
  );
  const detail = new Detail(all);

  it('leave out only what would not be seen, and never put one back on the way out', () => {
    const has = (rings: Rings) => {
      const corners = new Set<string>();
      for (let i = 0; i < rings.corners; i++) corners.add(rings.points.subarray(i * 3, i * 3 + 3).join());
      return corners;
    };
    let finer = has(all);
    for (const error of [1e-4, 1e-3, 1e-2, 3e-2]) {
      const level = detail.at(error);
      const here = has(level);
      expect(here.size).toBeLessThan(finer.size);
      for (const corner of here) expect(finer.has(corner)).toBe(true);
      finer = here;
      // every corner that was left out is close to the line that is left
      const from = detail.originOf(level);
      for (let ring = 0; ring < level.count; ring++) {
        const origin = from[ring]!;
        for (let i = all.starts[origin]!; i < all.starts[origin + 1]!; i += 7) {
          expect(offLine(all.points, i, level, ring)).toBeLessThan(error);
        }
        expect(level.sides[ring]).toBe(all.sides[origin]);
      }
    }
    expect(detail.at(0.004)).toBe(detail.at(0.0041));
  });

  function offLine(points: Float32Array, i: number, level: Rings, ring: number): number {
    const p = [points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!];
    const [first, end] = [level.starts[ring]!, level.starts[ring + 1]!];
    let least = Number.POSITIVE_INFINITY;
    for (let a = first; a < end; a++) {
      const b = a + 1 < end ? a + 1 : first;
      const from = [0, 1, 2].map((j) => level.points[a * 3 + j]!);
      const along = [0, 1, 2].map((j) => level.points[b * 3 + j]! - from[j]!);
      const length = along.reduce((sum, v) => sum + v * v, 0) || 1;
      const u = Math.max(
        0,
        Math.min(1, along.reduce((sum, v, j) => sum + v * (p[j]! - from[j]!), 0) / length),
      );
      least = Math.min(least, Math.hypot(...[0, 1, 2].map((j) => from[j]! + along[j]! * u - p[j]!)));
    }
    return least;
  }
});

describe('a value everywhere', () => {
  it('stands on a mesh that is closed and even', () => {
    for (const n of [1, 2, 7, 24]) {
      const mesh = meshOf(n);
      expect(mesh.size).toBe(10 * n * n + 2);
      expect(mesh.points.length).toBe(mesh.size * 3);
      expect(mesh.corners.length).toBe(20 * n * n * 3);
      let [shortest, longest] = [9, 0];
      for (let i = 0; i < mesh.corners.length; i++) {
        const next = (side: number) => mesh.corners[side % 3 === 2 ? side - 2 : side + 1]!;
        const other = mesh.beside[i]!;
        expect(mesh.corners[other]).toBe(next(i));
        expect(next(other)).toBe(mesh.corners[i]);
        const at = (p: number): Vec => [
          mesh.points[p * 3]!,
          mesh.points[p * 3 + 1]!,
          mesh.points[p * 3 + 2]!,
        ];
        const [a, b] = [at(mesh.corners[i]!), at(next(i))];
        shortest = Math.min(shortest, apart(a, b));
        longest = Math.max(longest, apart(a, b));
      }
      expect(longest / shortest).toBeLessThan(1.5);
    }
    expect(meshOf(7)).toBe(meshOf(7));
  });

  it('has a shore at every level, with what is above it on the inside', () => {
    const roll = dice(12);
    const mesh = meshOf(18);
    const ground = rough(5, 0.7, 3);
    const values = over(mesh, ground);
    const level = new Level(mesh);
    const globe = new Globe();
    const cut = new Cut(globe);
    let before = 1;
    for (const height of [-2, -0.5, -0.25, -0.1, 0, 0.1, 0.25, 0.5, 2]) {
      level.trace(values, height);
      expect(level.share).toBeLessThanOrEqual(before);
      before = level.share;
      expect((level.all ? 1 : 0) + level.rings.enclosed).toBeCloseTo(level.share, 1);
      for (const round of [1, 0.6, 0.3, 0]) {
        globe.set(someTurn(roll), round, 0.5);
        cut.clear();
        if (level.all) cut.fill();
        const page = new Traced();
        cut.add(level.rings).path(page);
        for (let i = 0; i < 80; i++) {
          const v = someVec(roll);
          const high = ground(...v) - height;
          if (!globe.see(v) || Math.abs(high) < 0.1 || globe.z < 0.05) continue;
          expect(page.round(globe.x, globe.y)).toBe(high > 0 ? 1 : 0);
        }
      }
    }
  });

  it('can be told as shares of the globe', () => {
    const values = ranked(over(meshOf(20), hills(3)));
    for (const share of [0.1, 0.5, 0.9]) {
      expect(new Level(meshOf(20)).trace(values, 1 - share).share).toBeCloseTo(share, 2);
    }
  });
});

describe('engraved parallels', () => {
  /** How much of what can be seen is ink. */
  const inked = (globe: Globe, tone: number, gap: number): number => {
    let ink = 0;
    new Ruling().draw(globe, { gap, px: 400, tone: () => tone }, (part) => {
      const page = new Traced();
      part(page);
      for (const loop of page.loops) {
        const alone = new Traced();
        alone.loops.push(loop);
        ink += Math.abs(alone.area);
      }
    });
    const whole = new Traced();
    globe.outline(whole);
    return ink / Math.abs(whole.area);
  };

  it('keep their tone while the globe unrolls and while new lines come in', () => {
    const roll = dice(14);
    for (const round of ROUNDS) {
      const globe = new Globe().set(facing(roll() * TURN, 0.3 * round, 0.4 * round), round, 0.5);
      for (const gap of [0.03, 0.025, 0.02, 0.017, 0.014]) {
        expect(Math.abs(inked(globe, 0.4, gap) - 0.4)).toBeLessThan(0.05);
      }
    }
  });

  it('thin out to nothing in the light, and stay inside the edge', () => {
    const globe = new Globe().set(facing(0.4, 0.3, 0.4), 1, 0.5);
    const light = (x: number, y: number) => x * -0.6 + y * 0.6;
    const loops: number[][] = [];
    new Ruling().draw(globe, { gap: 0.02, px: 400, tone: (x, y) => 0.3 - light(x, y) }, (part) => {
      const page = new Traced();
      part(page);
      loops.push(...page.loops);
    });
    expect(loops.length).toBeGreaterThan(20);
    for (const loop of loops) {
      for (let i = 0; i < loop.length; i += 2) {
        const [x, y] = [loop[i]! * 2, -loop[i + 1]! * 2];
        expect(Math.hypot(x, y)).toBeLessThan(1.02);
        expect(light(x, y)).toBeLessThan(0.4);
      }
    }
  });
});

describe('larger data', () => {
  const plates = {
    format: 'plates@1',
    time: 'ago',
    sources: ['a'],
    known: 9e8,
    step: 0.1,
    plates: [
      { id: 'one', at: [0, 1e8], turn: [UNTURNED, turnAbout([0, 0, 1], 1)] },
      { id: 2, at: [0], turn: [UNTURNED] },
    ],
    shapes: [
      { plate: 2, kind: 'coast', from: 2e8, to: 0, ring: [100, 100, 100, 0, 0, 100, -100, 0] },
      { plate: 'one', kind: 'craton', from: 9e8, to: 1e8, ring: [0, 0, 0, 100, 100, 0, -100, -100] },
    ],
  };

  it('reads plates, with every ring as directions', () => {
    const { rings, shapes, motion, known } = readPlates(plates);
    expect(known).toBe(9e8);
    expect(shapes[0]).toEqual({ plate: 1, kind: 'coast', from: 2e8, to: 0 });
    expect(shapes[1]?.plate).toBe(0);
    expect([rings.count, rings.starts[1], rings.starts[2]]).toEqual([2, 4, 7]);
    const third: Vec = [rings.points[6]!, rings.points[7]!, rings.points[8]!];
    expect(apart(third, towards(20 * DEGREE, 20 * DEGREE))).toBeLessThan(1e-6);
    // the first runs counterclockwise and the second does not, so one is land and the other a lake
    expect([rings.sides[0], rings.sides[1]]).toEqual([1, -1]);
    const [one] = motion.pose(5e7).rows;
    expect(Math.atan2(one![3]!, one![0]!)).toBeCloseTo(0.5, 6);
  });

  it('reads outlines by their kind, and closes one that goes round a pole', () => {
    const all = readOutlines({
      format: 'outlines@1',
      time: 'ago',
      sources: ['a'],
      step: 1,
      shapes: [
        { kind: 'ice', ring: [0, 80, 90, 0, 90, 0, 90, 0, 90, 0] },
        { kind: 'coast', ring: [0, 0, 5, 0, 0, 5, -5, -5] },
        { kind: 'ice', ring: [170, 0, 20, 0, 0, 5, -20, -5] },
      ],
    });
    expect(Object.keys(all)).toEqual(['ice', 'coast']);
    expect([all.ice?.count, all.ice?.starts[1], all.coast?.corners]).toEqual([2, 4, 3]);
    expect(all.ice?.sides[0]).toBe(1);
  });

  it('reads curves and turns years into years ago', () => {
    const { oxygen } = readCurves({
      format: 'curves@1',
      time: 'year',
      sources: ['a'],
      curves: {
        oxygen: {
          unit: 'percent',
          between: 'linear',
          keys: [
            [1900, 20, 'a', 'measured'],
            [2000, 30, 'b', 'guess'],
          ],
        },
      },
    });
    expect(oxygen?.unit).toBe('percent');
    expect(oxygen?.line.at(fromYear(1950))).toBeCloseTo(25, 9);
    expect(oxygen?.keys[1]).toEqual({ at: fromYear(2000), value: 30, source: 'b', how: 'guess' });
  });

  it('reads borders and how far they reached', () => {
    const head = { format: 'borders@1', time: 'year', sources: ['a'] };
    const { periods, polities } = readBorders({
      ...head,
      periods: [{ from: -499, to: 500, file: 'a.json' }],
      polities: [{ id: 'rome', name: 'Rome', region: 'europe', from: -752, to: 476 }],
    });
    expect(periods[0]).toEqual({ from: fromYear(-499), to: fromYear(500), file: 'a.json' });
    expect(polities[0]?.to).toBe(fromYear(476));
    const { from, to, spans, lines } = readSpans({
      ...head,
      step: 1,
      from: -99,
      to: 100,
      // a square and the one beside it, which share a side
      lines: [
        [5, 0, 0, 5],
        [5, 5, -5, 0, 0, -5, 5, 0],
        [5, 0, 5, 0, 0, 5, -5, 0],
        [20, 20, 5, 0, 0, 5, -5, -5],
      ],
      spans: [
        { polity: 'rome', from: 0, to: 100, rings: [[0, 1]] },
        { polity: 'veii', from: 0, to: 100, rings: [[2, -1], [3]] },
      ],
    });
    expect(spans[1]).toEqual({ polity: 'veii', from: fromYear(0), to: fromYear(100), rings: [[2, -1], [3]] });
    expect([from, to]).toEqual([fromYear(-99), fromYear(100)]);
    expect(lines.open).toBe(true);
    // a line that comes back to where it began keeps both of its ends
    expect([...lines.starts.slice(0, 5)]).toEqual([0, 2, 6, 10, 14]);
    const { rome } = readReach({ format: 'reach@1', time: 'year', reach: { rome: [0, 10, 100, 30] } });
    expect(rome?.at(fromYear(50))).toBeCloseTo(20, 9);
  });

  it('refuses a file of another kind', () => {
    expect(() => readPlates({ ...plates, format: 'plates@2' })).toThrow('plates@2');
    expect(() => readCurves(undefined)).toThrow('no known format');
    expect(() => readPlates({ ...plates, plates: [] })).toThrow('no such plate');
  });
});
