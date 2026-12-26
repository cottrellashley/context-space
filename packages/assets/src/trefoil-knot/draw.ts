import { clamp, contour, ease, once, type Pen, type Sheet, TAU, type View } from '@hkp/engine';
import { slow } from '../_shared/coming.ts';
import { type Dot, poly, turned } from '../_shared/marks.ts';
import { type Place, Tube } from './tube.ts';

/** From the middle of the knot to the middle of the tube where it is farthest out, and from there to its surface. */
const REACH = 0.5;
const RADIUS = 0.0425;
/** How far we look down on it, in radians. */
const ABOVE = 0.25;

type Point = readonly [x: number, y: number, z: number];

/** The middle line of the knot. It goes round twice while it goes in and out three times. */
const knot = (u: number): Point => [
  (Math.sin(u) + 2 * Math.sin(2 * u)) / 3,
  (Math.cos(u) - 2 * Math.cos(2 * u)) / 3,
  -Math.sin(3 * u) / 3,
];
/** Which way it runs. */
const running = (u: number): Point => [
  (Math.cos(u) + 4 * Math.cos(2 * u)) / 3,
  (4 * Math.sin(2 * u) - Math.sin(u)) / 3,
  -Math.cos(3 * u),
];

/** It is tied as it comes: one end goes over and under until it meets the other, and then there are no ends. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const angle = seconds * 0.25 - 1.6 * (1 - slow(presence));
  const line = (u: number): Place => {
    const [x, y, z] = turned(knot(u), angle, ABOVE);
    const runs = turned(running(u), angle, ABOVE);
    const speed = Math.hypot(...runs);
    return {
      at: [x * REACH, y * REACH, z * REACH],
      runs: [runs[0] / speed, runs[1] / speed, runs[2] / speed],
    };
  };
  // the line round it is laid outside it
  const radius = (RADIUS + (0.4 * contour(px)) / px) * slow(presence * 20);
  const steps = Math.round(clamp(px * 0.6, 90, 300));
  const tube = new Tube(line, { from: 0, to: TAU * presence, radius, steps });
  const covers = (to: Sheet): void => tube.covers(to);
  pen.clear(covers);
  pen.wash(covers, 'mathsFlat', { shift: 0 });

  // tone comes with size, and with more of it there are finer lines between the first ones
  const [first, second] = [ease(px, 140, 260), 0.7 * ease(px, 360, 640)];
  if (first > 0) {
    pen.ink(
      (to) => {
        rings().forEach((u, i) => {
          const tone = i % 2 === 0 ? first : second;
          if (tone === 0 || u > TAU * presence) return;
          for (const part of ring(tube, line(u), u, tone)) poly(to, part, false);
        });
      },
      { weight: 0.4, ink: 'maths' },
    );
  }
  pen.ink(
    (to) => {
      for (const part of tube.outline(presence < 1)) poly(to, part, false);
    },
    { weight: 0.8, ink: 'maths' },
  );
}

/** A short line round the side of it that is away from the light, which comes from above on the left. */
function ring(tube: Tube, { runs }: Place, u: number, tone: number): Dot[][] {
  // how squarely that side faces away
  const away = (0.6 * -runs[1] + 0.8 * runs[0]) / (Math.hypot(runs[0], runs[1]) || 1);
  const reach = 1.15 * Math.abs(away) * tone;
  return away > 0 ? tube.ring(u, 0, reach) : tube.ring(u, Math.PI, Math.PI - reach);
}

/** Places along it that are as far from each other as the lines of a tone should be. */
const rings = once((): number[] => {
  const [apart, fine] = [0.017, 6000];
  const found: number[] = [];
  let gone = 0;
  for (let i = 0; i < fine; i++) {
    const u = (i / fine) * TAU;
    gone += (Math.hypot(...running(u)) * TAU) / fine;
    if (gone >= apart) {
      found.push(u);
      gone -= apart;
    }
  }
  return found;
});
