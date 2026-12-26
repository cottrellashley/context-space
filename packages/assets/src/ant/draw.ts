import { ease, mix, type Pen, type Sheet, type Trace, type View } from '@hkp/engine';
import { nearer, nth } from '../_shared/coming.ts';
import { disc, poly } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';
import { EDGE, type Hair, LIT } from './hairs.ts';
import { claws, feeler, leg } from './limbs.ts';
import { BODY, feelers, HIND, legs, MIDDLE, RINGS, SEAMS, SIDES } from './shape.ts';

/** It is on its way to the upper right. */
const LEAN = 0.5;

const body: Trace = (to) => {
  for (const [y, rx, ry] of BODY) oval(0, y, rx, ry)(to);
};

/** A line across it, where two plates meet. */
function across(to: Sheet, y: number, wide: number, deep: number, from: number): void {
  to.moveTo(wide * Math.cos(from), y + deep * Math.sin(from));
  to.ellipse(0, y, wide, deep, 0, from, Math.PI - from);
}
/** On the hind part. They reach from side to side once it is large. */
const rings =
  (open: number): Trace =>
  (to) => {
    for (const y of RINGS) across(to, y, mix(0.082, HIND[1], open), 0.03, mix(0.3, 0.02, open));
  };
const seams: Trace = (to) => {
  for (const y of SEAMS) across(to, y, MIDDLE[1], 0.012, 0.02);
};

const jaws =
  (much: number): Trace =>
  (to) => {
    for (const side of SIDES) {
      to.moveTo(side * 0.036, -0.275);
      to.quadraticCurveTo(side * 0.05, -0.275 - 0.045 * much, side * 0.006, -0.275 - 0.055 * much);
      to.quadraticCurveTo(side * 0.02, -0.275 - 0.03 * much, side * 0.012, -0.275);
      to.closePath();
    }
  };

/** Its eyes, and the many small ones that each is made of. */
const [EYE_X, EYE_Y] = [0.047, -0.222];
const eyes =
  (much: number): Trace =>
  (to) => {
    for (const side of SIDES) oval(side * EYE_X, EYE_Y, 0.012 * much, 0.022 * much, side * 0.25)(to);
  };
const facets =
  (open: number): Trace =>
  (to) => {
    for (const side of SIDES) {
      for (let i = 0; i < 40; i++) {
        const [a, far] = [2.39996 * i, 0.84 * Math.sqrt((i + 0.5) / 40)];
        const [x, y] = [0.012 * far * Math.cos(a), 0.022 * far * Math.sin(a)];
        const [cos, sin] = [Math.cos(0.25), side * Math.sin(0.25)];
        disc(side * EYE_X + x * cos - y * sin, EYE_Y + x * sin + y * cos, 0.0011 * open)(to);
      }
    }
  };

const hairs =
  (all: readonly Hair[], much: number): Trace =>
  (to) => {
    all.forEach(([[x, y], [ex, ey]], i) => {
      const long = nth(much, (i * 101) % all.length, all.length, 40);
      if (long === 0) return;
      to.moveTo(x, y);
      to.lineTo(mix(x, ex, long), mix(y, ey, long));
    });
  };

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const [walking, feeling] = [legs(seconds), feelers(seconds)];
  const near = ease(px, 90, 200);
  const open = ease(px, 240, 480);
  const hairy = ease(px, 300, 640);
  const paper = pen.inks.paper;
  const all = (): void => {
    pen.ink(
      (to) => {
        for (const line of [...walking, ...feeling]) poly(to, line, false);
      },
      { weight: 0.85 },
    );
    // what is so fine comes in faint, so that it does not start as specks
    const hair = 0.45 * ease(hairy, 0, 0.5);
    if (hairy > 0) pen.ink(hairs(EDGE, hairy), { weight: hair });
    if (open > 0) pen.ink((to) => walking.forEach((one) => void claws(to, one, open)), { weight: 0.7 });
    // close to, they are thicker than the line
    pen.fill((to) => {
      for (const one of walking) leg(to, one, open);
      for (const one of feeling) feeler(to, one, open);
      body(to);
    });
    if (hairy > 0) pen.ink(hairs(LIT, hairy), { weight: hair, ink: paper });
    if (near > 0) {
      pen.fill(jaws(near));
      pen.fill(eyes(near));
      if (open > 0) pen.fill(facets(open), paper);
      pen.ink(eyes(near), { weight: 0.6, ink: paper });
    }
    pen.within(body, () => {
      pen.ink(rings(open), { weight: 0.6, ink: paper });
      if (open > 0) pen.ink(seams, { weight: 0.6 * ease(open, 0, 0.6), ink: paper });
    });
  };
  pen.at({ x: 0, y: 0, size: 1, turn: LEAN }, () => nearer(pen, presence, all, 0, 0.35, 0, 0));
}
