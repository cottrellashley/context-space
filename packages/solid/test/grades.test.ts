import { describe, expect, it } from 'vitest';
import {
  type Fine,
  gradesOf,
  Maker,
  type Mat,
  orderOf,
  roomOf,
  type Shape,
  Sorter,
  STRIDE,
  type Vec,
} from '../src/index.ts';

const NONE: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const chance = (n: number): number => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};
/** A ball with a pole at each end, and a pipe that is bent and open. */
const ball = new Maker()
  .skin(
    (i, j) => {
      const [up, round] = [(i / 24) * Math.PI, (j / 32) * Math.PI * 2];
      return [Math.sin(up) * Math.cos(round), -1.4 * Math.cos(up), -0.8 * Math.sin(up) * Math.sin(round)];
    },
    24,
    32,
    (i, j) => [i / 24, j / 32],
  )
  .shape('ball');
const pipe = new Maker()
  .tube(
    Array.from({ length: 41 }, (_, i) => ({
      ...{ at: [Math.sin(i / 9), i / 20, Math.cos(i / 9)] as Vec, tall: 0.12, wide: 0.12 },
    })),
  )
  .shape('pipe');
const place = (s: Shape, i: number): string =>
  [0, 1, 2].map((k) => Math.round(s.corners[i * STRIDE + k]! * 1e4) || 0).join(' ');
/** How often each side of a triangle is there, told by where its ends are. */
function sides(s: Shape, order: ArrayLike<number>): Map<string, number> {
  const all = new Map<string, number>();
  for (let i = 0; i < order.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [place(s, order[i + k]!), place(s, order[i + ((k + 1) % 3)]!)];
      const id = a < b ? `${a}|${b}` : `${b}|${a}`;
      all.set(id, (all.get(id) ?? 0) + 1);
    }
  return all;
}

describe('the coarser versions of a shape', () => {
  it('use fewer and fewer of the same corners', () => {
    for (const shape of [ball, pipe]) {
      const grades = gradesOf(shape);
      expect(grades.length).toBeGreaterThan(3);
      expect(grades[0]).toEqual({ order: orderOf(shape), off: 0 });
      grades.slice(1).forEach(({ order, off }, g) => {
        expect(order.length).toBeLessThan(grades[g]!.order.length * 0.7 + 1);
        expect(off).toBeGreaterThan(grades[g]!.off);
        expect(Math.max(...order)).toBeLessThan(shape.corners.length / STRIDE);
      });
    }
  });
  it('have no gap where a tube closes or at a pole', () => {
    for (const { order } of gradesOf(ball))
      expect([...sides(ball, order).values()].every((n) => n === 2)).toBe(true);
    // a pipe is open at its two ends, and nowhere else
    for (const { order } of gradesOf(pipe)) {
      const open = [...sides(pipe, order).values()].filter((n) => n !== 2).length;
      expect(open).toBeLessThanOrEqual(32);
      expect(open).toBeLessThan(order.length / 3);
    }
  });
});

describe('what is drawn of many copies', () => {
  const sight = {
    ...{ at: [140, 90], page: [320, 200] as const, px: 40, far: 300, into: true, dpr: 2 },
    turn: [0.8, 0, 0.6, 0, 1, 0, -0.6, 0, 0.8] as Mat,
  };
  const fine: Fine = { ...roomOf(pipe), offs: gradesOf(pipe).map((g) => g.off) };
  const count = 4000;
  const data = new Float32Array(count * 8);
  for (let i = 0; i < count; i++) {
    const q = [0, 1, 2, 3].map((k) => chance(i * 9 + k) - 0.5);
    const l = Math.hypot(...q);
    data.set(
      [0, 1, 2].map((k) => (chance(i * 9 + 4 + k) - 0.5) * 24),
      i * 8,
    );
    data[i * 8 + 3] = 0.2 + chance(i * 9 + 7);
    data.set(
      q.map((v) => v / l),
      i * 8 + 4,
    );
  }
  const many = { key: 'pipes', version: 0, data, count };
  const [size, where] = [[1, 1, 1] as const, [0.5, -0.2, 0.3] as const];

  /** Where a corner of a copy is on the page, and how far from the eye. */
  function seen(i: number, c: number): readonly [x: number, y: number, deep: number] {
    const k = i * 8;
    const [qx, qy, qz, qw] = [data[k + 4]!, data[k + 5]!, data[k + 6]!, data[k + 7]!];
    const p = [0, 1, 2].map((a) => pipe.corners[c * STRIDE + a]! * data[k + 3]!) as [number, number, number];
    const u = [qy * p[2] - qz * p[1], qz * p[0] - qx * p[2], qx * p[1] - qy * p[0]] as const;
    const v = [
      p[0] + 2 * (qw * u[0] + qy * u[2] - qz * u[1]) + data[k]! + where[0],
      p[1] + 2 * (qw * u[1] + qz * u[0] - qx * u[2]) + data[k + 1]! + where[1],
      p[2] + 2 * (qw * u[2] + qx * u[1] - qy * u[0]) + data[k + 2]! + where[2],
    ] as const;
    const t = sight.turn;
    const w = [0, 3, 6].map((r) => (t[r]! * v[0] + t[r + 1]! * v[1] + t[r + 2]! * v[2]) * sight.px);
    const deep = sight.far - w[2]!;
    return [sight.at[0]! + (w[0]! * sight.far) / deep, sight.at[1]! - (w[1]! * sight.far) / deep, deep];
  }

  it('leaves out only what cannot be seen', () => {
    const sorter = new Sorter();
    const runs = sorter.sort(many, where, NONE, size, fine, sight);
    const kept = new Set<string>();
    for (const { from, count } of runs)
      for (let i = from; i < from + count; i++) kept.add(sorter.data.subarray(i * 8, i * 8 + 8).join());
    let on = 0;
    for (let i = 0; i < count; i++) {
      let inside = false;
      for (let c = 0; c < pipe.corners.length / STRIDE && !inside; c += 5) {
        const [x, y, deep] = seen(i, c);
        inside = deep > 0.17 * sight.far && x > 0 && x < sight.page[0] && y > 0 && y < sight.page[1];
      }
      if (!inside) continue;
      on++;
      expect(kept.has(data.subarray(i * 8, i * 8 + 8).join()), `${i}`).toBe(true);
    }
    expect(on).toBeGreaterThan(200);
    // and it does leave out most of the rest
    expect(kept.size).toBeLessThan(on * 1.4);
  });
  it('is drawn more coarsely when it is small, and never flickers between two', () => {
    const sorter = new Sorter();
    const grade = (px: number): number =>
      sorter.one([0, 0, 0], NONE, size, fine, { ...sight, px, into: false });
    expect(grade(4000)).toBe(0);
    expect(grade(3)).toBeGreaterThan(1);
    expect(grade(0.02)).toBe(-1);
    // it goes to a coarser one later than it comes back to a finer one
    const was = new Uint8Array(1);
    const one = { key: '', version: 0, data: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1), count: 1 };
    const next = (px: number): number =>
      sorter.sort(one, [0, 0, 0], NONE, size, fine, { ...sight, px, into: false }, was)[0]!.grade;
    let changes = 0;
    let before = next(60);
    for (let i = 0; i < 400; i++) {
      const g = next(60 * (1 + 0.02 * Math.sin(i)));
      if (g !== before) changes++;
      before = g;
    }
    expect(changes).toBeLessThanOrEqual(1);
  });
  it('has the nearest first', () => {
    const sorter = new Sorter();
    for (const { from, count } of sorter.sort(many, where, NONE, size, fine, sight)) {
      const near = (i: number): number => {
        const k = i * 8;
        const t = sight.turn;
        return t[6]! * sorter.data[k]! + t[7]! * sorter.data[k + 1]! + t[8]! * sorter.data[k + 2]!;
      };
      // the copies are 24 units deep and stand in 16 rows
      for (let i = from + 1; i < from + count; i++)
        expect(near(i)).toBeLessThan(near(i - 1) + (24 * 1.8) / 8);
    }
  });
});
