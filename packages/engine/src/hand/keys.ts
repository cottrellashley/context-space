import type { Stage } from '../stage/stage.ts';
import type { Body } from '../world/world.ts';
import type { ControlOptions } from './controls.ts';
import { OWN } from './fingers.ts';
import type { Grip } from './grip.ts';
import type { Ear } from './listen.ts';

type Way = 'left' | 'right' | 'up' | 'down' | 'enter';
const WAYS: Readonly<Record<string, Way>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  Enter: 'enter',
};

/**
 * The keyboard. Up and down is time, and so are the two page keys, which go from one stop to the next. Left and right go
 * from thing to thing, enter goes in to the one that is chosen and escape comes out. Plus and minus go closer and
 * further.
 *
 * With shift held, an arrow or enter is for the thing itself, so that what can be dragged can be moved without a hand. So
 * it is without shift where the key has nothing else to do, as in a figure with one thing in it.
 */
export function keys(stage: Stage, grip: Grip, options: Required<ControlOptions>): readonly Ear[] {
  const { host, clock, camera } = stage;
  const { time, depth, hands } = options;

  const walk = (steps: number): boolean => {
    if (time) {
      if (stage.still) clock.step(steps);
      else clock.nudge(steps);
    }
    return time;
  };
  const stop = (way: 1 | -1): boolean => {
    if (!time) return false;
    const { pace } = clock;
    // from where it is going, so that two presses go two stops on
    const here = pace.stepAt(clock.goal);
    const list = way > 0 ? pace.stops : [...pace.stops].reverse();
    const next = list.find((s) => (pace.stepAt(s) - here) * way > 0.02);
    if (next === undefined) return false;
    if (stage.still) clock.set(next);
    else clock.travel(next, 0.9);
    return true;
  };
  const closer = (by: number): boolean => {
    if (depth) {
      if (stage.still) camera.zoom(by);
      else camera.nudge(by);
    }
    return depth;
  };
  const next = (way: 1 | -1): boolean => {
    const list = stage.bodies.filter((b) => b.view.presence > 0.5 && b.strength > 0.5 && b.frame.px > 12);
    if (list.length < 2) return false;
    const i = list.findIndex((b) => b.path === stage.chosen);
    stage.chosen = list[i < 0 && way < 0 ? list.length - 1 : (i + way + list.length) % list.length]!.path;
    return true;
  };
  const enter = (): boolean => depth && stage.chosen !== undefined && stage.go(stage.chosen);
  const out = (): boolean => {
    if (!depth) return false;
    const { whole } = camera.goal;
    return whole ? stage.go(whole.path) : !camera.home && stage.go(camera.goal.path);
  };
  /** What the key does to a thing: to the one that is chosen, or to the one the reader is at. */
  const handle = (way: Way): boolean => {
    if (!hands) return false;
    const find = (is: (b: Body) => boolean): Body | undefined => stage.bodies.find(is);
    const body = find((b) => b.path === stage.chosen) ?? find((b) => b.node === camera.held);
    return body !== undefined && grip.key(body, way);
  };

  const acts: Readonly<Record<string, (held: boolean) => boolean>> = {
    // a key that is held down says so thirty times a second
    ArrowDown: (held) => walk(held ? 0.08 : 0.25),
    ArrowUp: (held) => walk(held ? -0.08 : -0.25),
    PageDown: () => stop(1),
    PageUp: () => stop(-1),
    ArrowRight: () => next(1),
    ArrowLeft: () => next(-1),
    '+': (held) => closer(held ? 1.12 : 1.6),
    '=': (held) => closer(held ? 1.12 : 1.6),
    '-': (held) => closer(1 / (held ? 1.12 : 1.6)),
    Enter: enter,
    Escape: out,
  };

  const press = (e: KeyboardEvent): void => {
    const target = e.target as Element;
    if (e.altKey || e.ctrlKey || e.metaKey || e.defaultPrevented || target.closest(OWN)) return;
    // on a link or a button, enter is for that
    if (target !== host && e.key === 'Enter') return;
    const way = WAYS[e.key];
    const done =
      (e.shiftKey && way ? handle(way) : acts[e.key]?.(e.repeat)) || (way !== undefined && handle(way));
    if (!done) return;
    e.preventDefault();
    stage.wake();
  };
  return [['keydown', press]];
}
