import type { View } from '../asset/types.ts';

type Told = View<any, any>;
type Notes = Map<string, unknown>;

/**
 * What a drawing looked at in its view. A drawing may use nothing else, so its picture follows from this alone: as long
 * as all of it is as it was, the drawing would come out the same, and need not be made again. While time goes by most
 * things look at nothing that changes, and that is what lets a phone show a whole chart of them.
 */
export class Looked {
  readonly #view: Notes = new Map();
  readonly #now: Notes = new Map();
  readonly #data: Notes = new Map();

  /** The view as it is given to the drawing. What is looked at in it is noted. */
  through(view: Told): Told {
    return noting(
      { ...view, now: noting(view.now, this.#now), data: noting(view.data, this.#data) },
      this.#view,
    );
  }

  /**
   * Whether all of it is the same in another view. The seconds count `rate` times each second, and how tall the thing
   * is does not count if `anySize` is given.
   */
  isSame(view: Told, rate: number, anySize = false): boolean {
    for (const [name, was] of this.#view) {
      if (name === 'now' || name === 'data' || (anySize && name === 'px')) continue;
      const is = view[name as keyof Told];
      if (name === 'seconds') {
        if (Math.floor((was as number) * rate) !== Math.floor((is as number) * rate)) return false;
      } else if (!alike(was, is)) return false;
    }
    for (const [name, was] of this.#now) if (!alike(was, view.now[name])) return false;
    for (const [name, was] of this.#data) if (was !== view.data[name]) return false;
    return true;
  }
}

const noting = <T extends object>(of: T, notes: Notes): T =>
  new Proxy(of, {
    get(target, name) {
      const value: unknown = Reflect.get(target, name);
      if (typeof name === 'string') notes.set(name, value);
      return value;
    },
  });

/** Whether two values are the same, but for a difference that is much too small to be seen. */
const alike = (a: unknown, b: unknown): boolean =>
  a === b ||
  (typeof a === 'number' && typeof b === 'number'
    ? Math.abs(a - b) <= 1e-6 * Math.max(Math.abs(a), Math.abs(b))
    : Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => alike(v, b[i])));
