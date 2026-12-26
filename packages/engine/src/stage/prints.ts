import { Print } from './print.ts';

/** What has not been on the screen for this many pictures is forgotten. */
const LONG = 240;

/** What is known of how each thing was last drawn, by its path. A device has only so much room for the prints. */
export class Prints {
  readonly #all = new Map<string, Print>();

  get(path: string): Print {
    let print = this.#all.get(path);
    if (!print) {
      print = new Print();
      this.#all.set(path, print);
    }
    return print;
  }

  /** What all of them take of the memory of the device, in pixels. */
  get pixels(): number {
    let sum = 0;
    for (const print of this.#all.values()) sum += print.pixels;
    return sum;
  }

  /** Give up what has not been on the screen for longest, down to so many pixels. What was on it at a moment stays. */
  shrink(to: number, now: number): void {
    let used = this.pixels;
    if (used <= to) return;
    for (const [path, print] of [...this.#all].sort(([, a], [, b]) => a.shown - b.shown)) {
      if (print.shown === now || used <= to) return;
      used -= print.pixels;
      this.#drop(path, print);
    }
  }

  /** Forget what has not been shown for a long while. */
  tidy(now: number): void {
    for (const [path, print] of this.#all) if (now - print.shown > LONG) this.#drop(path, print);
  }

  clear(): void {
    for (const [path, print] of this.#all) this.#drop(path, print);
  }

  #drop(path: string, print: Print): void {
    print.end();
    this.#all.delete(path);
  }
}
