import { TAU, type Trace } from '@hkp/engine';

/**
 * The colour of a ball that is laid a little out of register: what a disc has in common with the same disc moved to the
 * right and down. A pen can do that with any shape, by cutting one out of the other, but there are hundreds of balls in
 * a drop of water, and this is a good deal quicker. It is washed with a shift of 0, because it has been moved already.
 */
export const tint =
  (x: number, y: number, radius: number, shift: number): Trace =>
  (to) => {
    const down = 0.85 * shift;
    const apart = Math.hypot(shift, down);
    if (apart >= 2 * radius) return;
    const way = Math.atan2(down, shift);
    // from here to there, to both sides of the way it was moved, the edge of the one lies within the other
    const half = Math.acos(apart / (2 * radius));
    to.moveTo(x + radius * Math.cos(way - half), y + radius * Math.sin(way - half));
    to.arc(x, y, radius, way - half, way + half);
    to.arc(x + shift, y + down, radius, way + TAU / 2 - half, way + TAU / 2 + half);
    to.closePath();
  };
