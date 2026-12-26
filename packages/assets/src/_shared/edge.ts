import type { Globe, Pen, Trace } from '@hkp/engine';

/**
 * Draw what lies on the globe so that none of it comes over the edge. While the globe is round everything is cut at the edge
 * already, and drawing within a round outline is slow, so that is only done while it unrolls.
 */
export function onGlobe(pen: Pen, globe: Globe, draw: () => void): void {
  if (globe.round >= 1) draw();
  else pen.within(globe.outline, draw);
}

/** What the globe shares with itself moved by a little: the wash of the sea, laid a little out of register. */
export function shifted(pen: Pen, globe: Globe, dx: number, dy: number, colour: string): void {
  if (globe.round < 1) {
    pen.within(globe.outline, () => pen.at({ x: dx, y: dy, size: 1 }, () => pen.fill(globe.outline, colour)));
    return;
  }
  const { size } = globe;
  const way = Math.atan2(dy, dx);
  const half = Math.acos(Math.hypot(dx, dy) / (2 * size));
  pen.fill((to) => {
    to.arc(0, 0, size, way - half, way + half);
    to.arc(dx, dy, size, way + Math.PI - half, way + Math.PI + half);
    to.closePath();
  }, colour);
}

/** What the globe does not share with itself moved by a little: a crescent on the side away from there. */
export function crescent(pen: Pen, globe: Globe, dx: number, dy: number, ink?: string): void {
  if (globe.round < 1) {
    const beyond: Trace = (to) => {
      to.rect(-2, -2, 4, 4);
      globe.outline(to);
    };
    pen.within(globe.outline, () => pen.at({ x: dx, y: dy, size: 1 }, () => pen.fill(beyond, ink)));
    return;
  }
  const { size } = globe;
  const way = Math.atan2(dy, dx);
  const half = Math.acos(Math.hypot(dx, dy) / (2 * size));
  pen.fill((to) => {
    to.arc(0, 0, size, way + half, way + 2 * Math.PI - half);
    to.arc(dx, dy, size, way + Math.PI + half, way + Math.PI - half, true);
    to.closePath();
  }, ink);
}
