import type { AnyFacts } from '../asset/types.ts';
import { ease, easeLog } from '../math/scalar.ts';
import { type Frame, fromScreen, into, outOf } from '../space/placement.ts';
import type { Ago } from '../time/ago.ts';
import { type Tempo, tempo } from '../time/tempo.ts';
import type { Node } from './node.ts';
import type { Extent, Now, World } from './world.ts';

/** Smaller than this against the size at which it fits the screen, a thing is not what the reader has come to. */
const LEAST = 0.45;

const SQUARE = [-0.5, 0.5, -0.5, 0.5] as const;

/** How tall a thing is, in pixels, when all of it just fits on the screen with its middle in the middle. */
export function fitOf(facts: AnyFacts, screen: Extent): number {
  const [left, right, top, bottom] = facts.bounds ?? SQUARE;
  return Math.min(screen.width / (2 * Math.max(-left, right)), screen.height / (2 * Math.max(-top, bottom)));
}

/** How far to one side a thing is: 0 when the middle of the screen is on its middle, and 0.5 when it is on its edge. */
export function asideOf(facts: AnyFacts, frame: Frame, screen: Extent): number {
  const [left, right, top, bottom] = facts.bounds ?? SQUARE;
  const [x, y] = fromScreen(frame, screen.width / 2, screen.height / 2);
  return Math.hypot(x / (2 * Math.max(-left, right)), y / (2 * Math.max(-top, bottom)));
}

/** How much of the reader's view a thing takes up, from 0 to 1: how large it is, and whether it is in the middle. */
export function nearness(
  frame: Frame,
  screen: Extent,
  facts: AnyFacts = { bounds: SQUARE } as AnyFacts,
): number {
  const large = easeLog(frame.px / fitOf(facts, screen), LEAST, 1.5);
  return large <= 0 ? 0 : large * (1 - ease(asideOf(facts, frame, screen), 0.5, 0.9));
}

const tempos = new WeakMap<AnyFacts, Tempo>();

/** The tempo of an asset's own life, made from its stops. */
export function tempoOf(facts: AnyFacts): Tempo | undefined {
  if (!facts.stops) return undefined;
  let made = tempos.get(facts);
  if (!made) {
    made = tempo(facts.stops);
    tempos.set(facts, made);
  }
  return made;
}

/** Further out than this, against the side of the screen, there is nothing that a reader could still be close to. */
const OUTERMOST = 1e60;
/** The largest a whole can be for a part of it to be put in its place with any care, against the side of the screen. */
const CLEAR = 1e12;

/**
 * The tempos of the things the reader is close to, from the largest to the smallest, and how close they are to each.
 *
 * It follows from where the camera is and from what is there, and not from the way the reader came or from what the
 * camera holds. So a hand that goes back over a stretch of time comes to where it was. A thing has its say also at a
 * moment when it is not there yet: its stops are all within its life, and beyond them it says nothing.
 */
export function leanings(
  world: World,
  held: Node,
  frame: Frame,
  screen: Extent,
  ago: Ago,
  outer: Tempo,
  seconds = 0,
): (readonly [Tempo, number])[] {
  const now: Now = { ago, span: [ago, ago], pace: outer, seconds };
  const side = Math.min(screen.width, screen.height);
  // outwards through everything the reader is in
  const line = new Map<Node, Frame>([[held, frame]]);
  let top = held;
  let at = frame;
  while (top.whole) {
    at = outOf(at, world.placeOf(top, now)!);
    if (!(at.px < side * OUTERMOST)) break;
    top = top.whole;
    line.set(top, at);
  }
  // and inwards again, the same way and into whatever else is large enough to matter
  const near: (readonly [Tempo, number])[] = [];
  const inwards = (node: Node, place: Frame): void => {
    const own = tempoOf(node.facts);
    const share = own ? nearness(place, screen, node.facts) : 0;
    if (own && share > 0) near.push([own, share]);
    for (const part of node.parts) {
      const known = line.get(part);
      if (known) inwards(part, known);
      else if (place.px < side * CLEAR) {
        const inner = into(place, world.placeOf(part, now)!);
        if (inner.px > LEAST * fitOf(part.facts, screen) && world.mayShow(part, inner, screen)) {
          inwards(part, inner);
        }
      }
    }
  };
  inwards(top, line.get(top)!);
  return near;
}
