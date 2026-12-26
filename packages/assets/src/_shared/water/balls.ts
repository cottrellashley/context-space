/**
 * A molecule of water as three hard balls. The drop draws hundreds of them, and a molecule draws itself so while it is
 * small. They have to be alike to the last line, because the one takes over from the other under the reader's fingers.
 */
import { ease, type Pen } from '@hkp/engine';
import { disc } from '../marks.ts';
import { tint } from '../tint.ts';
import { HYDROGEN_BALL, HYDROGENS, OXYGEN, OXYGEN_BALL } from './parts.ts';

/** How far the colour is out of register. */
const SHIFT = 0.0084;
/** A line finer than this, against the usual one, is left out. */
const FINEST = 0.2;

export interface Balls {
  /** How wide the oxygen is, against what it is in the end. */
  readonly wide?: number;
  /** How far the hydrogens have come out from behind it, from 0 to 1. */
  readonly out?: number;
  /** How heavy the outlines are: of the oxygen, and of the hydrogens. */
  readonly lines?: readonly [number, number];
}

export function drawBalls(pen: Pen, { wide = 1, out = 1, lines: [heavy, light] = [1, 1] }: Balls): void {
  const { x, y, size } = OXYGEN;
  const radius = size * OXYGEN_BALL * wide;
  for (const small of HYDROGENS) {
    const [dx, dy] = [(small.x - x) * out, (small.y - y) * out];
    const round = small.size * HYDROGEN_BALL * ease(out, 0, 0.5);
    // while only a sliver of it is to be seen its line is a fine one, or it would run together with that of the oxygen
    const seen = Math.hypot(dx, dy) + round - radius;
    const weight = light * ease(seen * pen.px, 0, 6);
    if (weight > FINEST) pen.ink(disc(x + dx, y + dy, round), { weight });
  }
  const ball = disc(x, y, radius);
  pen.clear(ball);
  pen.wash(tint(x, y, radius, SHIFT), 'sea', { shift: 0 });
  if (heavy > FINEST) pen.ink(ball, { weight: heavy });
}
