import type { Gesture } from '../asset/types.ts';
import { fromScreen } from '../space/placement.ts';
import type { Point } from '../stage/layer.ts';
import type { Stage } from '../stage/stage.ts';
import type { Body } from '../world/world.ts';

/** Smaller than this on the screen a thing cannot be taken hold of, only touched. In pixels. */
const LEAST = 40;

/** What a hand does to the thing it is on, told to that thing in its own units. */
export interface Grip {
  /**
   * How a thing can be taken hold of at a point of the screen, if it can. A `handle` is a place that is there to be held,
   * and `whole` means that one place on the thing is as good as another.
   */
  hold(body: Body | undefined, at: Point): 'handle' | 'whole' | undefined;
  grab(body: Body, at: Point): void;
  drag(body: Body, from: Point, to: Point): void;
  /** Let go of it, still going so many pixels a second across and down. */
  release(body: Body, at: Point, speed?: Point): void;
  /** Says whether the thing did anything with it. */
  tap(body: Body, at: Point): boolean;
  key(body: Body, key: (Gesture & { kind: 'key' })['key']): boolean;
}

export function grip(stage: Stage): Grip {
  const { world } = stage;
  /** The body as it is now, and not as it was when it was taken hold of. */
  const current = (body: Body): Body => stage.bodies.find((b) => b.node === body.node) ?? body;
  const tell = (held: Body, make: (body: Body) => Gesture): boolean => {
    const body = current(held);
    const hand = body.form?.hand;
    if (!hand) return false;
    const state = world.handOf(body.node);
    const next = hand.on(state, make(body), body.view);
    if (next === state) return false;
    world.setHand(body.node, next);
    stage.wake();
    return true;
  };
  return {
    hold(body, at) {
      const hand = body?.form?.hand;
      if (!body || !hand || body.frame.px < LEAST) return undefined;
      if (!hand.over) return 'whole';
      const [x, y] = fromScreen(body.frame, at.x, at.y);
      return hand.over(world.handOf(body.node), x, y, body.view) ? 'handle' : undefined;
    },
    grab: (held, at) => {
      tell(held, ({ frame }) => {
        const [x, y] = fromScreen(frame, at.x, at.y);
        return { kind: 'grab', x, y };
      });
    },
    drag: (held, from, to) => {
      tell(held, ({ frame }) => {
        const [x, y] = fromScreen(frame, to.x, to.y);
        const [a, b] = fromScreen(frame, from.x, from.y);
        return { kind: 'drag', x, y, dx: x - a, dy: y - b };
      });
    },
    release: (held, at, speed = { x: 0, y: 0 }) => {
      tell(held, ({ frame }) => {
        const [x, y] = fromScreen(frame, at.x, at.y);
        const [vx, vy] = fromScreen({ ...frame, x: 0, y: 0 }, speed.x, speed.y);
        return { kind: 'release', x, y, vx, vy };
      });
    },
    tap: (held, at) =>
      tell(held, ({ frame }) => {
        const [x, y] = fromScreen(frame, at.x, at.y);
        return { kind: 'tap', x, y };
      }),
    key: (held, key) => tell(held, () => ({ kind: 'key', key })),
  };
}
