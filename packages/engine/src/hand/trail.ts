/** A hand is as fast as it was over the last so many milliseconds. One that has stopped for that long is still. */
const WINDOW = 90;

interface Mark {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  /** How far apart two fingers are, as a power of e. */
  readonly z: number;
}

/**
 * Where a hand has been in the last moments, to tell how fast it was going when it let go.
 *
 * The moments are those at which the hand moved, as the browser gives them with each event. A page that is busy hears
 * of them late and all at once, and would take a gentle hand for a wild one if it went by its own clock.
 */
export class Trail {
  #marks: Mark[] = [];

  begin(t: number, x: number, y: number, z = 0): void {
    this.#marks = [{ t, x, y, z }];
  }

  add(t: number, x: number, y: number, z = 0): void {
    this.#marks.push({ t, x, y, z });
    // one that is older than the rest is kept, to see where the hand was when the stretch that counts began
    while (this.#marks.length > 2 && this.#marks[1]!.t < t - WINDOW) this.#marks.shift();
  }

  /** How far it goes in a second, if it lets go at this moment. */
  speed(t: number): { readonly x: number; readonly y: number; readonly z: number } {
    const since = t - WINDOW;
    const last = this.#marks.at(-1);
    const i = this.#marks.findIndex((m) => m.t > since);
    const first = this.#marks[i];
    if (!last || !first) return { x: 0, y: 0, z: 0 };
    const older = this.#marks[i - 1];
    const u = older ? (since - older.t) / (first.t - older.t) : 1;
    const from = (key: 't' | 'x' | 'y' | 'z'): number =>
      older ? older[key] + (first[key] - older[key]) * u : first[key];
    const seconds = (t - from('t')) / 1000;
    if (seconds < 0.008) return { x: 0, y: 0, z: 0 };
    const over = (key: 'x' | 'y' | 'z'): number => (last[key] - from(key)) / seconds;
    return { x: over('x'), y: over('y'), z: over('z') };
  }
}
