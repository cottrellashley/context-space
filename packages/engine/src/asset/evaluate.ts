import { ease } from '../math/scalar.ts';
import type { Ago } from '../time/ago.ts';
import { type Curve, curve, steady, type Value } from '../time/curve.ts';
import type { Tempo } from '../time/tempo.ts';
import type { AnyFacts, Form, Life, State, Values } from './types.ts';

/** The three ways a thing can change, in the order they are looked through. */
export const AXES = ['time', 'scale', 'complexity'] as const;
export type Axis = (typeof AXES)[number];

/** Heights on the screen are told apart by how many times taller one is than another, so scale runs by powers. */
const along = (axis: Axis, at: number): number => (axis === 'scale' ? Math.log(Math.max(at, 1e-3)) : at);

interface Driven {
  readonly name: string;
  readonly axis: Axis | undefined;
  readonly line: Curve<Value>;
}

const compiled = new WeakMap<AnyFacts, readonly Driven[]>();

/** Every value of an asset as a curve along the axis that drives it. Worked out once for each asset. */
export function curvesOf(facts: AnyFacts): readonly Driven[] {
  const known = compiled.get(facts);
  if (known) return known;
  const made = Object.entries(facts.values as Values).map(([name, value]): Driven => {
    for (const axis of AXES) {
      const states = (facts.changes?.[axis] ?? []) as readonly State[];
      const keys = states.flatMap((s) => {
        const set = s.set[name];
        return set === undefined ? [] : [{ at: along(axis, s.at), value: set }];
      });
      if (keys.length > 0) return { name, axis, line: curve<Value>(keys, facts.changes?.between?.[name]) };
    }
    return { name, axis: undefined, line: steady(value) };
  });
  compiled.set(facts, made);
  return made;
}

/** A stretch of time: the picture stands for all of it, and not for one instant. */
export type Span = readonly [younger: Ago, older: Ago];

/** Every value of an asset over a stretch of time, at a height on the screen, at a place along complexity. */
export function valuesOf(facts: AnyFacts, span: Span, px: number, complexity: number): Values {
  const now: Record<string, Value> = {};
  for (const { name, axis, line } of curvesOf(facts)) {
    now[name] =
      axis === 'time'
        ? line.over(span[0], span[1])
        : line.at(axis === 'scale' ? along(axis, px) : complexity);
  }
  return now;
}

/** The last state along an axis that has been reached: what a caption would speak of. */
export function stateOf(facts: AnyFacts, axis: Axis, at: number): State | undefined {
  const states = [...((facts.changes?.[axis] ?? []) as readonly State[])];
  if (axis === 'time') {
    // time runs from old to young, so the state that has been reached is the youngest one that is not younger than now
    return states.sort((a, b) => a.at - b.at).find((s) => s.at >= at) ?? states.at(-1);
  }
  return states.sort((a, b) => b.at - a.at).find((s) => s.at <= at) ?? states.at(-1);
}

/** How many steps a thing takes to come or go, at the least. Quicker than this and the eye misses it. */
export const LINGER = 0.12;

/** When it was all there, and when it began to go. */
export function lifeOf(life: Life): { from: Ago; whole: Ago; going: Ago; to: Ago } {
  const to = life.to ?? 0;
  const length = life.from - to;
  return {
    from: life.from,
    whole: Math.max(life.from - (life.rise ?? length / 100), 0),
    going: life.to === undefined ? 0 : to + (life.fall ?? length / 100),
    to,
  };
}

/**
 * How much of a thing there is at a moment, from 0 to 1.
 *
 * It is all there whenever it truly was. Outside that it takes at least `LINGER` steps to go, so that at a pace of a
 * billion years a step nothing blinks out, and from close to it goes in the years it really took. Today and the
 * beginning are kept clean: what is gone does not linger into today.
 */
export function presenceOf(life: Life | 'always', ago: Ago, pace: Tempo): number {
  if (life === 'always') return 1;
  const { from, whole, going, to } = lifeOf(life);
  const here = pace.stepAt(ago);
  let much = 1;
  if (ago > whole) {
    const full = pace.stepAt(whole);
    const none = Math.max(pace.stepAt(from), Math.min(full + LINGER, pace.stepAt(pace.last)));
    much *= 1 - ease(here, full, none);
  }
  if (ago < going) {
    const full = pace.stepAt(going);
    const none = Math.min(pace.stepAt(to), Math.max(full - LINGER, 0));
    much *= ease(here, none, full);
  }
  return much;
}

/** A thing that is no taller than this, in pixels, is not seen to move by itself. */
const SMALL = 6;

/** How many drawings a second a thing needs at a height on the screen, when nothing changes but the seconds. */
export function rateOf(form: Form<any, any, any> | undefined, px: number): number {
  if (!form?.rate || px <= SMALL) return 0;
  return Math.min(typeof form.rate === 'function' ? form.rate(px) : form.rate, 60);
}

/** How tall a thing is at a moment, in metres. */
export function metresOf(facts: AnyFacts, ago: Ago): number | null {
  const size = facts.place.size as AnyFacts['place']['size'];
  if (size === null || typeof size === 'number') return size;
  let line = sizes.get(size);
  if (!line) {
    line = curve(
      size.map(([at, value]) => ({ at, value })),
      'log',
    );
    sizes.set(size, line);
  }
  return line.at(ago);
}

const sizes = new WeakMap<object, Curve>();
