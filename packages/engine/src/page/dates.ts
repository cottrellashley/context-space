import { DAYS, later, type Moment } from '@hkp/contract';
import { clamp, mix } from '../maths.ts';
import type { Ground } from './ground.ts';
import type { Left, Shown } from './plates.ts';

/** How long it takes until a drawing has run in over the one before it, in seconds. */
const TAKES = 0.6;

/**
 * Says which date of the ground is shown. However fast time goes by, what stands on the ground is drawn anew only once or
 * twice a second. In between, the next drawing runs in over the last one, each thing at a moment of its own. So a city that
 * grows by a century in a second costs no more than a field. And whatever date somebody jumps to, there is never a cut.
 *
 * When time stands still, exactly the date that was asked for is shown, however it was reached.
 */
export class Dates {
  readonly #make: (when: Moment) => Ground;
  #ground: Ground | undefined;
  /** What runs in over it, and since when. */
  #next: { readonly ground: Ground; readonly began: number } | undefined;
  /** What is being made ready, and since when. */
  #soon: { readonly ground: Ground; readonly began: number } | undefined;
  #ready = false;
  /** How long it takes to make one ready, going by the last few. */
  #making = 0.1;

  /** `make` says what stands on the ground at a date. */
  constructor(make: (when: Moment) => Ground) {
    this.#make = make;
  }

  /** What to show at a moment. `pace` is how many years go by in a second, and `clock` counts seconds. */
  at(when: Moment, pace: number, clock: number): Shown {
    this.#ground ??= this.#make(when);
    if (this.#next && clock - this.#next.began >= TAKES) {
      this.#ground = this.#next.ground;
      this.#next = undefined;
    }
    if (!this.#next && this.#soon && this.#ready) {
      this.#next = { ground: this.#soon.ground, began: clock };
      this.#soon = undefined;
    }
    if (!this.#soon) {
      // half of it has run in when time gets there
      const wait = this.#next ? Math.max(this.#making, this.#next.began + TAKES - clock) : this.#making;
      const goal = pace === 0 ? when : onStep(later(when, pace * (wait + TAKES / 2)), pace);
      if (!(this.#next?.ground ?? this.#ground).isFor(goal)) {
        this.#soon = { ground: this.#make(goal), began: clock };
        this.#ready = false;
      }
    }
    const next = this.#next && {
      ground: this.#next.ground,
      much: clamp((clock - this.#next.began) / TAKES, 0, 1),
    };
    return { ground: this.#ground, next, soon: this.#soon?.ground };
  }

  /** Called after each picture, with what is still missing. */
  told({ soon, differs }: Left, clock: number): void {
    if (!this.#soon) return;
    if (!differs) {
      // nobody would see a change here, so there is nothing to wait for
      if (this.#next) this.#next = { ...this.#next, ground: this.#soon.ground };
      else this.#ground = this.#soon.ground;
      this.#soon = undefined;
    } else if (soon === 0 && !this.#ready) {
      this.#ready = true;
      this.#making = mix(this.#making, clamp(clock - this.#soon.began, 0.02, 1), 0.3);
    }
  }

  /** Whether something is still on its way. */
  get busy(): boolean {
    return !!(this.#next || this.#soon);
  }
}

/** While time goes by, only every so many days are drawn. So whoever goes back and forth meets the same drawings again. */
const onStep = (when: Moment, pace: number): Moment => {
  const step = 2 ** Math.round(Math.log2((Math.abs(pace) * DAYS * TAKES) / 4));
  return step < 1 ? when : { day: Math.round(when.day / step) * step, second: 0 };
};
