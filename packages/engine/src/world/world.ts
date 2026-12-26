import { presenceOf, type Span, valuesOf } from '../asset/evaluate.ts';
import type { Library } from '../asset/library.ts';
import {
  type AnyFacts,
  type Data,
  type Form,
  type Moment,
  type Part,
  STEP,
  type Values,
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
  state: unknown;
  /** Seconds that have passed and were too few for another step. */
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

export class World {
  readonly library: Library;
  readonly root: Node;
  readonly #hands = new Map<string, Held>();
  readonly #dials = new Map<string, number>();
  /** The paths of what was on the screen when it was last surveyed. */
  #seen: ReadonlySet<string> = new Set();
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
    this.#hands.set(node.path, { state, spare: 0, moving: true, touched: true });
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
      const node = this.find(path);
      const rule = node && this.library.get(node.facts.id)?.form.hand;
      if (!node || !rule?.step) {
        hand.moving = false;
        continue;
      }
      const moment = this.#momentOf(node, now);
      // after a long wait, as when the page was out of sight, it does not try to catch up
      hand.spare = Math.min(hand.spare + seconds, 0.1);
      while (hand.spare >= STEP) {
        hand.spare -= STEP;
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
    return typeof part.at === 'function' ? part.at(this.#momentOf(node.whole, now)) : part.at;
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
    if (frame.px < SPECK) return;
    const presence = presenceOf(facts.place.life, now.ago, now.pace) * shown;
    if (presence <= 0) return;
    const side = Math.min(screen.width, screen.height);
    const [from, to] = facts.opens ?? OPENS;

    const inside: [Node, Frame, number][] = [];
    for (const part of node.parts) {
      const how = part.part!;
      const [a, b] = how.opens ?? [from, to];
      const open = ease(frame.px, a, b) * (how.shown?.(this.handOf(node)) ?? 1);
      if (open <= 0) continue;
      const place = into(frame, this.placeOf(part, now)!);
      const behind = typeof how.behind === 'function' ? how.behind(this.#momentOf(node, now)) : how.behind;
      if (behind) this.#visit(part, place, screen, now, open * presence, depth + 1, bodies);
      else inside.push([part, place, open]);
    }

    const strength = 1 - easeLog(frame.px, side * 8, side * 30);
    if (strength > 0 && reaches(facts, frame, screen)) {
      const form = this.library.get(facts.id)?.form as Form<any, any, any> | undefined;
      const dial = this.dialOf(node);
      if (form?.hand?.runs && !this.#hands.has(node.path)) {
        this.#hands.set(node.path, { state: form.hand.start, spare: 0, moving: true, touched: false });
      }
      const view: View<any, any> = {
        now: valuesHere(node, now, frame.px, dial),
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
      this.#visit(part, place, screen, now, open * presence, depth + 1, bodies);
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
        now: valuesHere(node, now, USUAL, this.dialOf(node)),
        ago: now.ago,
        span: now.span,
        seconds: now.seconds,
      };
      this.#moments.set(node, moment);
    }
    return moment;
  }
}

/** Whether any of a thing is on the screen. */
function reaches(facts: AnyFacts, frame: Frame, screen: Extent): boolean {
  const [left, right, top, bottom] = facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];
  const far = Math.hypot(Math.max(-left, right), Math.max(-top, bottom)) * frame.px + 4;
  return (
    frame.x + far > 0 && frame.x - far < screen.width && frame.y + far > 0 && frame.y - far < screen.height
  );
}

/** Every value of a thing at this moment, with what is settled of it by the whole that it is in. */
function valuesHere(node: Node, now: Now, px: number, dial: number): Values {
  const values = valuesOf(node.facts, now.span, px, dial);
  return node.part?.set ? { ...values, ...node.part.set } : values;
}

/** Data is asked for only when a drawing looks at it. */
function dataOf(data: Data | undefined, ago: Ago, px: number): Record<string, unknown> {
  const given = {};
  for (const name in data) {
    Object.defineProperty(given, name, { enumerable: true, get: () => data[name]!.get({ ago, px }) });
  }
  return given;
}

/** The smallest a thing is to a finger, from its middle to its edge, in pixels. */
const REACH = 22;

/**
 * What is under a point of the screen: the one in front, and of a thing and its part the part. Where the one in front says that it
 * cannot be taken hold of there is only the paper beside it, so something behind it that can be is found instead. That is how the
 * Moon is found beside the Earth when it is about to go behind it.
 */
export function bodyAt(bodies: readonly Body[], x: number, y: number): Body | undefined {
  let first: Body | undefined;
  for (let i = bodies.length - 1; i >= 0; i--) {
    const body = bodies[i]!;
    if (body.view.presence < 0.5 || body.strength < 0.5) continue;
    const [u, v] = fromScreen(body.frame, x, y);
    const [left, right, top, bottom] = body.facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];
    const least = REACH / body.frame.px;
    const inX = u >= Math.min(left, -least) && u <= Math.max(right, least);
    const inY = v >= Math.min(top, -least) && v <= Math.max(bottom, least);
    if (!inX || !inY) continue;
    const held = body.form?.hand?.over?.(body.view.hand, u, v, body.view);
    if (held || (!first && held === undefined)) return body;
    first ??= body;
  }
  return first;
}
