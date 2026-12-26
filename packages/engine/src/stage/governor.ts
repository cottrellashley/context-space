/** So many pictures are looked at together, because one alone says little. */
const MANY = 24;
/** A device is late if its pictures come further apart than this, and keeps up if they come closer than that. In seconds. */
const LATE = 1 / 42;
const IN_TIME = 1 / 50;
/** The fewest pixels there may be, as a share of what the device has in a line, and how much is taken or given at once. */
const FEWEST = 0.5;
const STEP = 0.25;
/** Fewer pixels were of use if the pictures now come in less than this share of the time they took before. */
const OF_USE = 0.88;
/** What was of no use is not tried again before this many times `MANY` pictures have gone by, nor is more after less. */
const LONG = 40;
/** Unless the pictures have come to take this many times as long as they did then. */
const WORSE = 1.25;

/**
 * Keeps a slow device quick by giving it fewer pixels to draw while things move.
 *
 * That is of use only where there are too many pixels. A phone that saves its battery shows thirty pictures a second
 * whatever is on them, and a page can have other things to do. So fewer pixels are tried, and given back if the pictures
 * come no quicker for it. When a device keeps up it is tried now and then whether it can have more again.
 */
export class Governor {
  /** The share of the device's own sharpness that is used while things move, from 0.5 to 1. */
  quality = 1;
  #count = 0;
  #sum = 0;
  /** What has just been changed, until it is known what came of it. */
  #trial: { readonly from: number; readonly took: number } | undefined;
  #wait = 0;
  /** How long the pictures took when fewer pixels were of no use. */
  #useless = 0;

  /** How long it took from one picture to the next while things moved, in seconds. */
  heed(seconds: number): void {
    // a long gap is a page that was put away, and says nothing about the device
    if (seconds > 0.25) return;
    this.#sum += seconds;
    if (++this.#count < MANY) return;
    const took = this.#sum / this.#count;
    this.#sum = this.#count = 0;
    this.#judge(took);
  }

  #judge(took: number): void {
    const trial = this.#trial;
    this.#trial = undefined;
    if (trial) {
      const hasLess = this.quality < trial.from;
      if (hasLess ? took > trial.took * OF_USE : took > LATE) {
        this.quality = trial.from;
        this.#wait = LONG;
        this.#useless = hasLess ? trial.took : 0;
        return;
      }
      // less was of use, and more is not tried until it has been so for a while
      if (hasLess) this.#wait = LONG;
    }
    const mayHaveLess = trial !== undefined || this.#wait === 0 || took > this.#useless * WORSE;
    if (took > LATE && this.quality > FEWEST && mayHaveLess) this.#try(-STEP, took);
    else if (this.#wait > 0) this.#wait--;
    else if (took < IN_TIME && this.quality < 1) this.#try(STEP, took);
  }

  #try(more: number, took: number): void {
    this.#trial = { from: this.quality, took };
    this.quality += more;
  }
}
