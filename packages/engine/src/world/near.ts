import { presenceOf } from '../asset/evaluate.ts';
import type { AnyFacts } from '../asset/types.ts';
import { ease, easeLog } from '../math/scalar.ts';
import { type Frame, into, outOf } from '../space/placement.ts';
import type { Ago } from '../time/ago.ts';
import { type Tempo, tempo } from '../time/tempo.ts';
import type { Node } from './node.ts';
import type { Extent, Now, World } from './world.ts';

/** Smaller than this against the shorter side of the screen, a thing is not what the reader has come to. */
const LEAST = 0.45;

/** How much of the reader's view a thing takes up, from 0 to 1: how tall it is, and whether it is in the middle. */
export function nearness(frame: Frame, screen: Extent): number {
  const side = Math.min(screen.width, screen.height);
  const off = Math.hypot(frame.x - screen.width / 2, frame.y - screen.height / 2) / frame.px;
  return easeLog(frame.px / side, LEAST, 1.5) * (1 - ease(off, 0.5, 0.9));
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

/**
 * The tempos of the things the reader is close to, from the largest to the smallest, and how close they are to each.
 * It follows from the moment and from where the camera is, so the clock runs the same whatever way the reader came.
 */
export function leanings(
  world: World,
  held: Node,
  frame: Frame,
  screen: Extent,
  ago: Ago,
  outer: Tempo,
): (readonly [Tempo, number])[] {
  const now: Now = { ago, span: [ago, ago], pace: outer, seconds: 0 };
  const side = Math.min(screen.width, screen.height);
  const near: (readonly [Tempo, number])[] = [];
  const add = (node: Node, at: Frame): void => {
    const own = tempoOf(node.facts);
    const share = own ? nearness(at, screen) * presenceOf(node.facts.place.life, ago, outer) : 0;
    if (own && share > 0) near.push([own, share]);
  };
  const wholes: [Node, Frame][] = [];
  let top = held;
  let at = frame;
  while (top.whole) {
    at = outOf(at, world.placeOf(top, now)!);
    // so far out nothing is near any more, because the reader is deep inside it
    if (at.px > side * 1e6) break;
    top = top.whole;
    wholes.unshift([top, at]);
  }
  for (const [node, place] of wholes) add(node, place);
  const inwards = (node: Node, place: Frame): void => {
    add(node, place);
    for (const part of node.parts) {
      const inner = into(place, world.placeOf(part, now)!);
      if (inner.px > side * LEAST) inwards(part, inner);
    }
  };
  inwards(held, frame);
  return near;
}
