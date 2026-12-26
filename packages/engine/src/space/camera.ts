import { clamp, ease, TAU } from '../math/scalar.ts';
import { asideOf, fitOf, nearness } from '../world/near.ts';
import type { Node } from '../world/node.ts';
import type { Body, Extent, Now, World } from '../world/world.ts';
import { type Frame, fromScreen, toScreen } from './placement.ts';

/** How strongly a long way is taken by going out first and in again. From van Wijk and Nuij, 2003. */
const RISE = 1.42;
/** How long a push takes to die away, in seconds. */
const GLIDE = 0.32;
/** How far a hand can take the camera past an end of depth, as a power of e, and to one side, as a share of the screen. */
const GIVE = { depth: 0.35, aside: 0.3 };
/** How soon it goes back to the end when the hand is gone, in seconds. */
const BACK = 0.09;
/** And how fast at the most, as a power of e a second, because the end can be a long way off. */
const FASTEST = 9;

type Motion =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'glide';
      vx: number;
      vy: number;
      vz: number;
      readonly x: number;
      readonly y: number;
      readonly fade: number;
    }
  | {
      readonly kind: 'fly';
      readonly from: Node;
      /** Where that was on the screen when it set off, and how large the screen was. */
      readonly start: Frame;
      readonly screen: Extent;
      readonly to: Node;
      readonly fill: number;
      readonly seconds: number;
      spent: number;
      now: Now;
    };

/** Where the reader is, in a form that can be kept in an address and come back to. */
export interface Standpoint {
  /** The thing the camera holds on to, as a path from the first one. */
  readonly in: string;
  /** Where the middle of the screen is, in the units of that thing. */
  readonly x: number;
  readonly y: number;
  /** How tall that thing is, against the shorter side of the screen. */
  readonly size: number;
  /** How far it is turned, clockwise, in radians. Left out, it stands upright. */
  readonly turn?: number;
}

/**
 * How far the camera has gone. Everything on the screen first grew and turned about the middle of it, and was then
 * moved across and down.
 */
export interface Moved {
  /** In pixels. */
  readonly x: number;
  readonly y: number;
  /** How many times larger, as a power of e. */
  readonly zoom: number;
  readonly turn: number;
}

const NOWHERE: Moved = { x: 0, y: 0, zoom: 0, turn: 0 };

const SQUARE = [-0.5, 0.5, -0.5, 0.5] as const;

/** How far a thing may be from the middle of the screen, in pixels. What is to the left or above is less than nothing. */
interface Sides {
  readonly left: number;
  readonly right: number;
  readonly up: number;
  readonly down: number;
}
const FAR = Number.POSITIVE_INFINITY;
const ANYWHERE: Sides = { left: -FAR, right: FAR, up: -FAR, down: FAR };

/**
 * The one camera, from a particle to the universe.
 *
 * It does not keep a place in some great system of numbers, because no number reaches that far. It keeps hold of one
 * thing, and knows where that thing is on the screen. As the reader goes in it takes hold of something smaller, and
 * as they go out of something larger. Nothing on the screen moves when it changes hands.
 *
 * It has ends, so that nobody gets lost. A hand can pull it a little past them, and it goes back when it is let go.
 */
export class Camera {
  #held: Node;
  #frame: Frame;
  #screen: Extent;
  #motion: Motion = { kind: 'none' };
  #moved = NOWHERE;
  readonly #world: World;
  /** How much of the screen the first thing fills to begin with. */
  readonly #home: number;
  /** The least and the most the thing in hand may be, as many times as large as it is when it just fits the screen. */
  limits: { readonly out: number; readonly in: number };
  /** Whether a hand is on it. The stage says so. */
  touched = false;
  /** The smallest and the largest the thing in hand may be, in pixels, from what was on the screen when it was last drawn. */
  #least = 0;
  #most = Number.POSITIVE_INFINITY;
  /**
   * The same end of the way in for a hand that is on it. What a reader went in to can leave the screen, and then the
   * end is far behind them. It does not come after them until they let go.
   */
  #roof = Number.POSITIVE_INFINITY;
  /** How far what is in the first thing reaches from its middle, in its own units: left, right, top and bottom. */
  #extent: readonly [number, number, number, number] = SQUARE;
  /** The point it last went in to or out from. It goes back by the way it came. */
  #about: { readonly x: number; readonly y: number };
  /** What it was before the window began to change, and what came of it. */
  #resized: { readonly frame: Frame; readonly screen: Extent; readonly to: Frame } | undefined;

  constructor(
    world: World,
    screen: Extent,
    options: { fill?: number; limits?: { out: number; in: number } } = {},
  ) {
    this.#world = world;
    this.#held = world.root;
    this.#screen = screen;
    this.#home = options.fill ?? 0.8;
    this.#frame = this.#fitting(world.root, this.#home);
    this.#about = { x: screen.width / 2, y: screen.height / 2 };
    this.limits = options.limits ?? { out: 0.4, in: 14 };
  }

  get held(): Node {
    return this.#held;
  }

  /** Where the thing in hand is on the screen. */
  get frame(): Frame {
    return this.#frame;
  }

  get screen(): Extent {
    return this.#screen;
  }

  /** Whether it is on its way, or has to go back to where there is something to see. */
  get moving(): boolean {
    if (this.#motion.kind !== 'none') return true;
    if (this.touched) return false;
    const { depth, x, y } = this.#past;
    return depth !== 0 || x !== 0 || y !== 0;
  }

  get flying(): boolean {
    return this.#motion.kind === 'fly';
  }

  /** What it is on its way to, or the thing it has hold of. */
  get goal(): Node {
    return this.#motion.kind === 'fly' ? this.#motion.to : this.#held;
  }

  /** Whether all of the first thing is in view, as it was to begin with. */
  get home(): boolean {
    const { x, y, px, turn } = this.#fitting(this.#world.root, this.#home);
    const f = this.#frame;
    return (
      this.#held === this.#world.root &&
      Math.hypot(f.x - x, f.y - y) < 1 &&
      Math.abs(f.px / px - 1) < 0.01 &&
      f.turn === turn
    );
  }

  get standpoint(): Standpoint {
    const { px, turn } = this.#frame;
    const [x, y] = fromScreen(this.#frame, this.#screen.width / 2, this.#screen.height / 2);
    return { in: this.#held.path, x, y, size: px / sideOf(this.#screen), ...(turn !== 0 && { turn }) };
  }

  /** Straight to a place. Says whether there is such a place. */
  stand(at: Standpoint): boolean {
    const node = this.#world.find(at.in);
    if (!node) return false;
    this.#put(node, centred(this.#screen, at.x, at.y, at.size * sideOf(this.#screen), at.turn));
    return true;
  }

  /** Whether it has gone anywhere since it was last asked how far. */
  get hasMoved(): boolean {
    return Object.values(this.#moved).some((much) => Math.abs(much) > 1e-9);
  }

  /**
   * How far it has gone since this was last asked, unbroken by its taking hold of something else. What lies under
   * everything, and is not a thing the camera could hold, is moved by this. Going straight to a place does not count.
   */
  takeMoved(): Moved {
    const moved = this.#moved;
    this.#moved = NOWHERE;
    return moved;
  }

  /**
   * The screen has another size. What was in the middle stays there. What was all in view still is, and what was larger
   * than the screen stays as large against its shorter side.
   */
  resize(screen: Extent): void {
    // from what it was before the window began to change, so that a phone turned over and back shows the same again
    const { frame, screen: old } =
      this.#resized?.to === this.#frame ? this.#resized : { frame: this.#frame, screen: this.#screen };
    const to = refit(this.#held, frame, old, screen);
    this.#scale(to.px / this.#frame.px, this.#screen.width / 2, this.#screen.height / 2);
    this.#frame = to;
    this.#screen = screen;
    this.#about = { x: screen.width / 2, y: screen.height / 2 };
    this.#resized = { frame, screen: old, to };
  }

  /** Go in, or out if it is less than 1, keeping the point under the finger where it is. */
  zoom(by: number, x = this.#screen.width / 2, y = this.#screen.height / 2): void {
    this.#motion = { kind: 'none' };
    this.#deepen(by, x, y);
  }

  /** Move across. With `free` it goes as far as it is told, as under two fingers, and otherwise it gives at the edges. */
  pan(dx: number, dy: number, free = false): void {
    this.#motion = { kind: 'none' };
    this.#shift(dx, dy, free);
  }

  /**
   * Let go while moving: pixels a second across and down, and how many times larger a second, as a power of e. `fade`
   * is how soon it dies away. It goes as far as that many seconds at the speed it is given.
   */
  glide(
    vx: number,
    vy: number,
    vz = 0,
    x = this.#screen.width / 2,
    y = this.#screen.height / 2,
    fade = GLIDE,
  ): void {
    this.#motion =
      Math.hypot(vx, vy) > 8 || Math.abs(vz) > 0.05
        ? { kind: 'glide', vx, vy, vz, x, y, fade }
        : { kind: 'none' };
  }

  /** Go in some way more, or across, quickly and smoothly, as for one click of a wheel. Clicks add up. */
  nudge(by: number, x = this.#screen.width / 2, y = this.#screen.height / 2, dx = 0): void {
    const motion = this.#motion;
    const left = motion.kind === 'glide' && motion.fade === BACK ? motion : { vx: 0, vz: 0 };
    this.glide(left.vx + dx / BACK, 0, left.vz + Math.log(by) / BACK, x, y, BACK);
  }

  stop(): void {
    this.#motion = { kind: 'none' };
  }

  /** Go to a thing, so that it fills this much of the screen. */
  fly(to: Node, now: Now, options: { fill?: number; seconds?: number } = {}): void {
    const fill = options.fill ?? (to === this.#world.root ? this.#home : 0.8);
    const motion: Motion = {
      kind: 'fly',
      from: this.#held,
      start: this.#frame,
      screen: this.#screen,
      to,
      fill,
      seconds: 0,
      spent: 0,
      now,
    };
    const way = this.#passage(motion);
    const seconds = options.seconds ?? (way.length < 1e-6 ? 0 : clamp(way.length * 0.42, 0.5, 4.5));
    if (seconds > 0) {
      this.#take(way.at(0)[0], way.at(0)[1]);
      this.#motion = { ...motion, seconds };
    } else this.#put(to, this.#fitting(to, fill));
  }

  /** Let some seconds pass. Says whether there is more to come. A flight has to know what time it is where it is going. */
  tick(seconds: number, now?: Now): boolean {
    const motion = this.#motion;
    if (motion.kind === 'glide') {
      const left = Math.exp(-seconds / motion.fade);
      const click = motion.fade === BACK;
      const over = click
        ? Math.abs(motion.vz) * left * BACK < 5e-4 && Math.abs(motion.vx) * left * BACK < 0.3
        : Math.hypot(motion.vx, motion.vy) * left < 8 && Math.abs(motion.vz) * left < 0.05;
      // a click goes all the way, so that one in and one out lead to the same place
      const much = motion.fade * (over && click ? 1 : 1 - left);
      this.#shift(motion.vx * much, motion.vy * much, false);
      if (motion.vz !== 0) this.#deepen(Math.exp(motion.vz * much), motion.x, motion.y);
      motion.vx *= left;
      motion.vy *= left;
      motion.vz *= left;
      if (over) this.stop();
    } else if (motion.kind === 'fly') {
      motion.spent += seconds;
      motion.now = now ?? motion.now;
      const u = clamp(motion.spent / motion.seconds);
      if (u < 1) {
        const [node, frame] = this.#passage(motion).at(ease(u));
        this.#hold(node, motion.now);
        this.#move(frame);
        return true;
      }
      this.#hold(motion.to, motion.now);
      this.#move(this.#fitting(motion.to, motion.fill));
      this.stop();
    }
    if (!this.touched) this.#settle(seconds);
    return this.moving;
  }

  /**
   * Take hold of what the reader has come to: the part that fills the middle of the screen, or the one beside it, or the
   * whole when the part in hand has become small or gone to one side. Nothing on the screen moves by it.
   */
  follow(bodies: readonly Body[], now: Now): void {
    if (this.#motion.kind === 'fly') return;
    // after a flight that was stopped it can be a long way to what there is to hold
    for (let i = 0; i < 500 && (this.#inwards(bodies) || this.#across(bodies) || this.#outwards(now)); i++) {}
  }

  #inwards(bodies: readonly Body[]): boolean {
    let best: Body | undefined;
    let most = 0;
    for (const body of bodies) {
      const { node, facts, frame, view } = body;
      if (frame.px < fitOf(facts, this.#screen) * 0.7 || node === this.#held) continue;
      if (!node.isIn(this.#held) || asideOf(facts, frame, this.#screen) > 0.5) continue;
      const near = nearness(frame, this.#screen, facts) * view.presence;
      if (near > most) [best, most] = [body, near];
    }
    if (!best) return false;
    this.#take(best.node, best.frame);
    return true;
  }

  /**
   * Two parts can lie into each other, as the atoms of a molecule do, and then the first is still near when the reader has
   * come to the middle of the second. The other has to be a good deal nearer, or the camera would go to and fro.
   */
  #across(bodies: readonly Body[]): boolean {
    const { whole, facts } = this.#held;
    if (!whole) return false;
    let best: Body | undefined;
    let least = Math.min(0.5, asideOf(facts, this.#frame, this.#screen) * 0.8);
    for (const body of bodies) {
      const { node, facts, frame } = body;
      if (node === this.#held || node.whole !== whole || frame.px < fitOf(facts, this.#screen) * 0.7)
        continue;
      const aside = asideOf(facts, frame, this.#screen);
      if (aside < least) [best, least] = [body, aside];
    }
    if (!best) return false;
    this.#take(best.node, best.frame);
    return true;
  }

  #outwards(now: Now): boolean {
    const { whole, facts } = this.#held;
    const small = this.#frame.px <= fitOf(facts, this.#screen) * 0.4;
    if (!whole || (!small && asideOf(facts, this.#frame, this.#screen) < 0.9)) return false;
    this.#hold(whole, now);
    return true;
  }

  /**
   * See where the ends are, from what is on the screen. The way out ends when the first thing has become small. The way
   * in ends when there is nothing on the screen that is still to be come to. Says whether the reader is past one. What
   * is in the first thing can be gone to as well, and it is placed by the moment.
   */
  hold(bodies: readonly Body[], now?: Now): boolean {
    if (this.#motion.kind === 'fly') return false;
    const { facts, whole } = this.#held;
    const fit = fitOf(facts, this.#screen);
    let most = fit * this.limits.in;
    for (const body of bodies) {
      if (body.node === this.#held || !body.node.isIn(this.#held)) continue;
      most = Math.max(most, (this.#frame.px * fitOf(body.facts, this.#screen)) / body.frame.px);
    }
    this.#least = whole ? 0 : fit * Math.min(this.limits.out, this.#home);
    this.#most = most;
    this.#roof = Math.max(most, Math.min(this.#roof, this.#frame.px));
    if (!whole) this.#extent = this.#extentOf(this.#held, now);
    const { depth, x, y } = this.#past;
    return depth !== 0 || x !== 0 || y !== 0;
  }

  /** A thing with what is in it. A moon can be a long way outside what it goes round. */
  #extentOf(node: Node, now: Now | undefined): readonly [number, number, number, number] {
    let [left, right, top, bottom]: readonly [number, number, number, number] = node.facts.bounds ?? SQUARE;
    if (now) {
      for (const part of node.parts) {
        const { x, y, size } = this.#world.placeOf(part, now)!;
        const [a, b, c, d] = part.facts.bounds ?? SQUARE;
        const far = size * Math.max(-a, b, -c, d);
        left = Math.min(left, x - far);
        right = Math.max(right, x + far);
        top = Math.min(top, y - far);
        bottom = Math.max(bottom, y + far);
      }
    }
    return [left, right, top, bottom];
  }

  /**
   * How far the first thing may be moved to each side: as far as going in to any place on it would move it, and on
   * something in it as well. So it stays in the middle as long as all of it is in view, no edge of it is ever further
   * in than it was to begin with, and wherever a reader goes in they are left where they went.
   */
  get #reach(): Sides {
    if (this.#held.whole) return ANYWHERE;
    const { px } = this.#frame;
    const { facts } = this.#held;
    const first = fitOf(facts, this.#screen) * Math.min(this.#home, 1);
    const [left, right, top, bottom] = facts.bounds ?? SQUARE;
    const [wide, high] = [Math.max(-left, right) * first, Math.max(-top, bottom) * first];
    const [west, east, north, south] = this.#extent;
    // to see what is on its right it has to go to the left
    return {
      left: -Math.max(0, east * px - wide),
      right: Math.max(0, -west * px - wide),
      up: -Math.max(0, south * px - high),
      down: Math.max(0, -north * px - high),
    };
  }

  /** How far it is past the ends: a power of e, more than nothing if it is too far in, and pixels right and down. */
  get #past(): { readonly depth: number; readonly x: number; readonly y: number } {
    const { px, x, y } = this.#frame;
    const { left, right, up, down } = this.#reach;
    const beyond = (at: number, low: number, high: number, least: number): number => {
      const by = at > high ? at - high : at < low ? at - low : 0;
      return Math.abs(by) < least ? 0 : by;
    };
    return {
      depth: beyond(Math.log(px), Math.log(this.#least), Math.log(this.#most), 1e-4),
      x: beyond(x - this.#screen.width / 2, left, right, 0.05),
      y: beyond(y - this.#screen.height / 2, up, down, 0.05),
    };
  }

  /** Go some of the way back from past the ends. */
  #settle(seconds: number): void {
    const much = 1 - Math.exp(-seconds / BACK);
    const { depth } = this.#past;
    if (depth !== 0) {
      const by = clamp(depth * much, -FASTEST * seconds, FASTEST * seconds);
      const { x, y } = this.#about;
      this.#scale(Math.exp(-(Math.abs(depth) < 5e-4 ? depth : by)), x, y);
    }
    const { x, y } = this.#past;
    if (x !== 0 || y !== 0) {
      const some = (far: number): number => (Math.abs(far) < 0.3 ? far : far * much);
      this.#move({ ...this.#frame, x: this.#frame.x - some(x), y: this.#frame.y - some(y) });
    }
  }

  /** Go in or out, and less and less readily once past an end. */
  #deepen(by: number, x: number, y: number): void {
    const { px } = this.#frame;
    const at = Math.log(px);
    const to = pull(at, Math.log(by), Math.log(this.#least), Math.log(this.#roof), GIVE.depth);
    this.#about = { x, y };
    this.#scale(Math.exp(to - at), x, y);
  }

  #shift(dx: number, dy: number, free: boolean): void {
    const { x, y } = this.#frame;
    const { left, right, up, down } = this.#reach;
    const { width, height } = this.#screen;
    const along = (at: number, by: number, side: number, low: number, high: number): number =>
      free ? at + by : side / 2 + pull(at - side / 2, by, low, high, side * GIVE.aside);
    this.#move({
      ...this.#frame,
      x: along(x, dx, width, left, right),
      y: along(y, dy, height, up, down),
    });
  }

  #fitting(node: Node, fill: number): Frame {
    return centred(this.#screen, 0, 0, fitOf(node.facts, this.#screen) * fill);
  }

  /** Be somewhere else at once. */
  #put(node: Node, frame: Frame): void {
    this.#motion = { kind: 'none' };
    this.#roof = Number.POSITIVE_INFINITY;
    this.#take(node, frame);
  }

  /** Take hold of something else that is known to be here on the screen. Its ends are found when it is next drawn. */
  #take(node: Node, frame: Frame): void {
    this.#roof *= frame.px / this.#frame.px;
    this.#least = 0;
    this.#most = Number.POSITIVE_INFINITY;
    this.#held = node;
    this.#frame = frame;
  }

  #hold(node: Node, now: Now): void {
    if (node !== this.#held) this.#take(node, this.#world.frameOf(node, this.#held, this.#frame, now));
  }

  #scale(by: number, x: number, y: number): void {
    const f = this.#frame;
    this.#move({ x: x + (f.x - x) * by, y: y + (f.y - y) * by, px: f.px * by, turn: f.turn });
  }

  /** Put the thing in hand somewhere else on the screen, and remember how far everything went with it. */
  #move(to: Frame): void {
    const from = this.#frame;
    const { x, y, zoom, turn } = this.#moved;
    const by = to.px / from.px;
    const round = shortWay(to.turn - from.turn);
    const cos = Math.cos(round) * by;
    const sin = Math.sin(round) * by;
    // where the middle of the screen has gone to, and then what was already on the account
    const [mx, my] = [this.#screen.width / 2 - from.x + x, this.#screen.height / 2 - from.y + y];
    this.#moved = {
      x: to.x + mx * cos - my * sin - this.#screen.width / 2,
      y: to.y + mx * sin + my * cos - this.#screen.height / 2,
      zoom: zoom + Math.log(by),
      turn: turn + round,
    };
    this.#frame = to;
  }

  /**
   * The way of a flight, and what to hold on it. The two ends can be as far apart as a galaxy and a grain, so the frame
   * of either is only to be trusted while it is small or close by: that of the smaller one, if it is in the other, and
   * otherwise that of the first until halfway and that of the second from there.
   */
  #passage(flight: Motion & { kind: 'fly' }): { length: number; at(u: number): readonly [Node, Frame] } {
    const { from, to, fill, now } = flight;
    const start =
      flight.screen === this.#screen ? flight.start : refit(from, flight.start, flight.screen, this.#screen);
    const there = this.#world.frameOf(to, from, start, now);
    const way = passage(start, there, this.#fitting(to, fill), this.#screen);
    const inwards = to.isIn(from);
    const outwards = !inwards && from.isIn(to);
    return {
      length: way.length,
      at: (u) => (inwards || (u >= 0.5 && !outwards) ? [to, way.second(u)] : [from, way.first(u)]),
    };
  }
}

/** The same turn, taken the short way round. */
const shortWay = (turn: number): number => turn - Math.round(turn / TAU) * TAU;

const sideOf = (screen: Extent): number => Math.min(screen.width, screen.height);

/** Where a thing has to be, so that a point of it is in the middle of the screen. */
function centred(screen: Extent, x: number, y: number, px: number, turn = 0): Frame {
  const [dx, dy] = toScreen({ x: 0, y: 0, px, turn }, x, y);
  return { x: screen.width / 2 - dx, y: screen.height / 2 - dy, px, turn };
}

/** The same view in a window of another size. */
function refit(node: Node, frame: Frame, from: Extent, to: Extent): Frame {
  const fit = fitOf(node.facts, from);
  const by = frame.px <= fit * 1.001 ? fitOf(node.facts, to) / fit : sideOf(to) / sideOf(from);
  return {
    x: to.width / 2 + (frame.x - from.width / 2) * by,
    y: to.height / 2 + (frame.y - from.height / 2) * by,
    px: frame.px * by,
    turn: frame.turn,
  };
}

/**
 * Where something gets to that is pulled along between two ends that give. Between them it follows exactly. Past one it
 * follows less and less, never gets further than `give`, and comes back by the way it went.
 */
function pull(at: number, by: number, low: number, high: number, give: number): number {
  const asked = (over: number): number => (over <= 0 ? over : (give * over) / Math.max(give - over, 1e-6));
  const given = (over: number): number => (over <= 0 ? over : (give * over) / (give + over));
  const hand = (at > high ? high + asked(at - high) : at < low ? low - asked(low - at) : at) + by;
  return hand > high ? high + given(hand - high) : hand < low ? low - given(low - hand) : hand;
}

export interface Flight {
  /** How long the way is to the eye: 1 is about one screen across, or growing by about three times. */
  readonly length: number;
  at(u: number): Frame;
}

/** The smoothest way from one view of a thing to another: out, across and in, at a pace that looks even to the eye. */
export function flight(from: Frame, to: Frame, screen: Extent): Flight {
  const way = passage(from, from, to, screen);
  return { length: way.length, at: (u) => (u < 0.5 ? way.first(u) : way.second(u)) };
}

/** The same between two things. Where either of them is on the way is worked out from its own end. */
interface Passage {
  readonly length: number;
  first(u: number): Frame;
  second(u: number): Frame;
}

/** From `start`, where the first thing is now, to `goal`, where the second will be. That one is `there` now. */
function passage(start: Frame, there: Frame, goal: Frame, screen: Extent): Passage {
  const [mx, my] = [screen.width / 2, screen.height / 2];
  // all of it is measured on the screen as it is at the start: how much of that the view covers, first and last, and
  // where the middle of the last view is
  const w0 = screen.width;
  const w1 = (screen.width * there.px) / goal.px;
  const aim = fromScreen(goal, mx, my);
  const [gx, gy] = toScreen(there, ...aim);
  const [dx, dy] = [gx - mx, gy - my];
  const d = Math.hypot(dx, dy);
  const round = shortWay(goal.turn - there.turn);

  /** The view with its middle so far along, seen from the first thing, or so far from the end, seen from the second. */
  const before = (far: number, larger: number, u: number): Frame => {
    const middle = fromScreen(start, mx + (d && (dx / d) * far), my + (d && (dy / d) * far));
    return centred(screen, ...middle, start.px * larger, start.turn + round * u);
  };
  const after = (left: number, larger: number, u: number): Frame => {
    const [x, y] = fromScreen({ ...there, x: 0, y: 0 }, d && (dx / d) * left, d && (dy / d) * left);
    return centred(screen, aim[0] - x, aim[1] - y, goal.px * larger, goal.turn - round * (1 - u));
  };
  const ends = (length: number, first: Passage['first'], second: Passage['second']): Passage => ({
    length,
    first: (u) => (u <= 0 ? start : first(u)),
    second: (u) => (u >= 1 ? goal : second(u)),
  });

  if (d < 1e-6 * Math.min(w0, w1)) {
    const larger = w0 / w1;
    return ends(
      Math.abs(Math.log(larger)) / RISE,
      (u) => before(d * u, larger ** u, u),
      (u) => after(d * (1 - u), larger ** (u - 1), u),
    );
  }
  const r2 = RISE * RISE;
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d);
  const b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d);
  const s0 = -Math.asinh(b0);
  const s1 = -Math.asinh(b1);
  // the difference of two nearly equal numbers, written so that nothing is lost
  const across = (w: number, r: number, s: number): number => (w / r2) * (Math.sinh(s) / Math.cosh(s + r));
  return ends(
    (s1 - s0) / RISE,
    (u) => {
      const s = u * (s1 - s0);
      return before(across(w0, s0, s), Math.cosh(s + s0) / Math.cosh(s0), u);
    },
    (u) => {
      const s = (1 - u) * (s1 - s0);
      return after(across(w1, -s1, s), Math.cosh(s - s1) / Math.cosh(s1), u);
    },
  );
}
