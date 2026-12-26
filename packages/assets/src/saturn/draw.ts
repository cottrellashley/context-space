import { clamp, ease, mix, type Pen, type Sheet, TAU, type Trace, type View } from '@hkp/engine';
import { bloom } from '../_shared/coming.ts';
import { shade, solid } from '../_shared/marks.ts';

/** From its middle to its equator. */
const EQUATOR = 0.267;
/** It turns so fast that it is flattened: its poles are a tenth nearer to the middle than its equator is. */
const POLE = 0.902 * EQUATOR;
/** How far above its equator we stand, in radians. */
const ABOVE = 0.273;
/** How flat a ring looks from there. */
const FLAT = Math.sin(ABOVE);

/** The two bright rings, from the inner edge of each to the outer. In the radius of the planet, as they are. */
const BRIGHT = [
  [1.526, 1.951],
  [2.025, 2.269],
] as const;
/** The inner edge of the faint ring, which is inside the bright ones. */
const FAINT = 1.236;
/** Some of the grooves in the inner bright ring, and the narrow gap near the edge of the outer one. */
const GROOVES = [1.62, 1.7, 1.79, 1.87];
const NARROW_GAP = 2.214;
/** The bands of its clouds, by latitude in degrees: those that a small one has, and those that come between them. */
const BANDS = [48, 19, -29];
const BETWEEN = [64, 33, 5, -43];

export function draw(pen: Pen, { px, presence }: View): void {
  bloom(pen, presence, () => pen.at({ x: 0, y: 0, size: 1, turn: -0.36 }, () => whole(pen, px)), 1.2);
}

function whole(pen: Pen, px: number): void {
  const lines = ringLines(px);
  const half = (from: number): void => {
    for (const [out, weight] of lines) {
      pen.ink((on) => on.ellipse(0, 0, EQUATOR * out, EQUATOR * out * FLAT, 0, from, from + Math.PI), {
        weight,
      });
    }
  };
  for (const [inner, outer] of BRIGHT) {
    pen.clear(ring(inner, outer));
    pen.wash(ring(inner, outer), 'warm', { shift: 0, strength: 0.55 });
  }
  half(Math.PI);
  // The planet is cut away where the bright rings pass before it. So each ring is laid once, and it has no seam.
  const before: Trace = (to) => {
    for (const [inner, outer] of BRIGHT) ring(inner, outer, Math.PI)(to);
  };
  pen.within(before, () => ball(pen, more(px)), 'outside');
  half(0);
}

/** How much there is of what a small one does not have. It comes in from nothing. */
const more = (px: number): number => ease(px, 60, 110);

/** The lines of the rings: how far out each is, and how heavy. */
function ringLines(px: number): (readonly [out: number, weight: number])[] {
  const [[inner, before], [after, outer]] = BRIGHT;
  // in a small one the gap between the two is a line
  const [gap, open] = [(before + after) / 2, more(px)];
  const grooves = ease(px, 210, 320);
  const lines = [
    [FAINT, 0.4 * open],
    [inner, 0.7],
    ...GROOVES.map((out) => [out, 0.3 * grooves] as const),
    [mix(gap, before, open), 0.6],
    [mix(gap, after, open), 0.6],
    [NARROW_GAP, 0.45 * grooves],
    [outer, 1.05],
  ] as const;
  return lines.filter(([, weight]) => weight > 0);
}

/** A ring, or as much of it as begins on the right and goes round by the front. */
const ring =
  (inner: number, outer: number, round = TAU): Trace =>
  (to) => {
    to.moveTo(EQUATOR * outer, 0);
    to.ellipse(0, 0, EQUATOR * outer, EQUATOR * outer * FLAT, 0, 0, round);
    if (round === TAU) to.moveTo(EQUATOR * inner, 0);
    to.ellipse(0, 0, EQUATOR * inner, EQUATOR * inner * FLAT, 0, round, 0, true);
    to.closePath();
  };

/** The planet itself, with so much of its finer bands. */
function ball(pen: Pen, finer: number): void {
  // what a flattened ball looks like to somebody who stands above its equator
  const tall = Math.hypot(POLE * Math.cos(ABOVE), EQUATOR * FLAT);
  const edge: Trace = (to) => to.ellipse(0, 0, EQUATOR, tall, 0, 0, TAU);
  solid(pen, edge, 'warm', 0.03);
  const bands = (latitudes: readonly number[], weight: number): void =>
    pen.ink(
      (to) => {
        for (const latitude of latitudes) band(to, (latitude * TAU) / 360);
      },
      { weight },
    );
  bands(BANDS, 0.55);
  if (finer > 0) bands(BETWEEN, 0.55 * finer);
  pen.within(edge, () =>
    pen.hatch(shade(-0.24 * EQUATOR, -0.2 * EQUATOR, EQUATOR), {
      angle: 0.9,
      gap: 0.032,
      weight: 0.55,
      strength: 0.8,
    }),
  );
  pen.ink(edge, { weight: 1.1 });
}

/** The part of a circle of latitude that is on the side towards us. */
function band(to: Sheet, latitude: number): void {
  const around = EQUATOR * Math.cos(latitude);
  const y = -POLE * Math.sin(latitude) * Math.cos(ABOVE);
  // where it goes over the edge
  const over = Math.asin(clamp((-EQUATOR / POLE) * Math.tan(latitude) * Math.tan(ABOVE), -1, 1));
  to.moveTo(around * Math.cos(over), y + around * FLAT * Math.sin(over));
  to.ellipse(0, y, around, around * FLAT, 0, over, Math.PI - over);
}
