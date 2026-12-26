/** A quark, and what holds it to the two others that it is never without. */
import { ease, type Pen, TAU, type Trace } from '@hkp/engine';
import { disc } from '../marks.ts';
import { MIDDLE } from './parts.ts';

/** How large it is on the screen, in pixels, from its middle to its edge. */
const POINT = 3.2;

export interface Look {
  readonly seconds: number;
  readonly turn: number;
  readonly presence: number;
}

/**
 * Nobody has found that a quark has a size. So it is a point, and it is no larger on the screen however far the reader
 * goes in. An up quark is a full one and a down quark an open one.
 */
export function drawQuark(pen: Pen, kind: 'up' | 'down', { seconds, turn, presence }: Look): void {
  const much = ease(presence, 0, 0.6);
  pen.ink(curl(seconds, turn, ease(presence, 0.4, 1), pen.px), { weight: 0.55 });
  const point = disc(0, 0, (POINT * much) / pen.px);
  if (kind === 'up') pen.fill(point);
  else {
    pen.clear(point);
    pen.ink(point, { weight: 0.9 * much });
  }
}

/** It leaves the quark at this angle and goes round so many times, and so both its ends are smooth and alike. */
const [FIRST, LOOPS] = [1.1 * Math.PI, 4.4];
const HIGH = 0.11;

/**
 * The curl that physicists draw for what holds quarks together, from this one to the middle, where the three meet.
 * It gives and stretches. `much` is how much of the way there it has come.
 */
function curl(seconds: number, turn: number, much: number, px: number): Trace {
  const bend = 0.1 * Math.sin((TAU * seconds) / 5 + turn);
  const swing = 0.05 * Math.sin((TAU * seconds) / 7 + 2 * turn);
  // smooth to the eye, however large it is
  const steps = Math.ceil(LOOPS * (12 + Math.min(60, px / 16)));
  return (to) => {
    if (much <= 0) return;
    for (let i = 0; i <= steps * much; i++) {
      const u = i / steps;
      const round = u * LOOPS * TAU + FIRST;
      const wide = HIGH * ease(u, 0, 0.2) * (1 - ease(u, 0.8, 1));
      const x = u * MIDDLE + wide * Math.cos(round);
      const y = wide * Math.sin(round) + bend * Math.sin(Math.PI * u) + swing * Math.sin(TAU * u);
      if (i === 0) to.moveTo(x, y);
      else to.lineTo(x, y);
    }
  };
}
