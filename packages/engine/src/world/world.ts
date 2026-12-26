import { presenceOf, type Span, valuesOf } from '../asset/evaluate.ts';
import type { Library } from '../asset/library.ts';
import {
  type AnyFacts,
  type Data,
  type Form,
  type Moment,
  type Part,
  STEP,
  type View,
} from '../asset/types.ts';
import { clamp, ease, easeLog } from '../math/scalar.ts';
import { type Frame, fromScreen, into, outOf, type Placement } from '../space/placement.ts';
import type { Ago } from '../time/ago.ts';
import type { Tempo } from '../time/tempo.ts';
import { Node, type Outside } from './node.ts';

/** The size of what is being drawn on, in CSS pixels. */
export interface Extent {
  readonly width: number;
  readonly height: number;
}

/** The moment a world is looked at, as the clock gives it. */
export interface Now {
  readonly ago: Ago;
  readonly span: Span;
  readonly pace: Tempo;
  readonly seconds: number;
}

/**
 * One thing that is on the screen. This is all that anything else needs to know of the world: the drawings are made
 * from it, the field parts round it, a finger is on it or is not, and a name is set beside it.
 */
export interface Body {
  readonly node: Node;
  readonly path: string;
  readonly facts: AnyFacts;
  /** How it is drawn, once that has arrived. */
  readonly form: Form<any, any, any> | undefined;
  /** Where its middle is, how tall it is and how far turned. */
  readonly frame: Frame;
  /** What its drawing is told. `view.presence` is how much of it there is. */
  readonly view: View<any, any>;
  /** Less than 1 when it has grown so large that the reader has gone through it. */
  readonly strength: number;
  /** How many wholes it is inside. */
  readonly depth: number;
}

/** What a reader has done to a thing, or what it does by itself. */
interface Held {
  readonly node: Node;
  state: unknown;
  /** Seconds that have passed and have not been stepped through, or less than nothing if it is a little ahead. */
  spare: number;
  moving: boolean;
  /** Whether the reader has had a hand in it. */
  readonly touched: boolean;
}

const OPENS: readonly [number, number] = [240, 480];
/** Nothing is drawn that is smaller than this, in pixels. */
const SPECK = 0.6;
/** Placements are worked out for a whole of this height, so that they do not depend on the camera. */
const USUAL = 400;
/** How far out from where the reader is the world is followed, as a height in pixels. Beyond it numbers lose hold. */
const FAR = 1e14;
/** A part can shrink away to nothing, and there is no way back out of nothing. So it is never quite nothing. */
const NEXT_TO_NOTHING = 1e-12;

export class World {
  readonly library: Library;
  readonly root: Node;
  readonly #hands = new Map<string, Held>();
  readonly #dials = new Map<string, number>();
  /** The paths of what was on the screen when it was last surveyed. */
  #seen: ReadonlySet<string> = new Set();
  readonly #spreads = new Map<AnyFacts, number>();
  #moments = new Map<Node, Moment>();
  #at: { ago: Ago; span: Span; seconds: number } | undefined;

  constructor(options: { library: Library; root: string; outside?: (asset: string) => Outside | undefined }) {
    this.library = options.library;
    this.root = new Node(options, options.root);
  }

  find(path: string): Node | undefined {
    return this.root.find(path);
  }

  // ---------------------------------------------------------------------------------------------- what the reader does

  /** What the reader has done to a thing. */
  handOf(node: Node): unknown {
    return this.#hands.get(node.path)?.state ?? this.library.get(node.facts.id)?.form.hand?.start;
  }

  setHand(node: Node, state: unknown): void {
    this.#hands.set(node.path, { node, state, spare: 0, moving: true, touched: true });
  }

  /** How far along complexity the reader has put a thing, from 0 to 1. */
  dialOf(node: Node): number {
    return this.#dials.get(node.path) ?? 0;
  }

  setDial(node: Node, complexity: number): void {
    this.#dials.set(node.path, clamp(complexity));
    this.#moments.clear();
  }

  /**
   * Let what has been set going go on for some seconds, in equal small steps. Says whether anything still moves. What
   * is not on the screen waits, and `still` keeps back what nobody has touched.
   */
  tick(seconds: number, now: Now, still = false): boolean {
    let moving = false;
    for (const [path, hand] of this.#hands) {
      if (!hand.moving || !this.#seen.has(path) || (still && !hand.touched)) continue;
      const rule = this.library.get(hand.node.facts.id)?.form.hand;
      if (!rule?.step) {
        hand.moving = false;
        continue;
      }
      const moment = this.#momentOf(hand.node, now);
      // After a long wait, as when the page was out of sight, it does not try to catch up. The nearest whole number of
      // steps is taken and the rest is carried over, because pictures do not come quite evenly and it has to look even.
      hand.spare += Math.min(seconds, 0.1);
      const steps = Math.round(hand.spare / STEP);
      hand.spare -= steps * STEP;
      for (let i = 0; i < steps; i++) {
        const next = rule.step(hand.state, moment);
        if (next === hand.state) {
          hand.moving = false;
          break;
        }
        hand.state = next;
      }
      moving ||= hand.moving;
    }
    return moving;
  }

  // ----------------------------------------------------------------------------------------------- where everything is

  placeOf(node: Node, now: Now): Placement | undefined {
    const part: Part | undefined = node.part;
    if (!part || !node.whole) return undefined;
    const place = typeof part.at === 'function' ? part.at(this.#momentOf(node.whole, now)) : part.at;
    const { x, y, size, turn = 0 } = place;
    if (size > NEXT_TO_NOTHING && Number.isFinite(x + y + size + turn)) return place;
    // a slip in one asset must not throw the camera out of the world, because it would never find its way back
    const sound = (n: number): number => (Number.isFinite(n) ? n : 0);
    return { x: sound(x), y: sound(y), size: Math.max(sound(size), NEXT_TO_NOTHING), turn: sound(turn) };
  }

  /** Whether anything of a thing can be on the screen, with all that is in it. */
  mayShow(node: Node, frame: Frame, screen: Extent): boolean {
    return touches(frame, this.#spreadOf(node.facts), screen);
  }

  /** How far from its middle anything in a thing can be, in its own units. Nobody knows, if it is placed by the moment. */
  #spreadOf(facts: AnyFacts): number {
    const known = this.#spreads.get(facts);
    if (known !== undefined) return known;
    // what has itself in it is asked about while it is being worked out
    this.#spreads.set(facts, Number.POSITIVE_INFINITY);
    let far = radiusOf(facts);
    for (const { at, asset } of (facts.parts ?? []) as readonly Part[]) {
      if (!this.library.has(asset)) continue;
      far =
        typeof at === 'function'
          ? Number.POSITIVE_INFINITY
          : Math.max(far, Math.hypot(at.x, at.y) + at.size * this.#spreadOf(this.library.facts(asset)));
    }
    this.#spreads.set(facts, far);
    return far;
  }

  /** Where one thing is on the screen, given where another is. */
  frameOf(to: Node, from: Node, frame: Frame, now: Now): Frame {
    const up = from.line;
    const down = to.line;
    // the two may have been made from different ends, so they are met where their lines first agree
    let shared = 0;
    while (shared < up.length && shared < down.length && up[shared] === down[shared]) shared++;
    if (shared === 0) throw new Error(`There is no way from ${from.path} to ${to.path}.`);
    let at = frame;
    for (let i = up.length - 1; i >= shared; i--) at = outOf(at, this.placeOf(up[i]!, now)!);
    for (let i = shared; i < down.length; i++) at = into(at, this.placeOf(down[i]!, now)!);
    return at;
  }

  /** Everything that is on the screen, from the back to the front, given where one thing is. */
  survey(from: Node, frame: Frame, screen: Extent, now: Now): Body[] {
    let top = from;
    let at = frame;
    while (top.whole) {
      const out = outOf(at, this.placeOf(top, now)!);
      if (out.px > FAR) break;
      top = top.whole;
      at = out;
    }
    const bodies: Body[] = [];
    this.#visit(top, at, screen, now, 1, 0, bodies);
    this.#seen = new Set(bodies.map((body) => body.path));
    return bodies;
  }

  #visit(
    node: Node,
    frame: Frame,
    screen: Extent,
    now: Now,
    shown: number,
    depth: number,
    bodies: Body[],
  ): void {
    const { facts } = node;
    if (frame.px < SPECK || !this.mayShow(node, frame, screen)) return;
    const presence = presenceOf(facts.place.life, now.ago, now.pace) * shown;
    const side = Math.min(screen.width, screen.height);
    const strength = 1 - easeLog(frame.px, side * 8, side * 30);
    // what a reader has gone all the way into is around them whether or not it is there, and hides nothing
    const within = strength * presence + 1 - strength;
    if (within <= 0) return;
    const [from, to] = facts.opens ?? OPENS;

    const inside: [Node, Frame, number][] = [];
    for (const part of node.parts) {
      const how = part.part!;
      const [a, b] = how.opens ?? [from, to];
      const open = ease(frame.px, a, b);
      if (open <= 0) continue;
      const place = into(frame, this.placeOf(part, now)!);
      const behind = typeof how.behind === 'function' ? how.behind(this.#momentOf(node, now)) : how.behind;
      if (behind) this.#visit(part, place, screen, now, open * within, depth + 1, bodies);
      else inside.push([part, place, open]);
    }

    // what is coming about may come from further away than it reaches when it is there
    const reach = radiusOf(facts) + (presence < 1 ? 1 : 0);
    if (strength > 0 && presence > 0 && touches(frame, reach, screen)) {
      const form = this.library.get(facts.id)?.form as Form<any, any, any> | undefined;
      const dial = this.dialOf(node);
      if (form?.hand?.runs && !this.#hands.has(node.path)) {
        const state = form.hand.start;
        this.#hands.set(node.path, { node, state, spare: 0, moving: true, touched: false });
      }
      const view: View<any, any> = {
        now: valuesOf(facts, now.span, frame.px, dial),
        ago: now.ago,
        span: now.span,
        seconds: now.seconds,
        px: frame.px,
        presence,
        open: ease(frame.px, from, to),
        complexity: dial,
        hand: this.#hands.get(node.path)?.state ?? form?.hand?.start,
        data: dataOf(form?.data, now.ago, frame.px),
      };
      bodies.push({ node, path: node.path, facts, form, frame, view, strength, depth });
    }

    for (const [part, place, open] of inside) {
      this.#visit(part, place, screen, now, open * within, depth + 1, bodies);
    }
  }

  #momentOf(node: Node, now: Now): Moment {
    const at = this.#at;
    if (
      !at ||
      at.ago !== now.ago ||
      at.seconds !== now.seconds ||
      at.span[0] !== now.span[0] ||
      at.span[1] !== now.span[1]
    ) {
      this.#at = { ago: now.ago, span: now.span, seconds: now.seconds };
      this.#moments = new Map();
    }
    let moment = this.#moments.get(node);
    if (!moment) {
      moment = {
        now: valuesOf(node.facts, now.span, USUAL, this.dialOf(node)),
        ago: now.ago,
        span: now.span,
        seconds: now.seconds,
      };
      this.#moments.set(node, moment);
    }
    return moment;
  }
}

const SQUARE = [-0.5, 0.5, -0.5, 0.5] as const;

/** How far a drawing reaches from its middle, in its own units. */
function radiusOf(facts: AnyFacts): number {
  const [left, right, top, bottom] = facts.bounds ?? SQUARE;
  return Math.hypot(Math.max(-left, right), Math.max(-top, bottom));
}

/** Whether something round, so many units from its middle to its edge, is on the screen. */
function touches(frame: Frame, radius: number, screen: Extent): boolean {
  const far = radius * frame.px + 4;
  return (
    frame.x + far > 0 && frame.x - far < screen.width && frame.y + far > 0 && frame.y - far < screen.height
  );
}

/** Data is asked for only when a drawing looks at it. */
function dataOf(data: Data | undefined, ago: Ago, px: number): Record<string, unknown> {
  const given = {};
  for (const name in data) {
    Object.defineProperty(given, name, { enumerable: true, get: () => data[name]!.get({ ago, px }) });
  }
  return given;
}

/** How far from the edge of a small thing a finger still finds it: far enough to make it this wide, in pixels. */
const FINGER = 44;

/**
 * What is under a point of the screen. What the point is on comes first, and of a thing and its part the part. What is
 * too small for a finger is found from close by as well, if the point is on nothing else but what that is in.
 */
export function bodyAt(bodies: readonly Body[], x: number, y: number): Body | undefined {
  let on: Body | undefined;
  const close: { body: Body; far: number }[] = [];
  for (const body of bodies) {
    if (body.view.presence < 0.5 || body.strength < 0.5) continue;
    const { px } = body.frame;
    const [u, v] = fromScreen(body.frame, x, y);
    const [left, right, top, bottom] = body.facts.bounds ?? SQUARE;
    const [dx, dy] = [Math.max(left - u, u - right, 0) * px, Math.max(top - v, v - bottom, 0) * px];
    if (dx === 0 && dy === 0) on = body;
    else if (dx <= roomFor((right - left) * px) && dy <= roomFor((bottom - top) * px)) {
      close.push({ body, far: Math.hypot(dx, dy) });
    }
  }
  let best: { body: Body; far: number } | undefined;
  for (const one of close) {
    if (on && !one.body.node.isIn(on.node)) continue;
    if (!best || one.far <= best.far) best = one;
  }
  return best?.body ?? on;
}

const roomFor = (across: number): number => Math.max(0, (FINGER - across) / 2);
