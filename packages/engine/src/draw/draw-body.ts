import { ease } from '../math/scalar.ts';
import type { Frame } from '../space/placement.ts';
import type { Body } from '../world/world.ts';
import type { CanvasPen } from './canvas-pen.ts';

/** Smaller than this a thing is a point of ink, because a drawing would only be a smudge. In pixels. */
export const POINT = 2.4;

/** Draw one body with a pen, where it is or in another place. */
export function drawBody(pen: CanvasPen, body: Body, frame: Frame = body.frame): void {
  const { form, view, strength } = body;
  if (view.px < POINT) {
    pen.begin(
      frame,
      () => pen.fill((to) => to.arc(0, 0, 0.42 * view.presence, 0, Math.PI * 2)),
      strength * Math.min(1, view.px / POINT),
    );
    return;
  }
  if (!form) return;
  // what comes about is there in ink first, and its colour follows
  pen.colour = ease(view.presence, 0.5, 1);
  pen.begin(frame, () => form.draw(pen, view), strength);
  pen.colour = 1;
}
