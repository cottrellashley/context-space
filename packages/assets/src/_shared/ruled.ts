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

/** No drawing reaches further than this from its middle, along the way that the light goes. */
const FAR = 1;

/**
 * Tone that is ruled again as one comes closer. By the time the drawing is twice as tall new lines have come in
 * between the old ones, and so on, so that the tone is as close on a whole screen as it is on a small one. They come
 * from the side that is in the shade, so that it is darker there on the way.
 */
export function ruled(pen: Pen, within: Trace, lines: Hatching): void {
  let { gap } = lines;
  let tall = TALL;
  for (; pen.px >= 2 * tall; tall *= 2) gap /= 2;
  pen.hatch(within, { ...lines, gap });

  const come = ease(pen.px, tall, 2 * tall);
  if (come === 0) return;
  const between = { x: (-Math.sin(lines.angle) * gap) / 2, y: (Math.cos(lines.angle) * gap) / 2, size: 1 };
  pen.within(away(mix(FAR, -FAR, come)), () =>
    pen.within(within, () => pen.at(between, () => pen.hatch(ALL, { ...lines, gap }))),
  );
}
