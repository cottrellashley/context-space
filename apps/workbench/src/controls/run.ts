import type { Clock, Tempo } from '@hkp/engine';

/** Whoever draws the pictures, as far as a control has to know. */
export interface Drawn {
  readonly clock: Clock;
  /** The reader has asked for less motion. */
  readonly still: boolean;
  touched: boolean;
  wake(): void;
}

/** From one end of time to the other in so many seconds. */
const WHOLE = 24;
/** How long each moment is held for a reader who has asked for less motion, in milliseconds. */
const HOLD = 1800;
/** Nearer to a moment than this, in steps of time, it has been reached. */
const THERE = 0.02;

/**
 * Time that runs by itself towards today, until it gets there or is stopped. For a reader who has asked for less motion it
 * goes from one mark to the next, and stays a while at each.
 */
export class Run {
  #drawn: Drawn | undefined;
  #tempo: Tempo | undefined;
  #going = false;
  /** It was asked to run when it was at the end already, and is on its way back to the beginning. */
  #returning = false;
  #timer = 0;

  /** Another clock, and the time it goes through. */
  hold(drawn: Drawn, tempo: Tempo): void {
    this.stop();
    this.#drawn = drawn;
    this.#tempo = tempo;
  }

  /** Whether time is running. It is asked at every picture, and once it is back at the beginning it goes on from there. */
  look(): boolean {
    const { clock } = this.#drawn!;
    if (this.#returning && !clock.moving) {
      this.#returning = false;
      // unless somebody has stopped it on the way back
      if (clock.ago >= this.#tempo!.last) this.#go();
    }
    if (!clock.moving && !this.#timer) this.#going = false;
    return this.#going;
  }

  /** Let it run, or stop it. */
  turn(): void {
    const drawn = this.#drawn;
    const tempo = this.#tempo;
    if (!drawn || !tempo) return;
    const { clock, still } = drawn;
    if (this.#going) this.stop();
    else if (tempo.stepAt(clock.ago) > THERE) this.#go();
    else {
      this.#going = true;
      this.#returning = true;
      if (still) clock.set(tempo.last);
      else clock.travel(tempo.last, 1.4);
    }
    drawn.wake();
  }

  /** Go to today in so many seconds, slowly at first and slowly at the last, when there is most to be seen. */
  sweep(seconds: number): void {
    this.#going = true;
    this.#drawn!.clock.travel(this.#tempo!.first, seconds);
    this.#drawn!.wake();
  }

  stop(): void {
    this.#going = false;
    this.#returning = false;
    clearTimeout(this.#timer);
    this.#timer = 0;
    this.#drawn?.clock.stop();
  }

  #go(): void {
    const { clock, still } = this.#drawn!;
    const { first, last, stepAt } = this.#tempo!;
    this.#going = true;
    if (still) this.#next();
    else clock.play(-stepAt(last) / WHOLE, first);
  }

  /** From one mark to the next, with time to look at each. */
  #next(): void {
    const drawn = this.#drawn!;
    const { stops, stepAt } = this.#tempo!;
    const here = stepAt(drawn.clock.ago);
    const next = stops.findLast((stop) => stepAt(stop) < here - THERE);
    this.#timer = 0;
    if (next === undefined) return;
    this.#timer = window.setTimeout(() => {
      drawn.clock.set(next);
      this.#next();
      drawn.wake();
    }, HOLD);
  }
}
