import { clamp, type Pen, type Sheet, TAU, type Trace, type View } from '@hkp/engine';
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
/** The edges of the rings, and how heavy each is. The first is that of the faint ring, inside the bright ones. */
const EDGES = [
  [1.236, 0.4],
  [1.526, 0.7],
  [1.951, 0.6],
  [2.025, 0.6],
  [2.269, 1.05],
] as const;
/** In a small one the gap between the two is a line. */
const FEWER_EDGES = [
  [1.526, 0.6],
  [1.988, 0.6],
  [2.269, 1.05],
] as const;
/** What a large one has besides: grooves in the bright rings, and the narrow gap near the edge of the outer one. */
const GROOVES = [
  [1.62, 0.3],
  [1.7, 0.3],
  [1.79, 0.3],
  [1.87, 0.3],
  [2.214, 0.45],
] as const;
/** The bands of its clouds, by latitude in degrees. Every other one is enough for a small one. */
const BANDS = [64, 48, 33, 19, 5, -29, -43];

export function draw(pen: Pen, { px, presence }: View): void {
  bloom(pen, presence, () => pen.at({ x: 0, y: 0, size: 1, turn: -0.36 }, () => whole(pen, px)), 1.2);
}

function whole(pen: Pen, px: number): void {
  const small = px < 90;
  const edges = [...(small ? FEWER_EDGES : EDGES), ...(px > 260 ? GROOVES : [])];
  const lines = (from: number, to: number): void => {
    for (const [edge, weight] of edges) {
      pen.ink((on) => on.ellipse(0, 0, EQUATOR * edge, EQUATOR * edge * FLAT, 0, from, to), { weight });
    }
  };
  for (const [inner, outer] of BRIGHT) {
    pen.clear(ring(inner, outer));
    pen.wash(ring(inner, outer), 'warm', { shift: 0, strength: 0.55 });
  }
  lines(Math.PI, TAU);
  // The planet is cut away where the bright rings pass before it. So each ring is laid once, and it has no seam.
  const before: Trace = (to) => {
    for (const [inner, outer] of BRIGHT) ring(inner, outer, Math.PI)(to);
  };
  pen.within(before, () => ball(pen, small ? BANDS.filter((_, i) => i % 2 === 1) : BANDS), 'outside');
  lines(0, Math.PI);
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

function ball(pen: Pen, bands: readonly number[]): void {
  // what a flattened ball looks like to somebody who stands above its equator
  const tall = Math.hypot(POLE * Math.cos(ABOVE), EQUATOR * FLAT);
  const edge: Trace = (to) => to.ellipse(0, 0, EQUATOR, tall, 0, 0, TAU);
  solid(pen, edge, 'warm', 0.03);
  pen.ink(
    (to) => {
      for (const latitude of bands) band(to, (latitude * TAU) / 360);
    },
    { weight: 0.55 },
  );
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
