import { describe, expect, it } from 'vitest';
import { between, fields, kept, layMind, subjects } from '../src/mind.ts';

describe('the mind', () => {
  it('leans only on what is in it', () => {
    for (const s of subjects.values())
      for (const [id] of s.needs) expect(subjects.has(id), `${s.id} ${id}`).toBe(true);
  });
  it('gives every field a place of its own', () => {
    const at = [...layMind(1, 1).fields.values()].map((f) => `${f.x} ${f.y}`);
    expect(new Set(at).size).toBe(fields.length);
  });
  it('keeps every subject on its panel, and no two in one place', () => {
    for (const [ax, ay] of [
      [245, 340],
      [168, 140],
    ] as const) {
      const all = [...layMind(ax, ay).subjects.values()];
      for (const [i, a] of all.entries()) {
        expect(Math.abs(a.x)).toBeLessThan(ax * 1.16);
        expect(Math.abs(a.y)).toBeLessThan(ay * 1.2);
        for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.r * 2);
      }
    }
  });
  it('ends a flight where it was going, and never leaves the world', () => {
    const end = between({ x: 0, y: 0, m: 1 }, { x: 100, y: -50, m: 9 }, 1);
    expect(end.x).toBeCloseTo(100);
    expect(end.m).toBeCloseTo(9);
    expect(kept({ x: 900, y: 0, m: 2 }, 400, 300).x).toBe(200);
    expect(kept({ x: 900, y: 0, m: 0.2 }, 400, 300)).toEqual({ x: 0, y: 0, m: 1 });
  });
});
