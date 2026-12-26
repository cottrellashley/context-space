import { clamp, ease, type Pen, type View } from '@hkp/engine';
import { type Dot, disc } from '../_shared/marks.ts';
import { BEATS, placeAt, velocityAt } from './curve.ts';
import { besides, box, type Label, labelsOf, mesh, write } from './draw-net.ts';
import type { tangentVector } from './facts.ts';
import type { Handled } from './hand.ts';
import { FAR, MANY, strayAt } from './sheaf.ts';

export function draw(pen: Pen, { now, hand, presence }: View<typeof tangentVector.values, Handled>): void {
  const place = placeAt(hand.at);
  const [u, v] = velocityAt(hand.at);
  const long = ease(presence, 0.55, 1);
  const tip: Dot = [place[0] + u * long, place[1] + v * long];
  // the other curves have gone before the net comes, so that there is always one thing to look at
  const others = ease(now.others, 0.35, 1);
  const spread = ease(now.net, 0.35, 0.85);
  const told = ease(now.net, 0.7, 1);
  const labels = labelsOf(hand, place, tip, told);

  if (spread > 0) mesh(pen, hand, place, spread);
  if (others > 0) sheaf(pen, hand.at, others);
  path(pen, hand.at, ease(presence, 0, 0.7), labels);
  if (told > 0) box(pen, hand, place, tip, told);
  write(pen, labels);
  arrow(pen, place, tip);
  point(pen, place, ease(presence, 0, 0.3));
}

/** The curve, from the point both ways round, and a bead for where the point is at every beat. */
function path(pen: Pen, at: number, much: number, labels: readonly Label[]): void {
  const half = (BEATS / 2) * much;
  const parts = 120;
  pen.ink((to) => {
    to.moveTo(...placeAt(at - half));
    for (let i = 1 - parts; i <= parts; i++) to.lineTo(...placeAt(at + (half * i) / parts));
  });
  pen.fill((to) => {
    for (let beat = 0; beat < BEATS; beat++) {
      // how far off it is, the shorter way round
      const off = Math.abs(beat - at - BEATS * Math.round((beat - at) / BEATS));
      // it is there as soon as the line has come a little past it, and the one across from the point is no exception
      const size = 0.0085 * clamp((1.1 * half - off) * 3) * besides(labels, placeAt(beat));
      if (size > 0) disc(...placeAt(beat), size)(to);
    }
  });
}

/** The other curves, thinning out away from the point, with beads for where each is a beat earlier and a beat later. */
function sheaf(pen: Pen, at: number, apart: number): void {
  const last = FAR / Math.hypot(...velocityAt(at));
  for (let which = 0; which < MANY; which++) {
    const line: number[] = [];
    for (let i = -40; i <= 40; i++) line.push(...strayAt(which, at, (last * i) / 40, apart));
    pen.swell(line, (i) => 0.8 * (1 - ease(Math.abs(i / 40 - 1), 0.3, 1)), 'maths');
    pen.fill((to) => {
      for (let time = -Math.floor(last); time <= last; time++) {
        const size = 0.007 * apart * (1 - ease(Math.abs(time / last), 0.5, 1));
        if (time !== 0 && size > 0) disc(...strayAt(which, at, time, apart), size)(to);
      }
    }, 'maths');
  }
}

/** The arrow. It reaches as far as the point would get in one beat. */
function arrow(pen: Pen, [x, y]: Dot, [p, q]: Dot): void {
  const long = Math.hypot(p - x, q - y);
  if (long < 1e-3) return;
  const [a, b] = [(p - x) / long, (q - y) / long];
  // the head keeps its shape, and gives way only where the arrow is too short for it
  const head = Math.min(0.062, 0.55 * long);
  const wide = 0.36 * head;
  pen.ink(
    (to) => {
      to.moveTo(x, y);
      to.lineTo(p - a * head * 0.8, q - b * head * 0.8);
    },
    { ink: 'maths', weight: 2.2, ends: 'flat' },
  );
  pen.fill((to) => {
    to.moveTo(p, q);
    to.lineTo(p - a * head - b * wide, q - b * head + a * wide);
    to.lineTo(p - a * head * 0.78, q - b * head * 0.78);
    to.lineTo(p - a * head + b * wide, q - b * head - a * wide);
    to.closePath();
  }, 'maths');
}

/** The point is the reader's to move, and so it is yellow. */
function point(pen: Pen, [x, y]: Dot, much: number): void {
  const round = disc(x, y, 0.024 * much);
  pen.clear(round);
  pen.wash(round, pen.inks.hi, { shift: 0.004 });
  pen.ink(round, { weight: 1.1 });
}
