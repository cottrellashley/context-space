import { ease } from '../math/scalar.ts';
import type { Point } from '../stage/layer.ts';
import type { Body, Extent } from '../world/world.ts';

/** How far beside a thing two fingers may be put down, or a pointer be, and still mean it. In pixels. */
export const MISS = { fingers: 56, pointer: 24 };
/** A reader is in a thing that is this large against the shorter side of the screen, and means something in it. */
const LARGE = 0.7;

/**
 * The point to go in about, `by` so many times, so that a thing opens under the fingers and not beside them.
 *
 * Nobody puts two fingers down quite evenly about a thing. Go in four times as far, and a miss of 20 pixels has become
 * one of 80; go in again, and the thing is off the screen. So what the fingers are close to is taken to be what they
 * mean, and as it grows it comes the rest of the way to them: the miss gets smaller as fast as the thing gets larger.
 */
export function aim(
  bodies: readonly Body[],
  at: Point,
  by: number,
  screen: Extent,
  miss = MISS.pointer,
): Point {
  if (by <= 1) return at;
  const [sure, never] = [miss * 0.8, miss * 1.2];
  const large = LARGE * Math.min(screen.width, screen.height);
  const beside = ({ frame }: Body): number => Math.hypot(frame.x - at.x, frame.y - at.y);
  const near = bodies.filter(
    (body) =>
      body.view.presence > 0.5 &&
      body.strength > 0.5 &&
      beside(body) < never &&
      // what has nothing in it can only be meant itself
      (body.frame.px < large || body.node.parts.length === 0),
  );
  // of a thing and its part the part is meant
  const wholes = new Set(near.map(({ node }) => node.whole));
  const [meant] = near.filter(({ node }) => !wholes.has(node)).sort((a, b) => beside(a) - beside(b));
  if (!meant) return at;
  // About the thing itself it would stay where it is. So it is a point beyond it, by as much as brings it closer.
  const much = (1 - ease(beside(meant), sure, never)) * (1 + 1 / by);
  return { x: at.x + much * (meant.frame.x - at.x), y: at.y + much * (meant.frame.y - at.y) };
}
