/**
 * An atom. When it is small it is a ball with an outline. As it grows the outline comes apart into dots, the dots spread
 * into the cloud that the electrons are, and in the middle of it there is a nucleus. That is drawn hugely too large, or
 * nobody would see it, and so there is a wavy line round it: within the line another scale begins. The line opens as the
 * reader comes to it, faster than anything else grows, and so they go in through it as through a door.
 */
import { ease, easeLog, mix, type Pen, TAU, type Trace } from '@hkp/engine';
import { type Dot, disc, flow } from '../marks.ts';
import { type Cloud, drawCloud } from './electrons.ts';
import { NUCLEUS, NUCLEUS_FROM } from './parts.ts';

/** The nucleus while it is too small for a drawing of its own: a point of this radius, in pixels. */
const POINT = 1.7;
/** How far from it the wavy line runs, in units of its radius, before it opens and after. */
const [SHUT, OPEN] = [2.2, 10];
/** How far the line swings to each side, as a share of how far away it is. */
const SWING = 0.075;

/** What the drawing of an atom is told, out of the view of the asset it is for. */
export interface Look {
  /** How far it has turned from a ball into a cloud, from 0 to 1. */
  readonly cloud: number;
  readonly seconds: number;
  readonly presence: number;
}

export function drawAtom(pen: Pen, electrons: Cloud, { cloud, seconds, presence }: Look): void {
  pen.ink(disc(0, 0, electrons.ball * presence), { weight: 1 - ease(cloud, 0, 0.3) });
  const broken = ease(NUCLEUS.size * pen.px, 9, 22);
  const line = (NUCLEUS.size / 2) * mix(SHUT, OPEN, easeLog(pen.px, 1300, 5000));
  drawCloud(pen, electrons, { seconds, much: cloud, presence, from: broken < 1 ? 0 : line * (1 + SWING) });
  middle(pen, line, broken, ease(cloud, 0.3, 0.8) * presence);
}

/** The nucleus and the line round it. `broken` is how much of that line there is. */
function middle(pen: Pen, line: number, broken: number, much: number): void {
  if (much <= 0) return;
  const radius = Math.max(NUCLEUS.size / 2, (POINT * much) / pen.px);
  if (broken < 1) pen.clear(disc(0, 0, mix(1.7 * radius, line, broken)));
  pen.ink(wavy(line), { weight: 0.6 * broken });
  if (pen.px < NUCLEUS_FROM) pen.fill(disc(0, 0, radius), 'ochre');
}

/** The line with which a draughtsman breaks a drawing off, round a middle. */
const wavy =
  (radius: number): Trace =>
  (to) =>
    flow(
      to,
      Array.from({ length: 90 }, (_, i): Dot => {
        const angle = (i / 90) * TAU;
        const r = radius * (1 + SWING * (0.6 * Math.sin(9 * angle) + 0.4 * Math.sin(14 * angle + 1)));
        return [r * Math.cos(angle), r * Math.sin(angle)];
      }),
      true,
    );
