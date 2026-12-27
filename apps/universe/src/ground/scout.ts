import type { Land, LonLat, Setting, Tile } from '@hkp/grow';
import { before, HOME, hereAt, landing, round } from './arrive.ts';
import type { At, Lies } from './lie.ts';
import type { Looks } from './tables.ts';
import { type Stand, seenFrom, tipped } from './view.ts';

/** Where somebody is on the way to, who comes down to the ground from far up. */
export interface Goal extends Pick<Stand, 'lens' | 'focal' | 'high'> {
  /** The year that the ground is grown for, and the exact date. */
  readonly year: number;
  readonly date: number;
  /** How far the eye is tipped up from looking straight down, by how high it is. */
  tip(high: number): number;
}
/** What a scout has to know about the ground. */
export interface Field {
  readonly land: Pick<Land, 'look' | 'behind'>;
  readonly looks: Looks;
  /** Where on the map a spot is. */
  around(at: At): LonLat;
  lay(tile: Tile): Lies;
  /** Which patches of a country people have their houses on. */
  lived(country: Setting): readonly boolean[];
}

/** To know a town or a village it takes squares of this level, and for all villages near by these are enough. */
const [TOWN, COUNTRY] = [13, 10];
/** The town is looked at as far as this from the spot, in metres. */
const NEAR = 1000;
/** From one view that is grown to the next the eye is so many times higher, and the last one is no higher than this. */
const [STEP, TOP] = [8, 1e5];
/** Whoever goes on into a leaf still passes this on the way, and what is looked at is about so high over the ground. */
const [LEAST, UP] = [2.5, 2.7];

/**
 * Goes ahead of somebody who comes down to the ground from far up. They fall faster than the land below them can be grown, so it is
 * grown while they are still on the way: first the land round the spot, to find out where exactly they should come down, then what
 * they will see there, and then what they pass before that, from below.
 */
export class Scout {
  readonly #field: Field;
  readonly #goal: Goal;
  /** What is still to be grown before the spot is known, and the heights of the views from it that come after that. */
  #next: 'town' | 'country' | undefined;
  #views: readonly number[] = [];
  #asked = false;
  /** Where to come down to. */
  spot: At;
  /** Whether that is somewhere else than where the reader looked, and whether there is only water. */
  moved = false;
  wet = false;
  /** Whether it is known where to come down to, and whether all that will be seen from there has been grown. */
  found = false;
  there = false;

  /** `start` is what the reader is looking at, and `known` is the spot, if it has been chosen already. */
  constructor(field: Field, goal: Goal, start: At, known?: At) {
    [this.#field, this.#goal, this.#next] = [field, goal, known ? undefined : 'town'];
    [this.spot, this.moved, this.found] = [known ?? start, !!known, !!known];
    const last = Math.max(goal.high, LEAST);
    const views = [last];
    for (let high = last * STEP; high < TOP; high *= STEP) views.push(high);
    this.#views = views;
  }

  /** Has more of it grown. The eye is `high` by now, and what it has passed is of no use any more. */
  step(high: number): void {
    const { land } = this.#field;
    if (this.#next) {
      const tiles = this.#round(this.#next);
      if (!land.behind) this.#look(tiles.map((t) => this.#field.lay(t)));
      return;
    }
    const [now, ...rest] = this.#views;
    if (now === undefined) return;
    if (!this.there || now < high) {
      const { tip, lens, focal, year, date } = this.#goal;
      const view = tipped(tip(now));
      const eye = [view[6] * now, view[7] * now + UP, view[8] * now] as const;
      const at = this.#field.around(this.spot);
      land.look({ at, year, date, ...seenFrom({ eye, view, lens, focal, high: now }) });
      if (land.behind) return;
      this.there = true;
    }
    this.#views = rest;
  }
  /** The squares of land round the spot, as if they were on a map. */
  #round(what: 'town' | 'country'): readonly Tile[] {
    const { year, date } = this.#goal;
    const [level, reach] = what === 'town' ? [TOWN, NEAR] : [COUNTRY, HOME];
    const at = this.#field.around(this.spot);
    return this.#field.land.look({ at, eye: [0, 0, 1e6], fine: 1, level, reach, year, date });
  }
  #look(laid: readonly Lies[]): void {
    const { looks, lived } = this.#field;
    if (this.#next === 'town') {
      const { year } = this.#goal;
      const to = landing(laid, this.spot, year, looks) ?? before(laid, this.spot, year, looks);
      if (to) this.#go(to);
      else if (!this.#asked) {
        this.#next = 'country';
        return;
      } else {
        // the shore is known better from close by
        const wet = !!hereAt(laid, this.spot)?.wet;
        const { dry } = wet ? round(laid, this.spot) : {};
        if (dry) this.#go(dry);
        this.wet = wet && !dry;
      }
    } else {
      this.#asked = true;
      const { home, dry } = round(laid, this.spot, lived);
      const to = home ?? (hereAt(laid, this.spot)?.wet ? dry : undefined);
      if (to) this.#go(to);
      this.#next = 'town';
      return;
    }
    [this.#next, this.found] = [undefined, true];
  }
  #go(to: At): void {
    [this.spot, this.moved] = [to, true];
  }
}
