import { describe, expect, it } from 'vitest';
import { between, fields, kept, spots, subjects } from '../src/mind.ts';

describe('the mind', () => {
  it('leans only on what is in it', () => {
    for (const s of subjects.values())
      for (const [id] of s.needs) expect(subjects.has(id), `${s.id} ${id}`).toBe(true);
  });
  it('gives every field a place of its own', () => {
    const at = fields.map((f) => `${spots.get(f.id)!.x} ${spots.get(f.id)!.y}`);
    expect(new Set(at).size).toBe(fields.length);
  });
  it('keeps every subject on the map, and no two in one place', () => {
    const all = [...subjects.keys()].map((id) => spots.get(id)!);
    for (const [i, a] of all.entries()) {
      expect(Math.abs(a.x)).toBeLessThan(1.16);
      expect(Math.abs(a.y)).toBeLessThan(1.16);
      for (const b of all.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.025);
    }
  });
  it('ends a flight where it was going, and never leaves the map', () => {
    const end = between({ x: 0, y: 0, m: 1 }, { x: 0.5, y: -0.2, m: 9 }, 1);
    expect(end.x).toBeCloseTo(0.5);
    expect(end.m).toBeCloseTo(9);
    expect(kept({ x: 9, y: 0, m: 2 }).x).toBeCloseTo(0.58);
    expect(kept({ x: 9, y: 0, m: 0.2 })).toEqual({ x: 0, y: 0, m: 1 });
  });
});
