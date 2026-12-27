import {
  type Cell,
  EARTH,
  fromLonLat,
  type LonLat,
  middleOf,
  nameOf,
  toLonLat,
  type Vec,
  wideOf,
} from './cells.ts';
import { land, seedOf } from './chance.ts';
import { Ground } from './ground.ts';
import { Growing } from './growing.ts';
import type { Kind, Nature, Setting } from './rules.ts';
import { has, type Lived, type Sown, sownIn } from './sown.ts';
import type { Kept, Tile } from './tile.ts';

/** The year in which a setting begins or ends, over how many years that happens, and a number that is only its own. */
interface Turn {
  readonly year: number;
  readonly over: number;
  readonly seed: number;
}
/** A setting with everything that follows from it, worked out once. */
export interface Place {
  readonly setting: Setting;
  readonly ground: Ground;
  readonly sown: readonly Sown[];
  /** For each patch, what was built there without a plan, so that nothing else grows in it. */
  readonly built: readonly (readonly Sown[])[];
  readonly begins: Turn;
  readonly ends: Turn;
}

/** The border between two settings is ragged over this part of the way to the middle, and so many pieces fit into that. */
const [EDGE, RAGS] = [0.12, 6];
const BORDER = seedOf('border');
/** The pieces in which a land turns from one thing into another are about so wide, in metres. */
const PIECE = 500;
const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** A little while before or after a year, however long ago it is. */
const moment = (year: number): number => 1e-6 + Math.abs(year) * 1e-12;

/** Grows tiles from the rules. Nothing is kept here but what follows from the rules alone. */
export class Seeds {
  readonly names: readonly string[];
  readonly kinds: readonly Kind[];
  readonly #nature: Nature;
  readonly #places = new Map<Setting, Place>();
  readonly #sown: ReadonlyMap<Setting, readonly Sown[]>;
  readonly #radius: number;

  constructor(nature: Nature, radius = EARTH) {
    this.#nature = nature;
    this.#radius = radius;
    this.names = Object.keys(nature.kinds);
    this.kinds = Object.values(nature.kinds);
    this.#sown = sownIn(nature, this.names, radius);
  }

  #place(setting: Setting): Place {
    let place = this.#places.get(setting);
    if (!place) {
      const sown = this.#sown.get(setting)!;
      const built = setting.patches.map((_, n) => sown.filter((s) => s.patch === n && s.built && !s.plan));
      const { from = -Infinity, to = Infinity, where } = setting;
      const next = this.#nature.settings.find(
        (s) => s.from === setting.to && s.where?.at.join() === where?.at.join(),
      );
      const turn = (year: number, over: number): Turn => ({ year, over, seed: seedOf(`turn ${year}`) });
      place = {
        ...{ setting, ground: new Ground(setting, this.#radius), sown, built },
        begins: turn(from, comes(setting)),
        ends: turn(to, comes(next ?? setting)),
      };
      this.#places.set(setting, place);
    }
    return place;
  }
  /** The settings that a round piece of ground is ever in, with the smallest first. */
  #around(p: Vec, wide: number): Place[] {
    const size = (s: Setting): number => s.where?.within ?? Infinity;
    return this.#nature.settings
      .filter(({ where }) => {
        return !where || this.#far(p, fromLonLat(where.at)) < where.within * (1 + EDGE) + wide;
      })
      .sort((a, b) => size(a) - size(b) || (b.from ?? -Infinity) - (a.from ?? -Infinity))
      .map((s) => this.#place(s));
  }
  #far(a: Vec, b: Vec): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * this.#radius;
  }
  /** From 0 to 1, much the same over a piece of land so wide. */
  #clump(p: Vec, wide: number, seed: number): number {
    const s = this.#radius / wide;
    return Math.min(1, Math.max(0, 0.5 + 0.9 * land(p[0] * s, p[1] * s, p[2] * s, seed, 2)));
  }

  /** Whether a spot is inside the border of a setting, at any date. */
  #has({ setting: { where }, ground }: Place, p: Vec): boolean {
    if (!where) return true;
    const far = this.#far(p, ground.middle!) / where.within - 1;
    if (Math.abs(far) > EDGE) return far < 0;
    return far < EDGE * (2 * this.#clump(p, (where.within * 2 * EDGE) / RAGS, BORDER) - 1);
  }
  /** The year in which one spot turns. */
  #turns({ year, over, seed }: Turn, p: Vec): number {
    return over > 0 ? year + (this.#clump(p, PIECE, seed) - 0.5) * over : year;
  }
  /** Whether a spot has turned at a date. */
  #turned(turn: Turn, p: Vec, year: number): boolean {
    return Math.abs(year - turn.year) > turn.over / 2 ? year >= turn.year : year >= this.#turns(turn, p);
  }
  /** Which of the settings round a spot it is in at a date, or -1. */
  at(all: readonly Place[], p: Vec, year: number): number {
    return all.findIndex(
      (k) => this.#has(k, p) && this.#turned(k.begins, p, year) && !this.#turned(k.ends, p, year),
    );
  }
  /** How much of each setting there is at a spot, where one goes over into the next, in space as in time. */
  parts(all: readonly Place[], p: Vec, year: number, out: Float64Array): void {
    let left = 1;
    for (let n = 0; n < all.length; n++) {
      const { setting, ground, begins, ends } = all[n]!;
      const { where } = setting;
      let part = left > 1e-3 && year > begins.year - begins.over && year < ends.year + ends.over ? 1 : 0;
      if (part && where) part = ease((1 + EDGE - this.#far(p, ground.middle!) / where.within) / (2 * EDGE));
      if (part) part *= gone(begins, year) * (1 - gone(ends, year));
      out[n] = left * part;
      left *= 1 - part;
    }
  }

  /**
   * The years in which a spot is in one of the settings round it: those that the time from `from` to `to` is in, or the
   * first of them.
   */
  #years(all: readonly Place[], n: number, p: Vec, from: number, to: number): [number, number] | undefined {
    const own = all[n]!;
    if (!this.#has(own, p)) return undefined;
    let begins = this.#turns(own.begins, p);
    let ends = this.#turns(own.ends, p);
    for (let k = 0; k < n; k++) {
      const over = all[k]!;
      if (!this.#has(over, p)) continue;
      const [a, b] = [this.#turns(over.begins, p), this.#turns(over.ends, p)];
      if (a > from) ends = Math.min(ends, a);
      else if (b <= to) begins = Math.max(begins, b);
      else return undefined;
    }
    return begins <= to && ends > from && begins < ends ? [begins, ends] : undefined;
  }
  /** Whether another setting has the very same thing at a spot. `part` is how many of its squares have one in this one. */
  #same(place: Place | undefined, sown: Sown, base: number, part: number, p: Vec): boolean {
    const like = place?.sown.filter((s) => s.salt === sown.salt && s.level === sown.level);
    if (!like?.length) return false;
    const patch = place!.ground.patch(p);
    const row = like.find((s) => s.patch === patch);
    return !!row && has(base, (row.part / sown.part) * part);
  }
  /**
   * When something stood at a spot, if it is the setting `n` that has to tell of it between two dates. When the land turned
   * into something else, it went sooner than it would have by itself, or came later. But if the next setting has the very
   * same tree in that spot, the tree goes on.
   */
  stay(
    all: readonly Place[],
    n: number,
    sown: Sown,
    base: number,
    part: number,
    p: Vec,
    lived: Lived,
    [from, to]: readonly [number, number],
  ): Lived | undefined {
    const { begins, ends } = all[n]!;
    const calm =
      all.length === 1 &&
      begins.year + begins.over / 2 <= lived.from &&
      ends.year - ends.over / 2 >= lived.to;
    if (calm) return lived;
    const years = this.#years(all, n, p, Math.max(from, lived.from), Math.min(to, lived.to));
    if (!years) return undefined;
    let [first, last] = years;
    // back through the settings before this one, as long as they have it as well
    for (let i = 0; i < 6 && first > lived.from; i++) {
      const just = first - moment(first);
      const before = this.at(all, p, just);
      if (before < 0 || !this.#same(all[before], sown, base, part, p)) break;
      // whoever comes first in this time tells of it
      if (just >= from) return undefined;
      first = this.#years(all, before, p, just, just)?.[0] ?? first;
    }
    for (let i = 0; i < 6 && last < lived.to; i++) {
      const just = last + moment(last);
      const after = this.at(all, p, just);
      if (after < 0 || !this.#same(all[after], sown, base, part, p)) break;
      last = this.#years(all, after, p, just, just)?.[1] ?? last;
    }
    const [a, b] = [Math.max(first, lived.from), Math.min(last, lived.to)];
    return a < b && a <= to && b >= from ? { seed: lived.seed, from: a, to: b } : undefined;
  }

  /** What is written about one spot at one date: the setting, and the patch of it. */
  rules(
    at: LonLat,
    year: number,
  ): { readonly setting: Setting; readonly patch: Setting['patches'][number] | undefined } | undefined {
    const p = fromLonLat(at);
    const all = this.#around(p, 0);
    const place = all[this.at(all, p, year)];
    return place && { setting: place.setting, patch: place.setting.patches[place.ground.patch(p)] };
  }

  /**
   * One tile, with everything that is on it at any time from one year to another. What does not last as long as `brief`
   * years is left out, because nobody could see it while time goes by so fast.
   */
  grow(cell: Cell, from: number, to: number, brief = 0, kept: readonly Kept[] = []): Tile | undefined {
    const middle = middleOf(cell);
    const wide = wideOf(cell.level, this.#radius);
    const round = wide * 0.9;
    const all = this.#around(middle, round);
    const year = (from + to) / 2;
    const setting = all[this.at(all, middle, year)]?.setting;
    if (!setting) return undefined;
    const g = new Growing(this, cell, middle, all, this.#radius, from, to, kept);
    for (const [n, place] of all.entries()) {
      const { begins, ends } = place;
      if (begins.year - begins.over / 2 > to || ends.year + ends.over / 2 <= from) continue;
      for (const s of place.sown) {
        // it begins to show one level before it is all there
        if (s.first >= cell.level + 1 || s.life < brief) continue;
        if (s.plan) g.along(n, s, s.plan);
        else g.over(n, s);
      }
      // what lies under one that covers all of the land for all of the time is never seen
      const { where } = place.setting;
      const covers =
        begins.year + begins.over / 2 <= from &&
        ends.year - ends.over / 2 > to &&
        (!where || this.#far(middle, place.ground.middle!) + round < where.within * (1 - EDGE));
      if (covers) break;
    }
    return {
      ...{ id: nameOf(cell), cell, level: cell.level, at: toLonLat(middle), wide },
      ...{ ground: g.ground, things: g.things(this.names), streets: g.streets() },
      ...{ setting, from, to, brief, since: 0 },
    };
  }
}

/** How far a change has come at a date, from 0 to 1. */
const gone = ({ year, over }: Turn, at: number): number =>
  over > 0 ? ease(0.5 + (at - year) / over) : +(at >= year);
/** How many years it took until a setting was as it is. */
function comes({ from = -Infinity, to = Infinity, comes: own }: Setting): number {
  const long = Math.min(to, 2100) - from;
  return own ?? (Number.isFinite(long) ? Math.max(0, long) / 10 : 0);
}
