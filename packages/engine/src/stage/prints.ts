import { Print } from './print.ts';

/** A print that has not been on the screen for this many pictures is given up. */
const LONG = 240;

/** The prints there are, by the path of the thing. A device has only so much room for them. */
export class Prints {
  readonly #all = new Map<string, Print>();

  /** The print for a thing. It may still have to be made. */
  get(path: string): Print {
    let print = this.#all.get(path);
    if (!print) {
      print = new Print();
      this.#all.set(path, print);
    }
    return print;
  }

  /**
   * Give up what has not been on the screen for longest, until so many more pixels go into what there is room for in
   * all. What is on it in this picture stays.
   */
  makeRoom(more: number, all: number, now: number): void {
    let used = more;
    for (const print of this.#all.values()) used += print.pixels;
    if (more <= 0 || used <= all) return;
    for (const [path, print] of [...this.#all].sort(([, a], [, b]) => a.shown - b.shown)) {
      if (print.shown === now || used <= all) return;
      used -= print.pixels;
      this.drop(path);
    }
  }

  drop(path: string): void {
    this.#all.get(path)?.end();
    this.#all.delete(path);
  }

  /** Give up what has not been shown for a long while. */
  tidy(now: number): void {
    for (const [path, print] of this.#all) if (now - print.shown > LONG) this.drop(path);
  }

  clear(): void {
    for (const path of [...this.#all.keys()]) this.drop(path);
  }
}
