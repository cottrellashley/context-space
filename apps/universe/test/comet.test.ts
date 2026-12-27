import { long } from '@hkp/solid';
import { describe, expect, it } from 'vitest';
import { cometAt, cometLong, cometSay, cometSpans, cometStand, GONE, MADE, rounds } from '../src/comet.ts';
import { AU } from '../src/places.ts';

const away = (ago: number): number => long(cometAt(ago, rounds(ago))) / AU;

describe('Halley’s Comet', () => {
  it('is close to the Sun when people saw it there', () => {
    for (const year of [1066.22, 1682.71, 1759.2, 1910.3, 1986.11, 2061.57])
      expect(away(2026 - year), `${year}`).toBeCloseTo(0.593, 2);
  });
  it('is past Neptune today, and never much further out', () => {
    expect(away(0)).toBeGreaterThan(34.5);
    for (let t = 2200; t > -100; t -= 3) expect(away(t)).toBeLessThan(35.2);
  });
  it('was far out for most of its life', () => {
    expect(away(1e9)).toBeGreaterThan(1e4);
    expect(away(4.56e9)).toBeLessThan(20);
  });
  it('is never seen from inside itself, and always has something to say', () => {
    for (const t of [MADE - 1, 4.5e9, 1e6, 2000, 40, 0, -1e4, GONE + 1]) {
      expect(cometStand(t)).toBeGreaterThan(cometLong(t) * 2);
      expect(cometSay(t)).not.toBe('');
      expect(cometSpans.some((s) => t <= s.from && t >= s.to)).toBe(true);
    }
  });
});
