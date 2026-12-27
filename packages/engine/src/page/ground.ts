import { type Moment, yearOf } from '@hkp/contract';
import type { Still } from '../draw/drawn.ts';
import { nameOf, type Page, type Place } from './page.ts';

/** What of all that stands on the ground is seen on one plate. */
export interface On {
  readonly things: readonly Still[];
  /** Says what all of it looks like. It is empty when nothing stands there. */
  readonly key: string;
}

/** All that stands on the ground at one date. */
export class Ground {
  readonly when: Moment;
  readonly things: readonly Still[];
  /** From when until when nothing on it changes, in years. */
  readonly holds: readonly [from: number, until: number];
  readonly #page: Page;
  readonly #on = new Map<string, On>();

  constructor(page: Page, when: Moment, things: readonly Still[]) {
    this.#page = page;
    this.when = when;
    this.things = things;
    const year = yearOf(when);
    this.holds = things.reduce<readonly [number, number]>(
      ([from, until], { holds = [year, year] }) => [Math.max(from, holds[0]), Math.min(until, holds[1])],
      [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY],
    );
  }

  /** Whether it is still like this at another date. */
  isFor(when: Moment): boolean {
    if (when.day === this.when.day && when.second === this.when.second) return true;
    const year = yearOf(when);
    return year >= this.holds[0] && year < this.holds[1];
  }

  /** What is seen on a plate. It is asked for every picture, so it is worked out once. */
  on(place: Place): On {
    const name = nameOf(place);
    let on = this.#on.get(name);
    if (!on) {
      const things = this.things.filter((t) => this.#page.touches(place, t.at, t.reach));
      on = { things, key: things.map((t) => `${t.name}:${t.key}`).join(' ') };
      this.#on.set(name, on);
    }
    return on;
  }
}
