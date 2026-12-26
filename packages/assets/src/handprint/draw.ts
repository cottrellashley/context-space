import { clamp, ease, mix, type Pen, seeded, TAU, type Trace, type View } from '@hkp/engine';
import { built } from '../_shared/coming.ts';
import { oval } from '../_shared/oval.ts';
import { ring } from '../_shared/ring.ts';
import { HAND, WRIST } from './shape.ts';

const hand = ring(HAND);
/** What is pressed to the wall, and so has an edge. */
const pressed: Trace = (to) => to.rect(-1, -1, 2, 1 + WRIST);

/** Drops of colour of four sizes, all over the wall round the hand, in the order in which they reach it. */
const chance = seeded(31);
const MANY = 1300;
const DROPS = [0.6, 0.8, 1, 1.2].map((size) => ({
  size,
  points: Array.from({ length: MANY }, () => {
    const turn = chance() * TAU;
    const far = 0.57 * chance() ** 0.55;
    return [1.02 * far * Math.cos(turn), 1.08 * far * Math.sin(turn) + 0.02];
  }).flat(),
}));
/** The arm is off the wall, so a few of the finest get in under it. */
const UNDER = Array.from({ length: 130 }, () => [
  0.003 + 0.19 * (chance() - 0.5),
  WRIST + 0.2 * chance() ** 0.6,
]).flat();

/** The colour that has been blown so far. On a large picture the drops are finer, and there are more of them. */
function spray(pen: Pen, px: number, much: number): void {
  const finer = clamp(px / 300, 1, 2);
  const share = (mix(160, 325, ease(px, 48, 72)) * finer ** 2 * clamp(1.4 * much)) / MANY;
  const blown = (points: readonly number[], size: number): void => {
    const radius = (0.73 * size * Math.max(0.42 / px, 1 / 110)) / finer;
    pen.dots(points.slice(0, 2 * Math.round((share * points.length) / 2)), radius, 'ochre');
  };
  const round = (): void => {
    for (const { size, points } of DROPS) blown(points, size);
  };
  pen.within(hand, round, 'outside');
  blown(UNDER, 0.6);
}

/** The hand is only where there is no colour. */
export function draw(pen: Pen, { px, presence }: View): void {
  const wash = (): void => pen.wash(oval(0, 0, 0.52, 0.55), 'ochre', { shift: 0, strength: 0.55 });
  pen.within(hand, wash, 'outside');
  spray(pen, px, presence);
  const edge = (): void => pen.within(pressed, () => pen.ink(hand, { weight: 0.8, ink: 'ochre' }));
  built(pen, ease(presence, 0.2, 0.85), edge, -0.46, 0.46);
}
