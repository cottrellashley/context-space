import { POINT } from '../draw/draw-body.ts';
import { clamp } from '../math/scalar.ts';
import type { Body } from '../world/world.ts';

/** So many of the last times of one thing are looked at together, and with fewer than so many nothing is said. */
const MANY = 32;
const FEW = 8;
/** So many of the last times of all things, to find out how many times longer than the script a drawing takes in all. */
const ALL = 200;
/** The bounds of that. */
const LEAST = 2;
const MOST = 10;
/** About what it takes to show a print, in milliseconds, and what each screen of its pixels takes to be wiped and copied. */
const SHOWING = 0.05;
const SCREEN = 3;

/**
 * How long something usually takes, in milliseconds. The clock of a browser goes in steps, of a whole millisecond in some,
 * so a single short time says nothing. The average of many of them is right all the same.
 */
class Usual {
  ms = 0;
  count = 0;
  readonly #many: number;

  constructor(many: number) {
    this.#many = many;
  }

  /** Take note of a time, on a clock that goes in steps of so many milliseconds. */
  add(ms: number, step: number): void {
    this.count++;
    // A browser can put off work and do it in the middle of something else. A time that is much longer than the others is
    // one of those, and only if it goes on like that will it be believed.
    const most = this.count > FEW ? Math.max(3 * this.ms + 0.1, step) : ms;
    this.ms += (Math.min(ms, most) - this.ms) / Math.min(this.count, this.#many);
  }
}

/** How long it takes on this device to draw each kind of thing. */
export class Costs {
  readonly #of = new WeakMap<object, Usual>();
  readonly #script = new Usual(ALL);
  readonly #whole = new Usual(ALL);
  /** The least that there has ever been between two times. */
  #step = Number.POSITIVE_INFINITY;

  /**
   * A thing was drawn, and its script took so long. Where the browser does the work of its lines and tones there and then,
   * it is known how long it took on the whole.
   */
  drew({ form }: Body, script: number, whole?: number): void {
    if (!form) return;
    const usual = this.#of.get(form) ?? new Usual(MANY);
    this.#of.set(form, usual);
    if (script > 0) this.#step = Math.min(this.#step, script);
    usual.add(script, this.#step);
    if (whole === undefined) return;
    this.#script.add(script, this.#step);
    this.#whole.add(whole, this.#step);
  }

  /**
   * How much longer it takes to draw a thing than to show a print of it that has so many `screens` of pixels, in
   * milliseconds. Nothing, if a print is of no use, and without end, as long as it is not known. What is drawn straight
   * already needs a little more for a print, or a thing that takes about as long either way would go back and forth.
   */
  extra({ form, view }: Body, screens: number, isBare: boolean): number {
    if (!form || view.px < POINT) return 0;
    const usual = this.#of.get(form);
    if (!usual || usual.count < FEW) return Number.POSITIVE_INFINITY;
    // on most phones another part of them does the work that is not script, and the page is not told how long that takes
    const times = clamp(this.#whole.ms / Math.max(this.#script.ms, 1e-3), LEAST, MOST);
    return Math.max(0, usual.ms * times - (SHOWING + SCREEN * screens) * (isBare ? 1.3 : 1));
  }
}
