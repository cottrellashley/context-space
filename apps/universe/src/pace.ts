import { clamp } from '@hkp/engine';

/** Years before today that pass in a second, and which way they go: older is larger, and the clock runs down. */
export type Speed = number;

/** A stretch of time in which something happens, and the speed at which it can be watched. */
export interface Span {
  readonly from: number;
  readonly to: number;
  readonly speed: Speed;
  /** How sharply time comes in to it. A stretch that is one of many wants more than the rest. */
  readonly ease?: number;
  /** The same on the way out of it, if that is different, as it is for something that is over in a moment. */
  readonly after?: number;
}
/** Something in view that has a wish about the speed of time, and how much of the view it has, from 0 to 1. */
export interface Wish {
  readonly share: number;
  readonly speed: Speed;
}

/** To the power of 8, which is asked for a million times while somebody zooms. */
const eighth = (x: number): number => {
  const square = x * x;
  const fourth = square * square;
  return fourth * fourth;
};
/**
 * How fast one thing would like time to go. `idle` is for when nothing in particular happens to it. A stretch slows
 * time down to its own speed, and it is felt from far off: time comes in to it by equal shares of what is left, as the
 * eye comes in to a place. So nothing is ever run past, and nothing makes the clock jump.
 */
export function wanted(ago: number, idle: Speed, spans: readonly Span[], ease = 0.75): Speed {
  // a soft least, so that the speed has no corner in it
  let sum = 1 / eighth(idle);
  for (const s of spans) {
    const off = ago > s.from ? ago - s.from : ago < s.to ? s.to - ago : 0;
    const rush = ago < s.to ? (s.after ?? s.ease ?? ease) : (s.ease ?? ease);
    const here = s.speed + rush * off;
    sum += 1 / eighth(here);
  }
  return sum ** -0.125;
}

/** From the widest thing in view to the closest. Each takes over the clock as far as it fills the view. */
export function together(wishes: readonly Wish[]): Speed {
  let v = Math.log(1e8);
  for (const w of wishes) v += (Math.log(w.speed) - v) * clamp(w.share);
  return Math.exp(v);
}

const SUN = 1.32712e20;
export const YEAR = 3.15576e7;
/** A tenth of the time that something takes to go round, as far out as the eye is looking. It holds for planets round
 * the Sun and for stars round a black hole, and only the mass is different. */
export function round(suns: number, metres: number): Speed {
  return (2 * Math.PI * Math.sqrt((metres * 0.16) ** 3 / (SUN * suns))) / YEAR / 6;
}

/** How far apart the moments are at which the line is measured, in seconds of watching. */
const STEP = 0.08;
/** The moments that have been measured one way from where the line was first looked at, and the seconds to each. */
interface Side {
  readonly ago: number[];
  readonly sum: number[];
}

/**
 * A line of time on which every centimetre is a second of watching. It is the speed added up, so the line and the clock
 * can not disagree: where time goes slowly the years lie far apart.
 *
 * It is measured from where somebody looks at it, and only as far as they look, so it costs little to have another one in
 * every frame. Whatever is slow is felt from far off, so steps that all take as long to watch cannot go past anything.
 */
export class Line {
  #speed: (ago: number) => Speed = () => 1;
  #first = 0;
  #last = 0;
  #sides: { readonly old: Side; readonly young: Side } | undefined;

  /** `first` is the youngest moment and `last` the oldest that can be reached. */
  set(speed: (ago: number) => Speed, first: number, last: number): void {
    [this.#speed, this.#first, this.#last, this.#sides] = [speed, first, last, undefined];
  }
  #from(ago: number): { readonly old: Side; readonly young: Side } {
    this.#sides ??= { old: { ago: [ago], sum: [0] }, young: { ago: [ago], sum: [0] } };
    return this.#sides;
  }
  /** Measures on from the last moment of one side, until somebody has what they want or there is no more. */
  #on(side: Side, way: 1 | -1, enough: (ago: number, sum: number) => boolean): void {
    const end = way > 0 ? this.#last : this.#first;
    let [ago, sum] = [side.ago.at(-1)!, side.sum.at(-1)!];
    let old = this.#speed(ago);
    while (ago !== end && !enough(ago, sum)) {
      const next = way > 0 ? Math.min(end, ago + old * STEP) : Math.max(end, ago - old * STEP);
      const v = this.#speed(next);
      // the speed goes evenly from one to the other
      const k = v / old;
      sum += Math.abs(k - 1) < 1e-4 ? (next - ago) / v : ((next - ago) * Math.log(k)) / (v - old);
      side.ago.push(next);
      side.sum.push(sum);
      [ago, old] = [next, v];
    }
  }
  /** Reads off one list where the other has a value. Both go up, or both go down. */
  #read(from: readonly number[], to: readonly number[], x: number, way: 1 | -1): number {
    let [a, b] = [0, from.length - 1];
    if (!b) return to[0]!;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (from[m]! * way <= x * way) a = m;
      else b = m;
    }
    return to[a]! + clamp((x - from[a]!) / (from[b]! - from[a]!)) * (to[b]! - to[a]!);
  }
  /** Seconds of watching between a moment and the one that was asked for first. The past is more. */
  seconds(ago: number): number {
    const at = clamp(ago, this.#first, this.#last);
    const { old, young } = this.#from(at);
    const [side, way] = at >= old.ago[0]! ? ([old, 1] as const) : ([young, -1] as const);
    this.#on(side, way, (a) => a * way >= at * way);
    return this.#read(side.ago, side.sum, at, way);
  }
  ago(seconds: number): number {
    const { old, young } = this.#from(this.#first);
    const [side, way] = seconds >= 0 ? ([old, 1] as const) : ([young, -1] as const);
    this.#on(side, way, (_, sum) => sum * way >= seconds * way);
    return this.#read(side.sum, side.ago, seconds, way);
  }
}
