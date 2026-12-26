import { ease, type Globe, mixInk, type Pen, TAU } from '@hkp/engine';

/** How far out the lines of the air lie, as shares of the Earth's radius, and how heavy each of them is. */
const LINES = [
  { far: 0.013, weight: 0.5 },
  { far: 0.028, weight: 0.4 },
  { far: 0.046, weight: 0.32 },
  { far: 0.067, weight: 0.32 },
  { far: 0.09, weight: 0.3 },
] as const;

/**
 * The air, as fine lines round the globe. In truth nearly all of it lies in a hundredth part of the Earth's radius.
 *
 * Before there was oxygen in it, it was a haze, and it is drawn in ochre and broken. The clear air spreads round from where the
 * light comes, and drives the haze before it. `much` is how much air there is, and `clear` how far it has cleared.
 */
export function drawAir(pen: Pen, globe: Globe, much: number, clear: number, seconds: number): void {
  // on a map there is no edge for it to stand on
  const round = ease(globe.round, 0.86, 1);
  const from = -0.75 * Math.PI;
  const blue = mixInk(pen.inks.line.accent, pen.inks.tone.sea, 0.3);
  for (const [i, { far, weight }] of LINES.entries()) {
    // the outer lines come last and go first, by drawing out of the inner one
    const here = Math.min(1, much * 2 - i) * round;
    if (here <= 0) continue;
    const radius = globe.size * (1 + far * (0.4 + 0.6 * here));
    if (clear > 0) {
      const half = Math.PI * Math.min(1, clear) * here;
      pen.ink(
        (to) => {
          to.moveTo(radius * Math.cos(from - half), radius * Math.sin(from - half));
          to.arc(0, 0, radius, from - half, from + half);
        },
        { weight, ink: blue },
      );
    }
    if (clear < 1) {
      const start = from + Math.PI * clear;
      const whole = TAU * (1 - clear);
      const pieces = 9 + 4 * i;
      pen.ink(
        (to) => {
          for (let k = 0; k < pieces; k++) {
            // each piece drifts at a pace of its own, so the haze is never still
            const middle = ((k + 0.5) / pieces) * whole + 0.12 * Math.sin(seconds * 0.12 + k * 2.4 + i);
            const half = (whole / pieces) * (0.36 + 0.12 * Math.sin(k * 5.1 + i * 2)) * here;
            const a = start + Math.max(0, middle - half);
            const b = start + Math.min(whole, middle + half);
            if (b <= a) continue;
            to.moveTo(radius * Math.cos(a), radius * Math.sin(a));
            to.arc(0, 0, radius, a, b);
          }
        },
        { weight, ink: 'ochre' },
      );
    }
  }
}
