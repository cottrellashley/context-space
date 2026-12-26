import type { Gesture, Moment } from '../asset/types.ts';
import { clamp } from '../math/scalar.ts';
import { fromScreen } from '../space/placement.ts';
import type { Stage } from '../stage/stage.ts';
import type { Body } from '../world/world.ts';
import { aim, MISS } from './aim.ts';

export interface ControlOptions {
  /** Scrolling and dragging up and down move through time. Turn it off where the page itself has to scroll. */
  readonly time?: boolean;
  /** Two fingers, or a wheel with a key held, go in and out. */
  readonly depth?: boolean;
  /** Assets can be taken hold of. */
  readonly hands?: boolean;
  /** A touch on something, or on nothing. Left out, a thing that is touched is chosen. */
  readonly onTouch?: (body: Body | undefined) => void;
}

/** A finger has to move this far before it is a drag and not a touch, in pixels. */
const SLOP = 7;
/** Two touches within this many milliseconds are one double touch. */
const DOUBLE = 320;
/** A drag over this share of the height of the screen is one step of time. */
const DRAG = 0.16;
/** So many pixels of a wheel are one step of time. */
const WHEEL = 240;

interface Finger {
  x: number;
  y: number;
}

type Doing =
  | { readonly kind: 'wait'; readonly body: Body | undefined; readonly from: Finger }
  | { readonly kind: 'time' }
  | { readonly kind: 'pan' }
  | { readonly kind: 'hand'; readonly body: Body }
  | { readonly kind: 'pinch' }
  | { readonly kind: 'spent' };

/**
 * The two controls of the site, and the hand. Up and down is time, and closer and further is depth. One finger moves
 * time, two go in and out, and a thing that can be handled is handled by dragging it. The same holds for a wheel, a
 * trackpad and the keyboard.
 */
export function controls(stage: Stage, options: ControlOptions = {}): () => void {
  const { host, clock, camera, world } = stage;
  const { time = true, depth = true, hands = true } = options;
  const fingers = new Map<number, Finger>();
  const trail: { t: number; x: number; y: number; z: number }[] = [];
  let doing: Doing | undefined;
  let tapped = { t: 0, x: 0, y: 0 };
  let resting = 0;

  const place = (e: MouseEvent): Finger => {
    const box = host.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const step = (dy: number): number => dy / (camera.screen.height * DRAG);
  /** Go in on what is meant by a place on the screen, or out from the place itself. */
  const zoom = (by: number, at: Finger, miss?: number): void => {
    const about = aim(stage.bodies, at, by, camera.screen, miss);
    camera.zoom(by, about.x, about.y);
  };

  // ---------------------------------------------------------------------------------------------------- the hand

  const momentOf = (body: Body): Moment<any> => body.view;
  /** The body as it is now, and not as it was when it was taken hold of. */
  const current = (body: Body): Body => stage.bodies.find((b) => b.node === body.node) ?? body;
  const tell = (held: Body, make: (body: Body) => Gesture): void => {
    const body = current(held);
    const hand = body.form?.hand;
    if (!hand) return;
    const state = world.handOf(body.node);
    const next = hand.on(state, make(body), momentOf(body));
    if (next !== state) world.setHand(body.node, next);
    stage.wake();
  };
  const canHold = (body: Body | undefined, at: Finger): boolean => {
    const hand = body?.form?.hand;
    if (!hands || !body || !hand || body.frame.px < 40) return false;
    if (!hand.over) return true;
    const [x, y] = fromScreen(body.frame, at.x, at.y);
    return hand.over(world.handOf(body.node), x, y, body.view);
  };

  // -------------------------------------------------------------------------------------------------- the fingers

  const mark = (x: number, y: number, z = 0): void => {
    const t = performance.now();
    trail.push({ t, x, y, z });
    while (trail.length > 2 && t - trail[0]!.t > 90) trail.shift();
  };
  /** How fast the hand was going when it let go. A hand that has stopped first is not throwing. */
  const speed = (): { x: number; y: number; z: number } => {
    const a = trail[0];
    const b = trail.at(-1);
    if (!a || !b || performance.now() - b.t > 70 || b.t - a.t < 8) return { x: 0, y: 0, z: 0 };
    const s = (b.t - a.t) / 1000;
    return { x: (b.x - a.x) / s, y: (b.y - a.y) / s, z: (b.z - a.z) / s };
  };
  const spread = (): { x: number; y: number; d: number } => {
    const [a, b] = [...fingers.values()] as [Finger, Finger];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)) };
  };
  let pinched = { x: 0, y: 0, d: 1 };

  const down = (e: PointerEvent): void => {
    if (e.button !== 0 || (e.target as Element).closest('a, button, input, [data-own]')) return;
    const at = place(e);
    fingers.set(e.pointerId, at);
    stage.pointer = at;
    try {
      host.setPointerCapture(e.pointerId);
    } catch {
      // a pointer made up by a test cannot be captured
    }
    trail.length = 0;
    // whatever is on its way stops under the finger
    const caught = clock.moving || camera.moving;
    clock.stop();
    camera.stop();
    if (fingers.size === 2 && depth) {
      if (doing?.kind === 'hand') letGo(doing.body, at);
      pinched = spread();
      mark(pinched.x, pinched.y, Math.log(pinched.d));
      doing = { kind: 'pinch' };
      stage.touched = true;
    } else if (fingers.size === 1) {
      const body = stage.at(at.x, at.y);
      doing = caught ? { kind: 'spent' } : { kind: 'wait', body, from: at };
      mark(at.x, at.y);
      if (caught) begin(at, 'time');
    }
  };

  const begin = (at: Finger, kind: 'time' | 'pan' | 'hand', body?: Body): void => {
    trail.length = 0;
    mark(at.x, at.y);
    stage.touched = true;
    if (kind === 'hand' && body) {
      doing = { kind, body };
      tell(body, (b) => {
        const [x, y] = fromScreen(b.frame, at.x, at.y);
        return { kind: 'grab', x, y };
      });
    } else if (kind === 'time' && time) doing = { kind: 'time' };
    else if (kind === 'pan' && depth) doing = { kind: 'pan' };
    else doing = { kind: 'spent' };
  };

  const move = (e: PointerEvent): void => {
    const before = fingers.get(e.pointerId);
    const at = place(e);
    stage.pointer = at;
    if (!before) {
      if (e.pointerType !== 'touch') point(at);
      return;
    }
    const dx = at.x - before.x;
    const dy = at.y - before.y;
    if (doing?.kind === 'wait') {
      const ax = at.x - doing.from.x;
      const ay = at.y - doing.from.y;
      if (Math.hypot(ax, ay) < SLOP) return;
      const { body, from } = doing;
      fingers.set(e.pointerId, at);
      if (body && canHold(body, from)) begin(from, 'hand', body);
      else begin(at, Math.abs(ay) > Math.abs(ax) * 0.8 ? 'time' : 'pan');
      if (doing.kind !== ('hand' as string)) return;
    }
    fingers.set(e.pointerId, at);
    switch (doing?.kind) {
      case 'time':
        // down is towards the reader, and brings an older age to the top
        clock.step(step(dy));
        mark(at.x, at.y);
        break;
      case 'pan':
        camera.pan(dx, 0);
        mark(at.x, at.y);
        break;
      case 'hand':
        mark(at.x, at.y);
        tell(doing.body, (b) => {
          const [x, y] = fromScreen(b.frame, at.x, at.y);
          const [px, py] = fromScreen(b.frame, before.x, before.y);
          return { kind: 'drag', x, y, dx: x - px, dy: y - py };
        });
        break;
      case 'pinch': {
        if (fingers.size < 2) break;
        const now = spread();
        zoom(now.d / pinched.d, pinched, MISS.fingers);
        camera.pan(now.x - pinched.x, now.y - pinched.y);
        pinched = now;
        mark(now.x, now.y, Math.log(now.d));
        break;
      }
    }
    stage.wake();
  };

  const letGo = (body: Body, at: Finger, thrown = { x: 0, y: 0 }): void =>
    tell(body, (b) => {
      const [x, y] = fromScreen(b.frame, at.x, at.y);
      return { kind: 'release', x, y, vx: thrown.x / b.frame.px, vy: thrown.y / b.frame.px };
    });

  const up = (e: PointerEvent): void => {
    const at = fingers.get(e.pointerId);
    if (!at) return;
    fingers.delete(e.pointerId);
    const was = doing;
    // a mouse is still there when its button is let go, and a finger is not
    if (e.pointerType === 'touch') stage.pointer = [...fingers.values()][0];
    if (fingers.size > 0) {
      // one finger of two has left: the other does nothing until it is lifted too
      if (was?.kind === 'pinch') {
        const v = speed();
        // it goes on about the thing itself, which stays where the fingers have brought it
        const by = v.z > 0 ? Number.POSITIVE_INFINITY : 1;
        const about = aim(stage.bodies, pinched, by, camera.screen, MISS.fingers);
        if (!stage.still) camera.glide(v.x * 0.6, v.y * 0.6, v.z * 0.8, about.x, about.y);
        doing = { kind: 'spent' };
        stage.touched = false;
      }
      return;
    }
    doing = undefined;
    stage.touched = false;
    const v = stage.still ? { x: 0, y: 0, z: 0 } : speed();
    if (was?.kind === 'time') clock.glide(step(v.y));
    else if (was?.kind === 'pan') camera.glide(v.x, 0);
    else if (was?.kind === 'hand') letGo(was.body, at, v);
    else if (was?.kind === 'wait' && e.type === 'pointerup') touch(at, was.body);
    stage.wake();
  };

  /** A touch chooses, or does what the thing itself does with a touch. A second one goes in. */
  const touch = (at: Finger, body: Body | undefined): void => {
    const t = performance.now();
    const again = t - tapped.t < DOUBLE && Math.hypot(at.x - tapped.x, at.y - tapped.y) < 28;
    tapped = { t: again ? 0 : t, ...at };
    if (again && depth) {
      if (body && body.frame.px < Math.min(camera.screen.width, camera.screen.height) * 0.7)
        stage.go(body.path);
      else camera.glide(0, 0, 3.6, at.x, at.y);
      stage.wake();
      return;
    }
    if (body && canHold(body, at)) {
      tell(body, (b) => {
        const [x, y] = fromScreen(b.frame, at.x, at.y);
        return { kind: 'tap', x, y };
      });
    }
    if (options.onTouch) options.onTouch(body);
    else stage.chosen = body?.path;
  };

  const point = (at: Finger): void => {
    const body = stage.at(at.x, at.y);
    stage.pointed = body?.path;
    host.style.cursor = canHold(body, at) ? 'grab' : body && body.depth > 0 ? 'pointer' : '';
  };
  const leave = (): void => {
    if (fingers.size > 0) return;
    stage.pointed = undefined;
    stage.pointer = undefined;
  };

  // ------------------------------------------------------------------------------------------ the wheel and the keys

  const wheel = (e: WheelEvent): void => {
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? camera.screen.height : 1;
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;
    if (e.ctrlKey || e.metaKey) {
      if (!depth) return;
      // a pad sends small numbers and many of them, a wheel large ones and few
      zoom(Math.exp(-clamp(dy, -60, 60) * 0.0085), place(e));
    } else if (time) {
      if (Math.abs(dx) > Math.abs(dy) * 1.2) {
        if (!depth) return;
        camera.pan(-dx, 0);
      } else clock.step(dy / WHEEL);
    } else return;
    e.preventDefault();
    stage.touched = true;
    clearTimeout(resting);
    resting = window.setTimeout(() => {
      stage.touched = false;
    }, 140);
  };

  const key = (e: KeyboardEvent): void => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target !== host) return;
    const act = keys[e.key];
    if (!act || act() === false) return;
    e.preventDefault();
    stage.wake();
  };
  const walk = (steps: number): boolean => {
    if (!time) return false;
    const { pace, ago } = clock;
    const to = pace.agoAt(pace.stepAt(ago) + steps);
    if (stage.still) clock.set(to);
    else clock.travel(to, 0.28);
    return true;
  };
  const stops = (way: 1 | -1): boolean => {
    if (!time) return false;
    const { pace, ago } = clock;
    const here = pace.stepAt(ago);
    const list = way > 0 ? pace.stops : [...pace.stops].reverse();
    const next = list.find((s) => (pace.stepAt(s) - here) * way > 0.02);
    if (next === undefined) return false;
    if (stage.still) clock.set(next);
    else clock.travel(next, 0.9);
    return true;
  };
  const nudge = (by: number): boolean => {
    if (!depth) return false;
    if (stage.still) camera.zoom(by);
    else camera.glide(0, 0, Math.log(by) / 0.32);
    return true;
  };
  const next = (way: 1 | -1): boolean => {
    const list = stage.bodies.filter((b) => b.view.presence > 0.5 && b.frame.px > 12);
    if (list.length === 0) return false;
    const i = list.findIndex((b) => b.path === stage.chosen);
    stage.chosen = list[(i + way + list.length) % list.length]!.path;
    return true;
  };
  const keys: Record<string, () => boolean> = {
    ArrowDown: () => walk(0.25),
    ArrowUp: () => walk(-0.25),
    PageDown: () => stops(1),
    PageUp: () => stops(-1),
    ArrowRight: () => next(1),
    ArrowLeft: () => next(-1),
    '+': () => nudge(1.6),
    '=': () => nudge(1.6),
    '-': () => nudge(1 / 1.6),
    Enter: () => (stage.chosen === undefined ? false : stage.go(stage.chosen)),
    Escape: () => {
      const whole = camera.held.whole;
      return whole ? stage.go(whole.path) : false;
    },
  };

  // ------------------------------------------------------------------------------------------------------- listening

  if (!host.hasAttribute('tabindex')) host.tabIndex = 0;
  const action = host.style.touchAction;
  host.style.touchAction = time ? 'none' : 'pan-y';
  /** Safari has gestures of its own for two fingers on a pad, and would zoom the whole page with them. */
  let scale = 1;
  const gestureStart = (e: Event): void => {
    e.preventDefault();
    scale = 1;
  };
  const gestureChange = (e: Event): void => {
    e.preventDefault();
    // on a touch screen the fingers have been heard already
    if (fingers.size > 0 || !depth) return;
    const g = e as Event & { scale: number; clientX: number; clientY: number };
    const box = host.getBoundingClientRect();
    zoom(g.scale / scale, { x: g.clientX - box.left, y: g.clientY - box.top });
    scale = g.scale;
    stage.wake();
  };
  const heard: [string, (e: any) => void, AddEventListenerOptions?][] = [
    ['pointerdown', down],
    ['pointermove', move],
    ['pointerup', up],
    ['pointercancel', up],
    ['pointerleave', leave],
    ['wheel', wheel, { passive: false }],
    ['keydown', key],
    ['gesturestart', gestureStart, { passive: false }],
    ['gesturechange', gestureChange, { passive: false }],
  ];
  for (const [name, listener, how] of heard) host.addEventListener(name, listener, how);
  return () => {
    for (const [name, listener, how] of heard) host.removeEventListener(name, listener, how);
    host.style.touchAction = action;
    clearTimeout(resting);
  };
}
