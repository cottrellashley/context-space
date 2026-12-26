/** The tracks of charged particles in a magnetic field. Two drawings are made of them. */
import { clamp, contour, ease, once, type Pen, part, TAU, type View } from '@hkp/engine';
import { between, type Dot, poly } from './marks.ts';

interface Track {
  readonly weight: number;
  readonly from: Dot;
  /** Which way it sets out, in radians, clockwise from the right. */
  readonly heading: number;
  /** How sharply it turns. Particles of one charge turn to the right, and those of the other to the left. */
  readonly bend: number;
  /** By how much that grows with each step. A light particle soon loses speed, and so it curls in. */
  readonly tightens: number;
  readonly steps: number;
  /** When it is drawn, while the whole goes from 0 to 1. */
  readonly when: readonly [from: number, to: number];
}

/**
 * What happens when two particles meet at 0, 0. The first line is the one that arrives. The other has no charge, and what
 * has no charge leaves no track. The next five set out from the meeting. Of those that turn right there is one fewer than
 * of those that turn left, because the one that arrived turned left and charge is neither made nor lost. The last two are
 * what became of a particle without a charge, which went on for a while before it broke in two.
 */
const TRACKS: readonly Track[] = [
  {
    weight: 1.15,
    from: [-0.334, 0.0364],
    heading: -0.1,
    bend: -0.05,
    tightens: 1,
    steps: 28,
    when: [0, 0.3],
  },
  { weight: 1, from: [0, 0], heading: -0.58, bend: 0.14, tightens: 1, steps: 76, when: [0.3, 0.8] },
  { weight: 1, from: [0, 0], heading: 0.36, bend: -0.22, tightens: 1, steps: 74, when: [0.3, 0.8] },
  { weight: 0.85, from: [0, 0], heading: -0.98, bend: 5.6, tightens: 1.0112, steps: 176, when: [0.3, 1] },
  { weight: 0.85, from: [0, 0], heading: 0.86, bend: -6.6, tightens: 1.0126, steps: 150, when: [0.3, 1] },
  { weight: 0.8, from: [0, 0], heading: -1.75, bend: -1.4, tightens: 1.004, steps: 46, when: [0.3, 0.7] },
  {
    weight: 0.75,
    from: [0.475, -0.11],
    heading: -0.31,
    bend: -1.2,
    tightens: 1.012,
    steps: 42,
    when: [0.6, 1],
  },
  {
    weight: 0.75,
    from: [0.475, -0.11],
    heading: -0.13,
    bend: 1.5,
    tightens: 1.012,
    steps: 40,
    when: [0.6, 1],
  },
];
/** How far it goes in a step. */
const STEP = 0.012;

const paths = once(() =>
  TRACKS.map((track): Dot[] => {
    let [x, y] = track.from;
    let { heading, bend } = track;
    const path: Dot[] = [[x, y]];
    for (let i = 0; i < track.steps; i++) {
      heading += bend * STEP;
      bend *= track.tightens;
      x += Math.cos(heading) * STEP;
      y += Math.sin(heading) * STEP;
      path.push([x, y]);
    }
    return path;
  }),
);

/** It happens again after so many seconds. */
const EVERY = 6.2;

/**
 * Two particles meet, and more come of it. It happens again and again, and every other time each charge is the other one,
 * so that everything bends the other way. The last is still going when the next begins, and the place is never empty.
 *
 * `fine` makes the lines finer. `bubbles` is how far the tracks are broken up into the bubbles they are made of.
 */
export function meeting(
  pen: Pen,
  { px, seconds, presence }: Pick<View, 'px' | 'seconds' | 'presence'>,
  { fine = 1, bubbles = 0 }: { readonly fine?: number; readonly bubbles?: number } = {},
): void {
  const times = Math.floor(seconds / EVERY);
  const since = seconds - times * EVERY;
  const event = (n: number, much: number, gone: number): void => {
    const thin = 1 - ease(gone, 0.4, 1);
    const apart = Math.max(bubbles, ease(gone, 0, 0.55));
    const draw = (): void => one(pen, much, { weight: fine * thin, thin, apart, line: contour(px) / pen.px });
    if (n % 2 === 0) draw();
    else pen.stretch(1, -1, draw);
  };
  if (times > 0 && since < 1) event(times - 1, presence, since);
  event(times, times === 0 ? presence : Math.min(presence, part(since, 0.15, 1.3)), 0);
}

/** How far it is from one bubble to the next, in lines' widths. */
const APART = 2.6;

interface Look {
  readonly weight: number;
  /** As it goes, its tracks shrink to nothing. 1 is not yet, and 0 is gone. */
  readonly thin: number;
  readonly apart: number;
  /** How wide a line is here, in units. */
  readonly line: number;
}

/** One meeting, of which so much has happened. */
function one(pen: Pen, much: number, { weight, thin, apart, line }: Look): void {
  if (thin < 0.05) return;
  const bubble = APART * (1 - apart);
  // the lengths are counted in the width of the line, and they are to stay the same while that shrinks
  const dash = apart > 0 ? { dash: [bubble / thin, (APART - bubble) / thin] } : {};
  TRACKS.forEach((track, i) => {
    const drawn = part(much, ...track.when) * clear(track, line);
    if (drawn === 0) return;
    const path = drawn === 1 ? paths()[i]! : between(paths()[i]!, 0, drawn);
    pen.ink((to) => poly(to, path, false), { weight: track.weight * weight, ...dash });
  });
  const met = part(much, 0.28, 0.32);
  if (met > 0) pen.fill((to) => to.arc(0, 0, 1.5 * line * weight * met, 0, TAU));
}

/** How much of a track can be drawn before it curls so tightly that a line this wide would run into itself. */
function clear({ bend, tightens, steps }: Track, line: number): number {
  const tightest = 1 / (2.6 * line);
  if (Math.abs(bend) * tightens ** steps <= tightest) return 1;
  return clamp(Math.log(tightest / Math.abs(bend)) / Math.log(tightens) / steps);
}
