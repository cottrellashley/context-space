import { type Canvas, createCanvas } from '@napi-rs/canvas';
import { describe, expect, it } from 'vitest';
import { CanvasPen, contour, PAPER, type Pen, type Trace } from '../src/index.ts';
import { difference } from '../src/testing/index.ts';

const PX = 100;
const paper = (draw: (pen: Pen) => void): Canvas => {
  const canvas = createCanvas(2 * PX, PX);
  const context = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  context.fillStyle = PAPER.paper;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const pen = new CanvasPen(context, PAPER);
  pen.begin({ x: PX, y: PX / 2, px: PX, turn: 0 }, () => draw(pen));
  return canvas;
};
/** How much ink there is in one column, as a width in pixels. */
const inkAt = (canvas: Canvas, x: number): number => {
  const { data } = canvas.getContext('2d').getImageData(x, 0, 1, canvas.height);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) sum += (253 - data[i]!) / (253 - 14);
  return sum;
};
const level = Array.from({ length: 41 }, (_, i) => [-0.9 + 0.045 * i, 0]).flat();

describe('a line of no weight', () => {
  it('is not there, whatever was drawn before it', () => {
    const across: Trace = (to) => {
      to.moveTo(-0.9, 0);
      to.lineTo(0.9, 0);
    };
    const canvas = paper((pen) => {
      pen.ink(across, { weight: 0 });
      pen.hatch(across, { angle: 0, gap: 0.1, weight: 0 });
    });
    expect(inkAt(canvas, PX)).toBe(0);
  });
});

describe('a line that swells', () => {
  it('is as heavy at every point as it was asked to be, and is not there where it was asked not to be', () => {
    const canvas = paper((pen) => pen.swell(level, (i) => (4 * i) / 40));
    for (const [x, weight] of [
      [55, 1],
      [100, 2],
      [145, 3],
    ] as const) {
      // the canvas tells a quarter of a pixel at the edge of a shape, and no less
      expect(Math.abs(inkAt(canvas, x) - weight * contour(PX))).toBeLessThan(0.3);
    }
    expect(inkAt(canvas, 10)).toBeLessThan(0.1);
  });

  it('is an ordinary line when it is even all along', () => {
    const swelled = paper((pen) => pen.swell(level, () => 1.5, 'maths'));
    const inked = paper((pen) =>
      pen.ink(
        (to) => {
          to.moveTo(-0.9, 0);
          to.lineTo(0.9, 0);
        },
        { weight: 1.5, ink: 'maths' },
      ),
    );
    expect(difference(swelled, inked)).toBeLessThan(1e-4);
  });

  it('stays whole where it crosses itself or turns back', () => {
    const there = [-0.5, -0.2, 0.5, 0.2, -0.5, 0.2, 0.5, -0.2];
    const canvas = paper((pen) => pen.swell(there, (i) => 2 + i));
    expect(inkAt(canvas, PX)).toBeGreaterThan(2 * contour(PX));
    const { data } = canvas.getContext('2d').getImageData(PX, PX / 2, 1, 1);
    expect(data[0]).toBeLessThan(40);
  });
});
