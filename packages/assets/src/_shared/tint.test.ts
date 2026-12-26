import { createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import { disc } from './marks.ts';
import { tint } from './tint.ts';

/** Which of 80 by 80 places are in a shape. */
function filled(draw: (to: CanvasRenderingContext2D) => void): boolean[] {
  const to = createCanvas(80, 80).getContext('2d') as unknown as CanvasRenderingContext2D;
  to.beginPath();
  draw(to);
  return Array.from({ length: 6400 }, (_, i) => to.isPointInPath((i % 80) + 0.5, Math.floor(i / 80) + 0.5));
}

describe('tint', () => {
  it('is what a ball has in common with the same ball moved, whichever way that is', () => {
    const ball = filled(disc(40, 40, 21));
    for (const shift of [0, 2, 9, 26, 31, -4, -20]) {
      const moved = filled(disc(40 + shift, 40 + 0.85 * shift, 21));
      const both = ball.map((is, i) => is && moved[i]!);
      const off = filled(tint(40, 40, 21, shift)).filter((is, i) => is !== both[i]).length;
      expect(off, `moved by ${shift}`).toBeLessThan(6);
    }
  });

  it('is nothing once the two are apart', () => {
    expect(filled(tint(40, 40, 10, 30)).some(Boolean)).toBe(false);
  });
});
