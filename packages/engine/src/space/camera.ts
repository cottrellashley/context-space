import { clamp, ease, mix } from '../math/scalar.ts';
import { nearness } from '../world/near.ts';
import type { Node } from '../world/node.ts';
import type { Body, Extent, Now, World } from '../world/world.ts';
import type { Frame } from './placement.ts';

/** How strongly a long way is taken by going out first and in again. From van Wijk and Nuij, 2003. */
const RISE = 1.42;
/** How long a push takes to die away, in seconds. */
const GLIDE = 0.32;

type Motion =
  | { readonly kind: 'none' }
  | { readonly kind: 'glide'; vx: number; vy: number; vz: number; readonly x: number; readonly y: number }
  | { readonly kind: 'fly'; readonly path: Flight; readonly seconds: number; spent: number };

/** Where the reader is, in a form that can be kept in an address and come back to. */
export interface Standpoint {
  /** The thing the camera holds on to, as a path from the first one. */
  readonly in: string;
  /** Where the middle of the screen is, in the units of that thing. */
  readonly x: number;
  readonly y: number;
  /** How tall that thing is, against the shorter side of the screen. */
  readonly size: number;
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

/**
 * The one camera, from a particle to the universe.
 *
 * It does not keep a place in some great system of numbers, because no number reaches that far. It keeps hold of one
 * thing, and knows where that thing is on the screen. As the reader goes in it takes hold of something smaller, and
 * as they go out of something larger. Nothing on the screen moves when it changes hands.
 */
export class Camera {
  #held: Node;
  #frame: Frame;
  #screen: Extent;
  #motion: Motion = { kind: 'none' };
  #moved = NOWHERE;
  readonly #world: World;
  /** The least and the most the thing in hand may be, against the shorter side of the screen. */
  limits: { readonly out: number; readonly in: number };

  constructor(
    world: World,
    screen: Extent,
    options: { fill?: number; limits?: { out: number; in: number } } = {},
  ) {
    this.#world = world;
    this.#held = world.root;
    this.#screen = screen;
    this.#frame = this.#fitting(options.fill ?? 0.8);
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

  get moving(): boolean {
    return this.#motion.kind !== 'none';
  }

  get flying(): boolean {
    return this.#motion.kind === 'fly';
  }

  get standpoint(): Standpoint {
    const { x, y, px } = this.#frame;
    return {
      in: this.#held.path,
      x: (this.#screen.width / 2 - x) / px,
      y: (this.#screen.height / 2 - y) / px,
      size: px / this.#side,
    };
  }

  /** Straight to a place. Says whether there is such a place. */
  stand(at: Standpoint): boolean {
    const node = this.#world.find(at.in);
    if (!node) return false;
    this.#motion = { kind: 'none' };
    this.#held = node;
    const px = at.size * this.#side;
    this.#frame = {
      x: this.#screen.width / 2 - at.x * px,
      y: this.#screen.height / 2 - at.y * px,
      px,
      turn: 0,
    };
    return true;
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

  /** The screen has another size. What was in the middle stays there, and as large against the screen as it was. */
  resize(screen: Extent): void {
    const by = Math.min(screen.width, screen.height) / this.#side;
    this.#scale(by, this.#screen.width / 2, this.#screen.height / 2);
    const { x, y } = this.#frame;
    this.#frame = {
      ...this.#frame,
      x: x + (screen.width - this.#screen.width) / 2,
      y: y + (screen.height - this.#screen.height) / 2,
    };
    this.#screen = screen;
    if (this.#motion.kind === 'fly') this.#motion = { kind: 'none' };
  }

  /** Go in, or out if it is less than 1, keeping the point under the finger where it is. */
  zoom(by: number, x = this.#screen.width / 2, y = this.#screen.height / 2): void {
    this.#motion = { kind: 'none' };
    this.#scale(by, x, y);
  }

  pan(dx: number, dy: number): void {
    this.#motion = { kind: 'none' };
    this.#move({ ...this.#frame, x: this.#frame.x + dx, y: this.#frame.y + dy });
  }

  /** Let go while moving: pixels a second across and down, and how many times larger a second, as a power of e. */
  glide(vx: number, vy: number, vz = 0, x = this.#screen.width / 2, y = this.#screen.height / 2): void {
    this.#motion =
      Math.hypot(vx, vy) > 8 || Math.abs(vz) > 0.05 ? { kind: 'glide', vx, vy, vz, x, y } : { kind: 'none' };
  }

  stop(): void {
    this.#motion = { kind: 'none' };
  }

  /** Go to a thing, so that it fills this much of the shorter side of the screen. */
  fly(to: Node, now: Now, options: { fill?: number; seconds?: number } = {}): void {
    const from = this.#world.frameOf(to, this.#held, this.#frame, now);
    this.#held = to;
    this.#frame = from;
    const path = flight(from, this.#fitting(options.fill ?? 0.8), this.#screen);
    const seconds = options.seconds ?? clamp(path.length * 0.42, 0.5, 4.5);
    this.#motion = seconds > 0 ? { kind: 'fly', path, seconds, spent: 0 } : { kind: 'none' };
    if (seconds <= 0) this.#frame = path.at(1);
  }

  /** Let some seconds pass. Says whether there is more to come. */
  tick(seconds: number): boolean {
    const motion = this.#motion;
    if (motion.kind === 'glide') {
      const left = Math.exp(-seconds / GLIDE);
      const much = GLIDE * (1 - left);
      this.#move({
        ...this.#frame,
        x: this.#frame.x + motion.vx * much,
        y: this.#frame.y + motion.vy * much,
      });
      if (motion.vz !== 0) this.#scale(Math.exp(motion.vz * much), motion.x, motion.y);
      motion.vx *= left;
      motion.vy *= left;
      motion.vz *= left;
      if (Math.hypot(motion.vx, motion.vy) < 8 && Math.abs(motion.vz) < 0.05) this.stop();
    } else if (motion.kind === 'fly') {
      motion.spent += seconds;
      const u = clamp(motion.spent / motion.seconds);
      this.#move(motion.path.at(ease(u)));
      if (u >= 1) this.stop();
    }
    return this.moving;
  }

  /**
   * Take hold of what the reader has come to: the part that fills the middle of the screen, or the whole when the part
   * in hand has become small or gone to one side. Nothing on the screen moves by it.
   */
  follow(bodies: readonly Body[], now: Now): void {
    if (this.#motion.kind === 'fly') return;
    for (let i = 0; i < 6 && (this.#inwards(bodies) || this.#outwards(now)); i++) {}
  }

  #off(frame: Frame): number {
    return Math.hypot(frame.x - this.#screen.width / 2, frame.y - this.#screen.height / 2) / frame.px;
  }

  #inwards(bodies: readonly Body[]): boolean {
    let best: Body | undefined;
    let most = 0;
    for (const body of bodies) {
      if (body.node.whole !== this.#held) continue;
      if (body.frame.px < this.#side * 0.7 || this.#off(body.frame) > 0.5) continue;
      const near = nearness(body.frame, this.#screen) * body.view.presence;
      if (near > most) [best, most] = [body, near];
    }
    if (!best) return false;
    this.#frame = best.frame;
    this.#held = best.node;
    return true;
  }

  #outwards(now: Now): boolean {
    const whole = this.#held.whole;
    if (!whole || (this.#frame.px > this.#side * 0.4 && this.#off(this.#frame) < 0.9)) return false;
    this.#frame = this.#world.frameOf(whole, this.#held, this.#frame, now);
    this.#held = whole;
    return true;
  }

  /**
   * Keep the reader from getting lost: neither so far out nor so far in that there is nothing to see. Going in can go
   * on for as long as a part that is on the screen is still small. Says whether it had to do anything.
   */
  hold(bodies: readonly Body[]): boolean {
    if (this.#motion.kind === 'fly') return false;
    const side = this.#side;
    const before = this.#frame;
    let most = side * this.limits.in;
    for (const body of bodies) {
      if (body.node.whole !== this.#held) continue;
      const { x, y, px } = body.frame;
      const near = x > -px && y > -px && x < this.#screen.width + px && y < this.#screen.height + px;
      if (near) most = Math.max(most, (this.#frame.px * side) / px);
    }
    const least = this.#held.whole ? 0 : side * this.limits.out;
    const to = clamp(this.#frame.px, least, most);
    if (to !== this.#frame.px)
      this.#scale(to / this.#frame.px, this.#screen.width / 2, this.#screen.height / 2);
    // the middle of the screen stays over the thing in hand, if there is nothing it is part of
    if (!this.#held.whole) {
      const reach = Math.max(0, (this.#frame.px * 1.1 - side) / 2);
      const middle = [this.#screen.width / 2, this.#screen.height / 2] as const;
      const x = middle[0] + clamp(this.#frame.x - middle[0], -reach, reach);
      const y = middle[1] + clamp(this.#frame.y - middle[1], -reach, reach);
      if (x !== this.#frame.x || y !== this.#frame.y) this.#move({ ...this.#frame, x, y });
    }
    return this.#frame !== before;
  }

  get #side(): number {
    return Math.min(this.#screen.width, this.#screen.height);
  }

  #fitting(fill: number): Frame {
    return { x: this.#screen.width / 2, y: this.#screen.height / 2, px: this.#side * fill, turn: 0 };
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
    const round = to.turn - from.turn;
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
}

export interface Flight {
  /** How long the way is to the eye: 1 is about one screen across, or growing by about three times. */
  readonly length: number;
  at(u: number): Frame;
}

/**
 * The smoothest way from one view of a thing to another: out, across and in, at a pace that looks even to the eye.
 * It is worked out from the nearer end at each moment, so that it holds however different the two sizes are.
 */
export function flight(from: Frame, to: Frame, screen: Extent): Flight {
  const middle = [screen.width / 2, screen.height / 2] as const;
  const width = screen.width;
  // in the units of the thing: where the middle of the screen is, and how much of it the screen covers
  const w0 = width / from.px;
  const w1 = width / to.px;
  const x0 = (middle[0] - from.x) / from.px;
  const y0 = (middle[1] - from.y) / from.px;
  const x1 = (middle[0] - to.x) / to.px;
  const y1 = (middle[1] - to.y) / to.px;
  const dx = x1 - x0;
  const dy = y1 - y0;
  const d = Math.hypot(dx, dy);
  const turn = (u: number): number => mix(from.turn, to.turn, u);
  const frame = (x: number, y: number, w: number, u: number): Frame => {
    const px = width / w;
    return { x: middle[0] - x * px, y: middle[1] - y * px, px, turn: turn(u) };
  };
  const r2 = RISE * RISE;

  if (d < 1e-6 * Math.min(w0, w1)) {
    const length = Math.abs(Math.log(w1 / w0)) / RISE;
    return {
      length,
      at: (u) =>
        u <= 0 ? from : u >= 1 ? to : frame(mix(x0, x1, u), mix(y0, y1, u), w0 * (w1 / w0) ** u, u),
    };
  }
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * d * d) / (2 * w0 * r2 * d);
  const b1 = (w1 * w1 - w0 * w0 - r2 * r2 * d * d) / (2 * w1 * r2 * d);
  const s0 = -Math.asinh(b0);
  const s1 = -Math.asinh(b1);
  const length = (s1 - s0) / RISE;
  /** How far across, from an end where the width is w and the way starts at r, after going s of it. */
  const across = (w: number, r: number, s: number): number =>
    // the difference of two nearly equal numbers, written so that nothing is lost
    (w / r2) * (Math.sinh(s) / Math.cosh(s + r));
  return {
    length,
    at(u) {
      if (u <= 0) return from;
      if (u >= 1) return to;
      const s = u * (s1 - s0);
      if (u < 0.5) {
        const f = across(w0, s0, s) / d;
        return frame(x0 + dx * f, y0 + dy * f, (w0 * Math.cosh(s0)) / Math.cosh(s + s0), u);
      }
      const t = s1 - s0 - s;
      const f = across(w1, -s1, t) / d;
      return frame(x1 - dx * f, y1 - dy * f, (w1 * Math.cosh(s1)) / Math.cosh(t - s1), u);
    },
  };
}
