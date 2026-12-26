import type { View } from '../asset/types.ts';

type Told = View<any, any>;
type Notes = Record<string, unknown>;

/**
 * What a drawing looked at in its view. A drawing may use nothing else, so its picture follows from this alone: as long
 * as all of it is as it was, the drawing would come out the same, and need not be made again. While time goes by most
 * things look at nothing that changes, and that is what lets a phone show a whole chart of them.
 */
export class Looked {
  readonly #view: Notes = {};
  readonly #now: Notes = {};
  readonly #data: Notes = {};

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
    return (
      this.#isAlike(this.#view, view, rate, anySize) &&
      all(this.#now, this.#now, view.now, alike) &&
      all(this.#data, this.#data, view.data, Object.is)
    );
  }

  /** Whether it stays as it is from one view to the next, whatever its size, and whatever has come of its data. */
  isStill(from: Told, to: Told, rate: number): boolean {
    return this.#isAlike(from, to, rate, true) && all(this.#now, from.now, to.now, alike);
  }

  #isAlike(a: object, b: object, rate: number, anySize: boolean): boolean {
    return all(this.#view, a as Notes, b as Notes, (was, is, name) => {
      if (name === 'now' || name === 'data' || (anySize && name === 'px')) return true;
      if (name === 'seconds') return Math.floor((was as number) * rate) === Math.floor((is as number) * rate);
      return alike(was, is);
    });
  }
}

const noting = <T extends object>(of: T, notes: Notes): T =>
  new Proxy(of, {
    get(target, name) {
      const value: unknown = Reflect.get(target, name);
      if (typeof name === 'string') notes[name] = value;
      return value;
    },
  });

/** Whether two records have the same under each of some names. */
function all(
  names: Notes,
  a: Notes,
  b: Notes,
  isSame: (was: unknown, is: unknown, name: string) => boolean,
): boolean {
  for (const name in names) if (!isSame(a[name], b[name], name)) return false;
  return true;
}

/** Whether two values are the same, but for a difference that is much too small to be seen. */
const alike = (a: unknown, b: unknown): boolean =>
  a === b ||
  (typeof a === 'number' && typeof b === 'number'
    ? Math.abs(a - b) <= 1e-6 * Math.max(Math.abs(a), Math.abs(b))
    : Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => alike(v, b[i])));
