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

/**
 * How fast one thing would like time to go. `idle` is for when nothing in particular happens to it. A stretch slows
 * time down to its own speed, and it is felt from far off: time comes in to it by equal shares of what is left, as the
 * eye comes in to a place. So nothing is ever run past, and nothing makes the clock jump.
 */
export function wanted(ago: number, idle: Speed, spans: readonly Span[], ease = 0.75): Speed {
  // a soft least, so that the speed has no corner in it
  let sum = 1 / idle ** 8;
  for (const s of spans) {
    const off = ago > s.from ? ago - s.from : ago < s.to ? s.to - ago : 0;
    const rush = ago < s.to ? (s.after ?? s.ease ?? ease) : (s.ease ?? ease);
    const here = s.speed + rush * off;
    sum += 1 / here ** 8;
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

const STEP = 0.09;
/** The moments that a line of time is measured at: closer and closer together towards today, and round every edge. */
const base = (() => {
  const out: number[] = [];
  for (let x = Math.asinh(-5e12 * 50); x < Math.asinh(1.4e10 * 50); x += STEP) out.push(Math.sinh(x) / 50);
  return out;
})();

/**
 * A line of time on which every centimetre is a second of watching. It is the speed added up, so the line and the clock
 * can not disagree: where time goes slowly the years lie far apart.
 */
export class Line {
  #at: readonly number[] = base;
  #sum = new Float64Array(0);
  #edges = '';
  #more: readonly number[] = [];

  /**
   * `first` is the youngest moment and `last` the oldest that can be reached. The speed is measured closely round every
   * edge, and once at each of the moments in `more`.
   */
  set(
    speed: (ago: number) => Speed,
    edges: readonly number[],
    first: number,
    last: number,
    more: readonly number[] = [],
  ): void {
    const key = `${first} ${last} ${edges.join()}`;
    if (key !== this.#edges || more !== this.#more) {
      [this.#edges, this.#more] = [key, more];
      const all = new Set([...base, ...more].filter((x) => x > first && x < last));
      for (const e of [first, last, ...edges]) {
        if (e < first || e > last) continue;
        all.add(e);
        for (let k = 0; k < 14; k++)
          for (const s of [-1, 1]) {
            const x = e + s * Math.max(1e-7, Math.abs(e)) * 0.5 ** k;
            if (x > first && x < last) all.add(x);
          }
      }
      this.#at = [...all].sort((a, b) => a - b);
      this.#sum = new Float64Array(this.#at.length);
    }
    let old = speed(this.#at[0]!);
    for (let i = 1; i < this.#at.length; i++) {
      const v = speed(this.#at[i]!);
      // the speed goes evenly from one to the other
      const k = v / old;
      const d = this.#at[i]! - this.#at[i - 1]!;
      this.#sum[i] = this.#sum[i - 1]! + (Math.abs(k - 1) < 1e-4 ? d / v : (d * Math.log(k)) / (v - old));
      old = v;
    }
  }
  #find(list: ArrayLike<number>, x: number): number {
    let [a, b] = [0, list.length - 1];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (list[m]! <= x) a = m;
      else b = m;
    }
    return a;
  }
  /** Seconds of watching between a moment and the youngest. */
  seconds(ago: number): number {
    const i = this.#find(this.#at, ago);
    const u = (ago - this.#at[i]!) / (this.#at[i + 1]! - this.#at[i]!);
    return this.#sum[i]! + clamp(u) * (this.#sum[i + 1]! - this.#sum[i]!);
  }
  ago(seconds: number): number {
    const i = this.#find(this.#sum, seconds);
    const u = (seconds - this.#sum[i]!) / (this.#sum[i + 1]! - this.#sum[i]! || 1);
    return this.#at[i]! + clamp(u) * (this.#at[i + 1]! - this.#at[i]!);
  }
}
