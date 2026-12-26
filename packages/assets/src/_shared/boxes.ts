/** Upright boxes. Most of what people build is made of them. */
import { TAU, type Trace } from '@hkp/engine';

export type Box = readonly [x: number, y: number, width: number, height: number];

export const box =
  (x: number, y: number, width: number, height: number): Trace =>
  (to) =>
    to.rect(x, y, width, height);

/** A box with round corners. */
export const roundBox =
  (x: number, y: number, width: number, height: number, radius: number): Trace =>
  (to) => {
    const [left, right] = [x + radius, x + width - radius];
    const [top, foot] = [y + radius, y + height - radius];
    const quarter = TAU / 4;
    to.moveTo(left, y);
    to.arc(right, top, radius, -quarter, 0);
    to.arc(right, foot, radius, 0, quarter);
    to.arc(left, foot, radius, quarter, 2 * quarter);
    to.arc(left, top, radius, 2 * quarter, 3 * quarter);
    to.closePath();
  };
