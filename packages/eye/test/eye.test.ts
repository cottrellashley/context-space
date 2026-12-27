import { describe, expect, it } from 'vitest';
import { drawEye, type Eye, living } from '../src/index.ts';

/** A canvas that draws nothing and counts its strokes. */
function blank(): { ctx: CanvasRenderingContext2D; strokes: () => number } {
  let n = 0;
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (it, k: string) => {
      if (k === 'canvas') return { width: 1000 };
      if (k === 'stroke') return () => n++;
      if (k === 'getTransform') return () => ({ inverse: () => ({ transformPoint: (p: object) => p }) });
      return it[k] ?? (() => undefined);
    },
  });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, strokes: () => n };
}
const pens = { ink: '#000', paper: '#fff', iris: '#50f' };
const draw = (its: Partial<Eye>) => drawEye(blank().ctx, { x: 500, y: 400, r: 100, turn: 0, pens, ...its });

describe('the eye', () => {
  it('has a round pupil from the front and a narrow one from the side, to either side', () => {
    const { pupil } = draw({});
    expect(pupil.rx).toBeCloseTo(pupil.ry, 3);
    const [left, right] = [draw({ turn: 1.3 }).pupil, draw({ turn: -1.3 }).pupil];
    expect(left.rx).toBeLessThan(left.ry * 0.4);
    expect(500 - left.x).toBeCloseTo(right.x - 500, 3);
    expect(left.x).toBeLessThan(500);
  });
  it('has lids that run from corner to corner, and meet when it is shut', () => {
    const gap = (open: number): number => {
      const { upper, lower } = draw({ open });
      return lower[36]![1] - upper[36]![1];
    };
    expect(gap(1)).toBeGreaterThan(70);
    expect(gap(0)).toBeCloseTo(0, 0);
  });
  it('draws only what falls on the page', () => {
    const strokes = (page?: Eye['page']): number => {
      const { ctx, strokes } = blank();
      drawEye(ctx, { x: 500, y: 400, r: 9000, turn: 0, wide: 0.6, pens, ...(page && { page }) });
      return strokes();
    };
    expect(strokes([1000, 800])).toBeLessThan(20);
    expect(strokes()).toBeGreaterThan(300);
  });
  it('blinks, and is open the rest of the time', () => {
    const open = Array.from({ length: 3000 }, (_, i) => living(i / 50).open);
    expect(Math.min(...open)).toBeLessThan(0.15);
    expect(open.filter((o) => o > 0.99).length / open.length).toBeGreaterThan(0.9);
    expect(open.every((o) => o >= 0 && o <= 1)).toBe(true);
  });
});
