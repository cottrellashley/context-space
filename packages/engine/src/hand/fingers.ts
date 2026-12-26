import type { Point } from '../stage/layer.ts';
import type { Stage } from '../stage/stage.ts';
import { fitOf } from '../world/near.ts';
import type { Body } from '../world/world.ts';
import type { ControlOptions } from './controls.ts';
import type { Grip } from './grip.ts';
import type { Ear } from './listen.ts';
import { Trail } from './trail.ts';

/** A finger has to move this far before it is a drag and not a touch, in pixels. */
const SLOP = 7;
/** What a finger does that is left behind when the other of two is lifted, before it means anything by it. */
const LEFT = 3 * SLOP;
/** A finger that has rested on a thing for this long has taken hold of it, in milliseconds. */
const RESTED = 180;
/** Two touches within this many milliseconds are one double touch. */
const DOUBLE = 320;
/** A drag over this share of the height of the screen is one step of time. */
const DRAG = 0.16;
/** Nearer to each other than this, two fingers are too close to tell how much further apart they go. In pixels. */
const CLOSEST = 24;

interface Finger extends Point {
  readonly type: string;
}

type Doing =
  | {
      readonly kind: 'wait';
      readonly id: number;
      readonly body: Body | undefined;
      readonly from: Point;
      readonly since: number;
      /** It is on a link or a button of the page, which a touch is meant for. */
      readonly theirs: boolean;
      /** It has stopped something that was on its way, and that is all a touch does then. */
      readonly caught: boolean;
    }
  | { readonly kind: 'time' | 'pan'; readonly id: number }
  | { readonly kind: 'hand'; readonly id: number; readonly body: Body; last: Point }
  | { readonly kind: 'pinch'; readonly ids: readonly [number, number]; last: Span }
  | { readonly kind: 'left'; readonly id: number; readonly from: Point }
  | { readonly kind: 'spent' };

/** Where the middle of two fingers is, and how far apart they are. */
interface Span extends Point {
  readonly d: number;
}

/**
 * What fingers, a pen and the buttons of a mouse do on a stage. One finger up or down moves time, sideways it moves the
 * reader across what they have gone into, and two go in and out. A thing that can be handled is handled by dragging it.
 *
 * Most of a phone can be one thing that can be handled, and there has to be a way through time there too. So where one
 * place on a thing is as good as another, a finger that sets off up or down means time, and one that sets off sideways
 * or has rested there first has hold of the thing. A handle is always what it looks like. A mouse has its wheel for
 * time, and takes hold of whatever it is pressed on.
 */
export function fingers(
  stage: Stage,
  grip: Grip,
  options: Required<ControlOptions>,
): { readonly ears: readonly Ear[]; pressed(): boolean } {
  const { host, clock, camera } = stage;
  const { time, depth, hands, onTouch } = options;
  const down = new Map<number, Finger>();
  const trail = new Trail();
  let doing: Doing | undefined;
  let tapped = { t: Number.NEGATIVE_INFINITY, x: 0, y: 0 };
  /** A drag that began on a link has just ended, and the browser is about to take it for a click. */
  let dragged = false;

  const stepsIn = (dy: number): number => dy / (camera.screen.height * DRAG);
  const place = (e: MouseEvent): Point => {
    const box = host.getBoundingClientRect();
    return { x: e.clientX - box.left - host.clientLeft, y: e.clientY - box.top - host.clientTop };
  };
  const spanOf = ([one, other]: readonly [number, number]): Span => {
    const [a, b] = [down.get(one)!, down.get(other)!];
    const d = Math.max(CLOSEST, Math.hypot(a.x - b.x, a.y - b.y));
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d };
  };
  const capture = (id: number): void => {
    try {
      host.setPointerCapture(id);
    } catch {
      // a pointer made up by a script cannot be captured
    }
  };

  const pinch = (t: number): void => {
    const ids = [...down.keys()].slice(0, 2) as unknown as readonly [number, number];
    const last = spanOf(ids);
    trail.begin(t, last.x, last.y, Math.log(last.d));
    doing = { kind: 'pinch', ids, last };
  };

  /** One finger has set off. What it means by it depends on what it is on and where it goes. */
  const setOff = (id: number, from: Point, to: Point, t: number, body: Body | undefined): void => {
    const { type } = down.get(id)!;
    const upright = Math.abs(to.y - from.y) > Math.abs(to.x - from.x) * 0.8;
    const held = hands ? grip.hold(body, from) : undefined;
    const rested = doing?.kind === 'wait' && t - doing.since > RESTED;
    capture(id);
    trail.begin(t, to.x, to.y);
    if (body && (held === 'handle' || (held && (type === 'mouse' || !upright || rested)))) {
      host.style.cursor = 'grabbing';
      grip.grab(body, from);
      grip.drag(body, from, to);
      doing = { kind: 'hand', id, body, last: to };
    } else if (upright ? time : depth) doing = { kind: upright ? 'time' : 'pan', id };
    else doing = { kind: 'spent' };
  };

  const press = (e: PointerEvent): void => {
    dragged = false;
    const target = e.target as Element;
    if (e.button !== 0 || target.closest(OWN)) return;
    // the first of its kind: if others are thought to be down, they were lifted where nobody heard of it
    if (e.isPrimary)
      for (const [id, { type }] of down) if (type === e.pointerType) lift(id, e.timeStamp, false);
    const at = place(e);
    const theirs = target.closest(THEIRS) !== null && target !== host;
    down.set(e.pointerId, { ...at, type: e.pointerType });
    stage.pointer = at;
    if (!theirs) capture(e.pointerId);
    // whatever is on its way stops under the finger
    const flew = clock.moving;
    const caught = flew || camera.moving;
    clock.stop();
    camera.stop();
    stage.touched = true;
    if (down.size === 2 && depth) {
      if (doing?.kind === 'hand') grip.release(doing.body, doing.last);
      pinch(e.timeStamp);
    } else if (down.size === 1) {
      const id = e.pointerId;
      trail.begin(e.timeStamp, at.x, at.y);
      // time that is caught as it flies past is in the hand already
      if (flew && time) doing = { kind: 'time', id };
      else {
        const body = stage.at(at.x, at.y);
        doing = { kind: 'wait', id, body, from: at, since: e.timeStamp, theirs, caught };
      }
    }
  };

  const move = (e: PointerEvent): void => {
    const at = place(e);
    const { pointerId: id, timeStamp: t, pointerType: type } = e;
    const before = down.get(id);
    stage.pointer = at;
    if (!before) {
      if (type !== 'touch') point(at);
      return;
    }
    // its button was let go somewhere else
    if (type === 'mouse' && e.buttons === 0) {
      lift(id, t, false);
      return;
    }
    down.set(id, { ...at, type });
    switch (doing?.kind) {
      case 'wait':
        if (id !== doing.id || Math.hypot(at.x - doing.from.x, at.y - doing.from.y) < SLOP) return;
        dragged = doing.theirs;
        setOff(id, doing.from, at, t, doing.body);
        break;
      case 'left':
        if (id !== doing.id || Math.hypot(at.x - doing.from.x, at.y - doing.from.y) < LEFT) return;
        setOff(id, doing.from, at, t, undefined);
        break;
      case 'time':
        if (id !== doing.id) return;
        // down is towards the reader, and brings an older age to the top
        clock.step(stepsIn(at.y - before.y));
        trail.add(t, at.x, at.y);
        break;
      case 'pan':
        if (id !== doing.id) return;
        camera.pan(at.x - before.x, 0);
        trail.add(t, at.x, at.y);
        break;
      case 'hand':
        if (id !== doing.id) return;
        grip.drag(doing.body, doing.last, at);
        doing.last = at;
        trail.add(t, at.x, at.y);
        break;
      case 'pinch': {
        if (!doing.ids.includes(id)) return;
        const now = spanOf(doing.ids);
        camera.pan(now.x - doing.last.x, now.y - doing.last.y, true);
        camera.zoom(now.d / doing.last.d, now.x, now.y);
        doing.last = now;
        trail.add(t, now.x, now.y, Math.log(now.d));
        break;
      }
      default:
        return;
    }
    stage.wake();
  };

  /** A finger is gone. It throws what it had only if it was lifted: one that was taken away meant nothing by it. */
  const lift = (id: number, t: number, lifted: boolean): void => {
    const at = down.get(id);
    if (!at) return;
    down.delete(id);
    const was = doing;
    const others = [...down.keys()];
    const v = lifted && !stage.still ? trail.speed(t) : { x: 0, y: 0, z: 0 };
    if (was?.kind === 'pinch') {
      if (!was.ids.includes(id)) return;
      if (others.length > 1) pinch(t);
      else {
        camera.glide(v.x * 0.6, v.y * 0.6, v.z * 0.8, was.last.x, was.last.y);
        doing = { kind: 'left', id: others[0]!, from: down.get(others[0]!)! };
      }
    } else if (was && 'id' in was && was.id === id) {
      if (was.kind === 'time') clock.glide(stepsIn(v.y));
      else if (was.kind === 'pan') camera.glide(v.x, 0);
      else if (was.kind === 'hand') grip.release(was.body, was.last, v);
      else if (was.kind === 'wait' && lifted && !was.caught && !was.theirs) touch(at, was.body, t);
      doing = { kind: 'spent' };
    }
    // a mouse is still there when its button is let go, and a finger is not
    if (at.type === 'touch') stage.pointer = down.get(others[0]!);
    if (down.size > 0) return;
    doing = undefined;
    stage.touched = false;
    if (at.type !== 'touch') point(at);
  };

  /** A touch chooses, or does what the thing itself does with a touch. A second one goes in. */
  const touch = (at: Point, body: Body | undefined, t: number): void => {
    if (body && hands && grip.hold(body, at) && grip.tap(body, at)) {
      tapped = { t: Number.NEGATIVE_INFINITY, x: 0, y: 0 };
      onTouch(body);
      return;
    }
    const again = t - tapped.t < DOUBLE && Math.hypot(at.x - tapped.x, at.y - tapped.y) < 28;
    tapped = { t: again ? Number.NEGATIVE_INFINITY : t, x: at.x, y: at.y };
    if (!again || !depth) onTouch(body);
    else if (body && body.frame.px < fitOf(body.facts, camera.screen) * 0.7) stage.go(body.path);
    else if (stage.still) camera.zoom(3.2, at.x, at.y);
    else camera.glide(0, 0, 3.6, at.x, at.y);
  };

  const point = (at: Point): void => {
    const body = stage.at(at.x, at.y);
    stage.pointed = body?.path;
    host.style.cursor = hands && grip.hold(body, at) ? 'grab' : body && body.depth > 0 ? 'pointer' : '';
  };
  const leave = (): void => {
    if (down.size > 0) return;
    stage.pointed = undefined;
    stage.pointer = undefined;
  };

  // ------------------------------------------------------------------------------------- a page that scrolls round it

  /** Whether the page must not take what a finger does now for itself. */
  const wanted = (): boolean =>
    doing?.kind === 'pinch' ||
    doing?.kind === 'hand' ||
    doing?.kind === 'pan' ||
    (doing?.kind === 'wait' && hands && grip.hold(doing.body, doing.from) === 'handle');
  const keep = (e: TouchEvent): void => {
    if (e.cancelable && wanted()) e.preventDefault();
  };
  // the browser says of a finger that it is a pointer first, and that it is a touch after that
  const beside: readonly Ear[] = time
    ? []
    : [
        ['touchstart', keep, { passive: false }],
        ['touchmove', keep, { passive: false }],
      ];

  const ears: readonly Ear[] = [
    ['pointerdown', press],
    ['pointermove', move],
    ['pointerup', (e: PointerEvent) => lift(e.pointerId, e.timeStamp, true)],
    ['pointercancel', (e: PointerEvent) => lift(e.pointerId, e.timeStamp, false)],
    ['pointerleave', leave],
    [
      'click',
      (e: MouseEvent) => {
        if (!dragged || e.detail === 0) return;
        dragged = false;
        e.preventDefault();
        e.stopPropagation();
      },
      { capture: true },
    ],
    // a link under a mouse would be carried off by the browser
    ['dragstart', (e: Event) => e.preventDefault()],
    ...beside,
  ];
  return { ears, pressed: () => down.size > 0 };
}

/** What the page has put on the stage and wants to itself. Everything a finger does there is left to it. */
export const OWN = 'input, textarea, select, [contenteditable], [data-own]';
/** What a touch is meant for, but not a drag. */
const THEIRS = 'a, button, summary, label, [role="button"]';
