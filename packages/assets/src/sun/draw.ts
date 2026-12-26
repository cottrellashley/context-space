import { clamp, ease, mix, once, type Pen, type Sheet, seeded, TAU, type View } from '@hkp/engine';
import { past } from '../_shared/coming.ts';
import { disc, solid } from '../_shared/marks.ts';

const RADIUS = 0.235;
const RAYS = 48;
/** Every fourth ray is long, and every other one of the rest is shorter still. As shares of the longest. */
const LONG = [1, 0.42, 0.7, 0.42] as const;
const DOTS = 520;

/** It lights, and then it shines. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const radius = RADIUS * past(ease(presence, 0, 0.6));
  if (radius < 1e-3) return;
  rays(pen, radius, seconds, ease(presence, 0.35, 1));

  const face = disc(0, 0, radius);
  solid(pen, face, 'warm');
  pen.at({ x: 0, y: 0, size: radius }, () => {
    const many = Math.round(DOTS * clamp(px / 380) * ease(presence, 0.5, 1));
    pen.dots(darker().slice(0, 2 * many), Math.max(0.0088, 0.5 / pen.px));
  });
  pen.ink(face, { weight: 1.1 });
}

/** The rays go slowly round, and each grows longer and shorter in its own time. */
function rays(pen: Pen, radius: number, seconds: number, shining: number): void {
  if (shining === 0) return;
  const foot = radius * 1.2;
  const ray = (to: Sheet, i: number): void => {
    const wavering = 1 + 0.13 * Math.sin(seconds * 1.7 + i * 2.4);
    const tip = foot + (0.07 + 0.17 * LONG[i % 4]!) * wavering * shining;
    const angle = (i / RAYS) * TAU + seconds * 0.03;
    to.moveTo(Math.cos(angle) * foot, Math.sin(angle) * foot);
    to.lineTo(Math.cos(angle) * tip, Math.sin(angle) * tip);
  };
  const some = (long: boolean) => (to: Sheet) => {
    for (let i = 0; i < RAYS; i++) if ((i % 4 === 0) === long) ray(to, i);
  };
  pen.ink(some(true), { weight: 0.95 });
  pen.ink(some(false), { weight: 0.6 });
}

/**
 * The Sun gives light, so no side of it is in the shade. It is darker towards its edge all the way round, because there
 * the eye does not see down to where it is hottest. These are the dots of that, on a disc of radius 1. Each was the best
 * of a few tries, the one with most room round it for how far out it is, so the first of them lie as evenly as all of
 * them do and a small Sun can do with fewer.
 */
const darker = once((): number[] => {
  const random = seeded(5);
  const dark = (out: number): number => ease(out, 0.35, 1) ** 2;
  const dots: number[] = [];
  while (dots.length < 2 * DOTS) {
    let best = { x: 0, y: 0, room: -1 };
    for (let tries = 0; tries < 14; ) {
      const out = Math.sqrt(random()) * 0.985;
      const angle = random() * TAU;
      if (random() > dark(out)) continue;
      tries++;
      const [x, y] = [out * Math.cos(angle), out * Math.sin(angle)];
      let nearest = 2;
      for (let i = 0; i < dots.length; i += 2)
        nearest = Math.min(nearest, Math.hypot(dots[i]! - x, dots[i + 1]! - y));
      const room = nearest * Math.sqrt(mix(0.02, 1, dark(out)));
      if (room > best.room) best = { x, y, room };
    }
    dots.push(best.x, best.y);
  }
  return dots;
});
