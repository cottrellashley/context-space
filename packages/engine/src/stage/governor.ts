/** Keeps the picture quick on a slow device by drawing it with fewer pixels, and takes them back when it can. */
export class Governor {
  /** The share of the device's own sharpness that is used, from 0.5 to 1. */
  quality = 1;
  #slow = 0;
  #quick = 0;

  /** How long the last picture took from the one before, in seconds, while something was moving. */
  heed(seconds: number): boolean {
    // a long gap is a page that was put away, and says nothing about the device
    if (seconds > 0.25) return false;
    if (seconds > 1 / 42) {
      this.#slow++;
      this.#quick = 0;
    } else {
      this.#quick++;
      if (this.#quick > 12) this.#slow = 0;
    }
    if (this.#slow > 18 && this.quality > 0.5) {
      this.quality = Math.max(0.5, this.quality - 0.25);
      this.#slow = 0;
      return true;
    }
    if (this.#quick > 900 && this.quality < 1) {
      this.quality = Math.min(1, this.quality + 0.25);
      this.#quick = 0;
      return true;
    }
    return false;
  }
}
