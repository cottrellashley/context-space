import { describe, expect, it } from 'vitest';
import { layOut } from '../src/layout.ts';
import { between, fields, kept, layMind, subjects } from '../src/mind.ts';

describe('the shape', () => {
  it.each([
    [1316, 660],
    [724, 800],
    [370, 576],
    [300, 350],
  ])('gives both ends most of a page of %i by %i, and stays on it', (w, h) => {
    const l = layOut({ x: 10, y: 20, w, h });
    for (const [x, y] of [l.universe, l.mind]) {
      expect(x - l.end).toBeGreaterThanOrEqual(9.9);
      expect(x + l.end).toBeLessThanOrEqual(10.1 + w);
      expect(y - l.end).toBeGreaterThanOrEqual(19.9);
      expect(y + l.end).toBeLessThanOrEqual(20.1 + h);
    }
    const apart = Math.hypot(l.mind[0] - l.universe[0], l.mind[1] - l.universe[1]) - 2 * l.end;
    expect(apart).toBeGreaterThan(0);
    expect(apart).toBeLessThan(l.end * 0.3);
  });
});
describe('the mind', () => {
  it('leans only on what is in it', () => {
    for (const s of subjects.values())
      for (const [id] of s.needs) expect(subjects.has(id), `${s.id} ${id}`).toBe(true);
  });
  it('keeps every subject on the page, and no two in one place', () => {
    for (const [ax, ay] of [
      [585, 340],
      [168, 346],
    ] as const) {
      const all = [...layMind(ax, ay).subjects.values()];
      expect(all.length).toBe(fields.reduce((n, f) => n + f.subjects.length, 0));
      for (const [i, a] of all.entries()) {
        expect(Math.abs(a.x)).toBeLessThan(ax * 1.1);
        expect(Math.abs(a.y)).toBeLessThan(ay * 1.1);
        for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r * 2);
      }
    }
  });
  it('ends a flight where it was going, and never leaves the world', () => {
    const a = { x: 0, y: 0, m: 1 };
    const b = { x: 100, y: -50, m: 9 };
    const end = between(a, b, 1);
    expect(end.x).toBeCloseTo(100);
    expect(end.m).toBeCloseTo(9);
    expect(kept({ x: 900, y: 0, m: 2 }, 400, 300).x).toBe(200);
    expect(kept({ x: 900, y: 0, m: 0.2 }, 400, 300)).toEqual({ x: 0, y: 0, m: 1 });
  });
});
