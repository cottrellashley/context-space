/**
 * Cuts outlines into the lines that they share. A border between two states is one line and is kept once, and so is a
 * coast that stays the same for five hundred years while the states behind it come and go.
 *
 * A ring is then a list of lines, end to end. `3` is line 3, and `-4` is line 3 the other way about: a line n that is
 * walked backwards is written -n - 1, so that line 0 can be walked backwards too.
 */
import { deltas, type Point, points } from './rings.ts';

const key = ([x, y]: Point): string => `${x},${y}`;

/** `add` takes a closed ring of whole numbers and answers with its lines, once every ring has been shown to `see`. */
export class Lines {
  readonly #around = new Map<string, string>();
  readonly #ends = new Set<string>();
  readonly #known = new Map<string, number>();
  readonly lines: number[][] = [];

  see(ring: readonly number[]): void {
    const at = points(ring).slice(0, -1);
    at.forEach((p, i) => {
      const before = key(at.at(i - 1)!);
      const after = key(at[(i + 1) % at.length]!);
      const both = before < after ? `${before} ${after}` : `${after} ${before}`;
      const k = key(p);
      const known = this.#around.get(k);
      if (known === undefined) this.#around.set(k, both);
      else if (known !== both) this.#ends.add(k);
    });
  }

  add(ring: readonly number[]): number[] {
    let at = points(ring).slice(0, -1);
    let start = at.findIndex((p) => this.#ends.has(key(p)));
    // A ring that meets nothing starts at its lowest corner, so that it is the same line whoever has it.
    if (start < 0) start = at.reduce((low, p, i) => (key(p) < key(at[low]!) ? i : low), 0);
    at = [...at.slice(start), ...at.slice(0, start)];
    at.push(at[0]!);
    const list: number[] = [];
    let from = 0;
    for (let i = 1; i < at.length; i++) {
      if (i < at.length - 1 && !this.#ends.has(key(at[i]!))) continue;
      list.push(this.#line(at.slice(from, i + 1)));
      from = i;
    }
    return list;
  }

  #line(at: readonly Point[]): number {
    const there = at.map(key).join(' ');
    const found = this.#known.get(there);
    if (found !== undefined) return found;
    const n = this.lines.length;
    this.lines.push(deltas(at, 1));
    this.#known.set(there, n);
    const back = [...at].reverse().map(key).join(' ');
    if (back !== there) this.#known.set(back, -n - 1);
    return n;
  }
}

/** The ring that a list of lines makes, as whole numbers. The other way about from `add`. */
export function ringOf(list: readonly number[], lines: readonly (readonly number[])[]): Point[] {
  const ring: Point[] = [];
  for (const n of list) {
    const at = points(lines[n < 0 ? -n - 1 : n]!);
    if (n < 0) at.reverse();
    ring.push(...(ring.length ? at.slice(1) : at));
  }
  return ring;
}
