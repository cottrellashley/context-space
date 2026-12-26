import { ease, type Pen, type Trace, type View } from '@hkp/engine';
import { roundBox } from '../_shared/boxes.ts';
import { nearer } from '../_shared/coming.ts';
import { disc, solid } from '../_shared/marks.ts';
import type { phone } from './facts.ts';
import { drawScreen } from './screen.ts';

type Shape = typeof phone.values;

/** The metal round the edge. */
const RIM = 0.024;

export function draw(pen: Pen, { now, seconds, presence }: View<Shape>): void {
  // it comes up into the hand, and lights
  nearer(pen, presence, () => front(pen, now, seconds, ease(presence, 0.45, 0.95)), 0, 0.3);
}

/** The front of it, with as much of the screen lit as `lit` says, from 0 to 1. */
function front(pen: Pen, now: Shape, seconds: number, lit: number): void {
  const { half, corner, bend, top, foot, side, button, aerial } = now;
  if (aerial > 0) pen.fill(roundBox(0.3 * half, -0.5, 0.35 * half, 0.07, 0.01), 'mind');
  const body = (inset: number): Trace =>
    roundBox(inset - half, aerial + inset - 0.5, 2 * (half - inset), 1 - aerial - 2 * inset, corner - inset);
  pen.fill(body(0), 'mind');
  solid(pen, body(RIM), 'mind', 0);

  const glass = { x: side - half, y: top - 0.5, width: 2 * (half - side), height: 1 - top - foot };
  const edge = roundBox(glass.x, glass.y, glass.width, glass.height, bend);
  pen.clear(edge);
  pen.within(edge, () => drawScreen(pen, glass, seconds, lit));
  pen.ink(edge, { weight: 0.6, ink: 'mind' });

  // it speaks through this. On the oldest ones it is above the screen, and now it is within it
  const slot = 0.2245 * half;
  pen.fill(roundBox(-slot, aerial - 0.4496, 2 * slot, 0.026, 0.013), 'mind');
  const radius = Math.min(button, 0.4 * (foot - RIM));
  if (radius > 0) {
    // in the middle of what is left between the screen and the rim
    const round = disc(0, 0.5 - (foot + RIM) / 2, radius);
    pen.clear(round);
    // its line grows with it, or it would come and go as a speck
    pen.ink(round, { weight: 0.8 * ease(radius, 0, 0.012), ink: 'mind' });
  }
}
