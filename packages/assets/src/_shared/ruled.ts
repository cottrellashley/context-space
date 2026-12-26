import { ease, type Hatching, type Pen, type Trace } from '@hkp/engine';

/** Taller than this, in pixels, the lines of a tone begin to stand too far apart. */
const TALL = 300;
const ALL: Trace = (to) => to.rect(-1.5, -1.5, 3, 3);

/**
 * Tone that is ruled again as one comes closer. By the time the drawing is twice as tall new lines have come in
 * between the old ones, and so on, so that the tone is as close on a whole screen as it is on a small one.
 */
export function ruled(pen: Pen, within: Trace, lines: Hatching): void {
  pen.hatch(within, lines);
  const { angle, weight = 0.5 } = lines;
  let { gap } = lines;
  for (let tall = TALL; pen.px > tall; tall *= 2) {
    const between = { x: (-Math.sin(angle) * gap) / 2, y: (Math.cos(angle) * gap) / 2, size: 1 };
    const coming = { ...lines, gap, weight: weight * ease(pen.px, tall, 2 * tall) };
    pen.within(within, () => pen.at(between, () => pen.hatch(ALL, coming)));
    gap /= 2;
  }
}
