import { clamp } from '../math/scalar.ts';
import type { Stage } from '../stage/stage.ts';
import type { ControlOptions } from './controls.ts';
import type { Ear } from './listen.ts';

/** So many pixels of a wheel are one step of time. */
const WHEEL = 240;
/** How much larger one pixel of a wheel makes things, as a power of e. */
const ZOOM = 0.0085;
/** A wheel is at rest when it has said nothing for this long, in milliseconds. */
const REST = 140;
/** One turn of a wheel that clicks is at least so many pixels. A pad seldom sends as many at once. */
const CLICK = 90;

/**
 * A wheel and a pad. Up and down is time, sideways moves across, and with a key held, or two fingers on a pad, it goes in
 * and out. A pad says every few milliseconds how far the fingers have gone, and is followed exactly. A wheel with clicks
 * says it all at once, and is gone after quickly and smoothly.
 */
export function wheel(
  stage: Stage,
  options: Required<ControlOptions>,
  /** Whether a finger is on the glass. */
  pressed: () => boolean,
): { readonly ears: readonly Ear[]; end(): void } {
  const { host, clock, camera } = stage;
  const { time, depth } = options;
  let resting = 0;
  /** When a pad was last heard, because one that is thrown sends large steps too. */
  let flowed = Number.NEGATIVE_INFINITY;

  /** It is being turned, and it says nothing when it stops. */
  const turning = (): void => {
    stage.touched = true;
    clearTimeout(resting);
    resting = window.setTimeout(() => {
      stage.touched = false;
    }, REST);
  };
  const place = (e: { clientX: number; clientY: number }): [number, number] => {
    const box = host.getBoundingClientRect();
    return [e.clientX - box.left - host.clientLeft, e.clientY - box.top - host.clientTop];
  };

  const roll = (e: WheelEvent): void => {
    const unit = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? camera.screen.height : 1;
    const dx = e.deltaX * unit;
    const dy = e.deltaY * unit;
    const click =
      !stage.still &&
      (e.deltaMode === 1 || (Math.max(Math.abs(dx), Math.abs(dy)) >= CLICK && e.timeStamp - flowed > 50));
    if (!click) flowed = e.timeStamp;
    if (e.ctrlKey || e.metaKey) {
      if (!depth) return;
      const by = Math.exp(-clamp(dy, -60, 60) * ZOOM);
      if (click) camera.nudge(by, ...place(e));
      else camera.zoom(by, ...place(e));
    } else {
      // a page that scrolls has the wheel to itself
      if (!time) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.2) {
        if (click) clock.nudge(dy / WHEEL);
        else clock.step(dy / WHEEL);
      } else if (!depth) return;
      else if (click) camera.nudge(1, ...place(e), -dx);
      else camera.pan(-dx, 0);
    }
    e.preventDefault();
    turning();
  };

  /** Safari has gestures of its own for two fingers on a pad, and would make the whole page larger with them. */
  let scale = 1;
  const spread = (e: Event & { scale: number; clientX: number; clientY: number }): void => {
    e.preventDefault();
    // on a touch screen the fingers have been heard already
    if (e.type === 'gesturechange' && !pressed()) {
      camera.zoom(e.scale / scale, ...place(e));
      turning();
    }
    scale = e.type === 'gesturechange' ? e.scale : 1;
  };
  const pad: readonly Ear[] = depth
    ? ['gesturestart', 'gesturechange', 'gestureend'].map(
        (name) => [name, spread, { passive: false }] as const,
      )
    : [];

  return {
    ears: [['wheel', roll, { passive: false }], ...pad],
    end: () => clearTimeout(resting),
  };
}
