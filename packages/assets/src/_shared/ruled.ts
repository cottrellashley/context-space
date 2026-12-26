import { ease, type Hatching, mix, type Pen, type Trace } from '@hkp/engine';

/** Taller than this, in pixels, the lines of a tone begin to stand too far apart. */
const TALL = 280;
const ALL: Trace = (to) => to.rect(-1.5, -1.5, 3, 3);

/** The side that is away from the light, which comes from the upper left: all that is further than this from 0. */
const away =
  (far: number): Trace =>
  (to) => {
    to.moveTo(far * Math.SQRT2 + 3, -3);
    to.lineTo(9, -3);
    to.lineTo(9, 9);
    to.lineTo(far * Math.SQRT2 - 9, 9);
    to.closePath();
  };

/**
 * Tone that is ruled again as one comes closer. By the time the drawing is twice as tall new lines have come in
 * between the old ones, and so on, so that the tone is as close on a whole screen as it is on a small one. They come
 * from the side that is in the shade, so that it is darker there on the way.
 */
export function ruled(pen: Pen, within: Trace, lines: Hatching): void {
  pen.hatch(within, lines);
  let { gap } = lines;
  for (let tall = TALL; pen.px > tall; tall *= 2) {
    const between = {
      x: (-Math.sin(lines.angle) * gap) / 2,
      y: (Math.cos(lines.angle) * gap) / 2,
      size: 1,
    };
    const shaded = away(mix(0.7, -0.7, ease(pen.px, tall, 2 * tall)));
    pen.within(shaded, () =>
      pen.within(within, () => pen.at(between, () => pen.hatch(ALL, { ...lines, gap }))),
    );
    gap /= 2;
  }
}
