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
import { land, mix, seedOf } from './chance.ts';
import { Charted, type Near, type Side } from './chart.ts';
import { Ground, type Here, isSea, type Ruled, ruled } from './ground.ts';
import { Growing, NET } from './growing.ts';
import { Lay } from './lay.ts';
import { type River, Rivered } from './rivers.ts';
import type { Kind, Nature, Setting } from './rules.ts';
import { Shore, Shored } from './shore.ts';
import { has, type Lived, Sowing, type Sown } from './sown.ts';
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
  /** Worked out when it is first asked for. */
  readonly ground: Ground;
  /** The spot that it is round, if it is. */
  readonly middle: Vec | undefined;
  /** Whether it is a piece of the sea, and not of the land. */
  readonly sea: boolean;
  readonly sown: readonly Sown[];
  /** For each patch, what was built there without a plan, so that nothing else grows in it. */
  readonly built: readonly (readonly Sown[])[];
  readonly begins: Turn;
  readonly ends: Turn;
  /** The next one at the very same place takes over from it. */
  readonly followed: boolean;
  /** The map that says where it is, and by which numbers. */
  readonly on: On | undefined;
}
interface On {
  readonly chart: Charted;
  readonly codes: ReadonlySet<number>;
}
/** A setting for as long as it is at one place. If the map changes while it lasts, there is one for each map. */
interface Stead {
  readonly setting: Setting;
  readonly from: number;
  readonly to: number;
  readonly on: On | undefined;
}

/**
 * The settings that a piece of ground may be in, the smallest first. Those that are by a map are also found by its numbers, as
 * near the edge of two maps there can be hundreds of them, and a spot only has to do with a few.
 */
export interface Around {
  readonly all: readonly Place[];
  /** Those that are round one spot, those that are everywhere, and for each number of each map those that are there. */
  readonly spots: readonly number[];
  readonly rest: readonly number[];
  readonly maps: readonly { readonly chart: Charted; readonly by: ReadonlyMap<number, readonly number[]> }[];
}
const NONE: readonly number[] = [];
function byNumber(all: readonly Place[]): Around {
  const [spots, rest]: [number[], number[]] = [[], []];
  const maps = new Map<Charted, Map<number, number[]>>();
  all.forEach(({ on, setting: { where } }, n) => {
    if (!on) (where && 'at' in where ? spots : rest).push(n);
    else {
      const by = maps.get(on.chart) ?? new Map<number, number[]>();
      maps.set(on.chart, by);
      for (const c of on.codes) by.set(c, [...(by.get(c) ?? NONE), n]);
    }
  });
  return { all, spots, rest, maps: [...maps].map(([chart, by]) => ({ chart, by })) };
}

/** The border between two settings is ragged over this part of the way to the middle, and so many pieces fit into that. */
const [EDGE, RAGS] = [0.12, 6];
const BORDER = seedOf('border');
/** The border between two countries of a map winds by up to so much of a cell, in bends of about so many metres. */
const [WINDS, BENDS] = [0.55, 40_000];
/** How much two such borders can move against each other in one metre, at the very most. */
const TURNS = (2 * WINDS * 2.2 * 3.4) / BENDS;
/** The strip along a river is wider in one place than in the next, by up to so much of it, in bends of so many metres. */
const [UNEVEN, SWELLS, STRIP] = [0.35, 5000, seedOf('strip along a river')];
/** The pieces in which a land turns from one thing into another are about so wide, in metres. */
const PIECE = 500;
const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** Nothing that lives is older than this, in years. */
const OLDEST = 5000;
/** A little while before or after a year, however long ago it is. */
const moment = (year: number): number => 1e-6 + Math.abs(year) * 1e-12;

/** Grows tiles from the rules. Nothing is kept here but what follows from the rules alone. */
export class Seeds {
  readonly names: readonly string[];
  readonly kinds: readonly Kind[];
  readonly #steads: readonly Stead[];
  /** For each number of the late settings, those that are there, once they have been made. */
  readonly #late = new Map<number, readonly Stead[] | undefined>();
  readonly #lateOf: (number: number) => readonly Stead[];
  /** The maps whose numbers those are. */
  readonly #lateOn: readonly Charted[];
  readonly #places = new Map<Stead, Place>();
  readonly #grounds = new Map<Setting, Ground>();
  readonly #sown: Sowing;
  readonly #radius: number;
  readonly #shores: Shored | undefined;
  readonly #lay: Lay | undefined;
  readonly #rivers: Rivered | undefined;
  /** What is known about the piece of ground that is being grown. */
  readonly #here: { -readonly [K in keyof Here]: Here[K] };
  readonly #above: Tile['above'];

  constructor(nature: Nature, radius = EARTH) {
    this.#radius = radius;
    const lay = nature.heights && new Lay(nature.heights, radius);
    this.#lay = lay;
    this.#rivers = nature.rivers && new Rivered(nature.rivers, radius);
    this.#here = { lay, river: undefined };
    this.#above = (lay?.above ?? []).map(({ name, made }) => ({ name, made }));
    // a lake lies as high as the valleys that its shore runs through, but for some of them
    const level = (ring: readonly number[]): number => {
      const all: number[] = [];
      for (let i = 0; i < ring.length; i += 2) {
        lay!.look(fromLonLat([ring[i]!, ring[i + 1]!]));
        all.push(lay!.floor);
      }
      return all.sort((a, b) => a - b)[all.length >> 1]!;
    };
    this.#shores = nature.shores && new Shored(nature.shores, radius, lay && level);
    this.names = Object.keys(nature.kinds);
    this.kinds = Object.values(nature.kinds);
    this.#sown = new Sowing(nature, this.names, radius);
    const charts = (nature.charts ?? []).map((c) => new Charted(c));
    const steadsOf = (setting: Setting): Stead[] => {
      const { from = -Infinity, to = Infinity, where } = setting;
      if (!where || 'at' in where) return [{ setting, from, to, on: undefined }];
      const own = charts.filter((c) => c.chart.name === where.chart);
      if (!own.length) throw new Error(`${setting.id}: there is no map called ${where.chart}`);
      const codes = new Set(where.on);
      return own
        .map((c) => ({
          ...{ setting, on: { chart: c, codes } },
          ...{ from: Math.max(from, c.chart.from ?? from), to: Math.min(to, c.chart.to ?? to) },
        }))
        .filter((s) => s.from < s.to);
    };
    this.#steads = nature.settings.flatMap(steadsOf);
    const { late } = nature;
    this.#lateOn = charts.filter((c) => c.chart.name === late?.chart);
    for (const number of late?.on ?? []) this.#late.set(number, undefined);
    this.#lateOf = (number) => {
      let own = this.#late.get(number);
      if (!own && this.#late.has(number)) {
        own = late!.made(number).flatMap(steadsOf);
        this.#late.set(number, own);
      }
      return own ?? [];
    };
  }

  #place(stead: Stead): Place {
    let place = this.#places.get(stead);
    if (!place) {
      const { setting, from, to, on } = stead;
      const sown = this.#sown.of(setting);
      const built = setting.patches.map((_, n) => sown.filter((s) => s.patch === n && s.built && !s.plan));
      // where one map gives way to another of a different sort, what comes next is for all of its places at once
      const own = on && this.#lateOn.includes(on.chart) ? [...on.codes].flatMap(this.#lateOf) : [];
      const next =
        [...own, ...this.#steads].find((s) => s.from === to && sameSpot(stead, s)) ??
        (on && this.#steads.find((s) => s.from === to && s.on));
      const turn = (year: number, over: number): Turn => ({ year, over, seed: seedOf(`turn ${year}`) });
      const { where } = setting;
      const middle = where && 'at' in where ? fromLonLat(where.at) : undefined;
      const [begins, ends] = [turn(from, comes(stead)), turn(to, comes(next ?? stead))];
      const groundOf = (): Ground => this.#groundOf(setting);
      place = {
        ...{ setting, middle, sea: isSea(setting), sown, built, on, followed: !!next, begins, ends },
        get ground() {
          return groundOf();
        },
      };
      this.#places.set(stead, place);
    }
    return place;
  }
  #groundOf(setting: Setting): Ground {
    let ground = this.#grounds.get(setting);
    if (!ground) {
      ground = new Ground(setting, this.#radius, this.#here);
      this.#grounds.set(setting, ground);
    }
    return ground;
  }
  /** The numbers that a map has near a round piece of ground, for the land as well as for the sea if there is a shore. */
  #codesOf(chart: Charted, p: Vec, reach: number): ReadonlySet<number> {
    const { as } = (this.#here.river && chart.chart.beside) ?? {};
    const own = this.#mapped(chart, p, reach);
    if (!as) return own;
    return new Set([...own].flatMap((c) => (as[c] === undefined ? [c] : [c, as[c]])));
  }
  #mapped(chart: Charted, p: Vec, reach: number): ReadonlySet<number> {
    if (!this.#shore) return chart.around(p, reach);
    if (this.#shore.none) return chart.around(p, reach, this.#side(p));
    return new Set([...chart.around(p, reach, 'land'), ...chart.around(p, reach, 'sea')]);
  }
  /** How much of the land round a spot is the strip along a river, in a piece of land that is `over` metres wide. */
  #beside({ chart: { beside } }: Charted, p: Vec, over: number): number {
    const { river } = this.#here;
    if (!beside || !river) return 0;
    river.look(p);
    let most = 0;
    river.half.forEach((half, i) => {
      const off = Math.abs(river.aside[i]!) - half;
      const room = Math.min(beside.most, river.usual[i]! * beside.times);
      if (off > room * (1 + UNEVEN) + over / 2) return;
      const wide = room * (1 + UNEVEN * (2 * this.#clump(p, SWELLS, STRIP) - 1));
      // as much of that piece as lies between the two edges of the strip
      const both = Math.min(wide, off + over / 2) - Math.max(-wide - 2 * half, off - over / 2);
      most = Math.max(most, over ? both / over : +(off < wide));
    });
    return Math.min(1, most);
  }
  /** The settings that a round piece of ground is in at some time from one year to another. */
  #around(p: Vec, wide: number, from: number, to: number): Around {
    const size = ({ setting: { where } }: Stead): number =>
      !where ? 3e9 : 'at' in where ? where.within : 2e9;
    const near = new Map<Charted, ReadonlySet<number>>();
    const around = (chart: Charted): ReadonlySet<number> => {
      const codes = near.get(chart) ?? this.#codesOf(chart, p, wide / this.#radius);
      near.set(chart, codes);
      return codes;
    };
    // a tree can stand on from one setting to the next, so those just before and after count as well
    const lasts = (own: Pick<Stead, 'from' | 'to'>, over: number): boolean =>
      own.from - Math.max(OLDEST, over) <= to && own.to + Math.max(OLDEST, over) >= from;
    const late = this.#lateOn
      .filter(({ chart: { from: a = -Infinity, to: b = Infinity } }) => lasts({ from: a, to: b }, 0))
      .flatMap((chart) => [...around(chart)].flatMap(this.#lateOf).filter((s) => s.on!.chart === chart));
    const all = [...this.#steads, ...late]
      .filter((stead) => {
        if (!lasts(stead, comes(stead))) return false;
        const {
          setting: { where },
          on,
        } = stead;
        if (on) return meets(on.codes, around(on.chart));
        if (!where || !('at' in where)) return true;
        return this.#far(p, fromLonLat(where.at)) < where.within * (1 + EDGE) + wide;
      })
      .sort((a, b) => size(a) - size(b) || b.from - a.from)
      .map((s) => this.#place(s));
    return byNumber(all);
  }
  #far(a: Vec, b: Vec): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * this.#radius;
  }
  /** From 0 to 1, much the same over a piece of land so wide. */
  #clump(p: Vec, wide: number, seed: number): number {
    const s = this.#radius / wide;
    return Math.min(1, Math.max(0, 0.5 + 0.9 * land(p[0] * s, p[1] * s, p[2] * s, seed, 2)));
  }

  /** The shores near the piece of ground that is being grown. */
  #shore: Shore | undefined;
  #dry: Vec | undefined;
  #inland = Number.POSITIVE_INFINITY;
  /** How far inland a spot is, in metres. It is less than nothing in the sea and in a lake, which `inLake` tells apart. */
  inland(p: Vec): number {
    if (p !== this.#dry) {
      this.#dry = p;
      this.#inland = this.#shore?.inland(p) ?? Number.POSITIVE_INFINITY;
    }
    return this.#inland;
  }
  get inLake(): boolean {
    return !!this.#shore?.lake;
  }
  #side(p: Vec): Side {
    if (!this.#shore) return 'all';
    return this.inland(p) > 0 || this.inLake ? 'land' : 'sea';
  }
  /** How high the water lies that is nearest to the spot that `inland` was asked about last, in metres. */
  get level(): number {
    return this.#lay?.part && this.#shore ? this.#shore.level * this.#lay.part : 0;
  }
  /** The rivers that are known to run there. */
  get river(): River | undefined {
    return this.#here.river;
  }
  #goTo(p: Vec, wide: number, year: number, cell = 0): void {
    this.#cell = cell;
    this.#lay?.at(year);
    this.#here.river = this.#rivers?.near(p, wide, cell, year);
    this.#shore = this.#shores && new Shore(this.#shores, p, wide);
    [this.#dry, this.#asked] = [undefined, undefined];
    this.#calm.clear();
    [this.#middle, this.#reach] = [p, wide];
  }

  /** How wide the cells of the net are that is being laid, in metres. */
  #cell = 0;
  readonly #near: Near = { codes: new Uint16Array(4), parts: new Float64Array(4) };
  #asked: Vec | undefined;
  #chart: Charted | undefined;
  #code = 0;
  /** The number that a map has for a spot. Between two cells the border does not run straight, but winds. */
  #codeAt(chart: Charted, p: Vec): number {
    if (p === this.#asked && chart === this.#chart) return this.#code;
    const own = this.#mappedAt(chart, p);
    const other = chart.chart.beside?.as[own];
    if (other !== undefined && this.#beside(chart, p, 0)) this.#code = other;
    return this.#code;
  }
  #mappedAt(chart: Charted, p: Vec): number {
    const side = this.#side(p);
    [this.#asked, this.#chart] = [p, chart];
    let calm = this.#calm.get(chart)?.[side];
    if (calm === undefined) {
      this.#wound(chart, this.#middle, side);
      // so much can one number at most gain on another from here to the edge of the piece
      const flat = Math.sqrt(Math.max(1e-6, 1 - this.#middle[2] ** 2));
      const cell = (chart.chart.cell * Math.PI * this.#radius) / 180;
      const gains = (2 * Math.hypot(1, 1 / flat)) / cell + TURNS;
      calm = this.#clear > this.#reach * gains ? this.#code : -1;
      this.#calm.set(chart, { ...this.#calm.get(chart), [side]: calm });
    }
    if (calm < 0) this.#wound(chart, p, side);
    else this.#code = calm;
    return this.#code;
  }
  /** What each map says all over the piece of ground that is being grown, or -1 where a border runs through it. */
  readonly #calm = new Map<Charted, Partial<Record<Side, number>>>();
  #middle: Vec = [1, 0, 0];
  #reach = 0;
  /** By how much the number that was found last is ahead of the next one. */
  #clear = 0;
  #wound(chart: Charted, p: Vec, side: Side): void {
    const { codes, parts } = this.#near;
    chart.near(p, this.#near, side);
    const s = this.#radius / BENDS;
    let best = Number.NEGATIVE_INFINITY;
    let next = Number.NEGATIVE_INFINITY;
    for (let k = 0; k < 4; k++) {
      const code = codes[k]!;
      let part = 0;
      let first = k;
      for (let i = 3; i >= 0; i--) if (codes[i] === code) [part, first] = [part + parts[i]!, i];
      if (first < k) continue;
      if (part > 0.9999) {
        [this.#code, this.#clear] = [code, 0];
        // on the middle of a cell of the map the others are not far
        if (codes[1] === code && codes[2] === code && codes[3] === code) this.#clear = 1;
        return;
      }
      const by = part + WINDS * land(p[0] * s, p[1] * s, p[2] * s, mix(code, BORDER), 4);
      if (by > best) [next, best, this.#code] = [best, by, code];
      else next = Math.max(next, by);
    }
    this.#clear = best - next;
  }

  /** Whether a spot has one of the numbers of a setting. Mostly all cells round it say the same, and then it is not asked closer. */
  #isOn({ codes: own, chart }: NonNullable<Place['on']>, p: Vec): boolean {
    if (p === this.#asked && chart === this.#chart) return own.has(this.#code);
    const { codes } = this.#near;
    const side = this.#side(p);
    const as = chart.chart.beside?.as;
    const calm = as ? undefined : this.#calm.get(chart)?.[side];
    if (calm !== undefined && calm >= 0) return own.has(calm);
    chart.near(p, this.#near, side);
    this.#asked = undefined;
    let many = 0;
    for (let k = 0; k < 4; k++) {
      if (as && as[codes[k]!] !== undefined) return own.has(this.#codeAt(chart, p));
      if (own.has(codes[k]!)) many++;
    }
    return many === 4 || (many > 0 && own.has(this.#codeAt(chart, p)));
  }
  /** Whether a spot is inside the border of a setting, at any date. */
  has({ setting: { where }, middle, sea, on }: Place, p: Vec): boolean {
    if (on) return this.#isOn(on, p);
    if (!where || !('at' in where)) return true;
    if (this.#shore && sea !== (this.#side(p) === 'sea')) return false;
    const far = this.#far(p, middle!) / where.within - 1;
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
  /** The first of the settings round a spot that it is in, and that something is true of, or -1. */
  #first({ all, spots, maps, rest }: Around, p: Vec, is: (place: Place, n: number) => boolean): number {
    for (const n of spots) if (this.has(all[n]!, p) && is(all[n]!, n)) return n;
    let first = -1;
    for (const { chart, by } of maps)
      for (const n of by.get(this.#codeAt(chart, p)) ?? NONE)
        if ((first < 0 || n < first) && is(all[n]!, n)) first = n;
    return first < 0 ? (rest.find((n) => is(all[n]!, n)) ?? -1) : first;
  }
  /** Which of the settings round a spot it is in at a date, or -1. */
  at(round: Around, p: Vec, year: number): number {
    return this.#first(round, p, (k) => this.#turned(k.begins, p, year) && !this.#turned(k.ends, p, year));
  }
  /** How much of each setting there is at a spot, where one goes over into the next, in space as in time. */
  parts({ all, spots, maps, rest }: Around, p: Vec, year: number, out: Float64Array): void {
    out.fill(0);
    const side = this.#side(p);
    const now = ({ begins, ends }: Place): boolean =>
      year > begins.year - begins.over && year < ends.year + ends.over;
    let left = 1;
    const over = (n: number, part: number): void => {
      const { begins, ends, followed } = all[n]!;
      const all_ = part && part * gone(begins, year) * (followed ? 1 : 1 - gone(ends, year));
      out[n] = left * all_;
      left *= 1 - all_;
    };
    for (const n of spots) {
      const { setting, middle, sea } = all[n]!;
      if (left <= 1e-3) return;
      if (!now(all[n]!) || (side !== 'all' && sea !== (side === 'sea'))) continue;
      const { within } = setting.where as { within: number };
      over(n, ease((1 + EDGE - this.#far(p, middle!) / within) / (2 * EDGE)));
    }
    // what is by a map comes after what is round a spot, and shares what that has left
    const shared = left;
    const { codes, parts } = this.#near;
    const some = (own: readonly number[] | undefined, much: number): void => {
      for (const n of own ?? NONE) {
        const { begins, ends } = all[n]!;
        if (!now(all[n]!)) continue;
        const part = shared * much * gone(begins, year) * (1 - gone(ends, year));
        out[n] = out[n]! + part;
        left -= part;
      }
    };
    for (const { chart, by } of maps) {
      chart.near(p, this.#near, side);
      this.#asked = undefined;
      const { as } = chart.chart.beside ?? {};
      const strip = as && side !== 'sea' ? this.#beside(chart, p, this.#cell) : 0;
      for (let k = 0; k < 4; k++) {
        const other = strip ? as![codes[k]!] : undefined;
        const much = other === undefined ? 0 : strip;
        some(by.get(codes[k]!), parts[k]! * (1 - much));
        if (much) some(by.get(other!), parts[k]! * much);
      }
    }
    for (const n of rest) if (left > 1e-3 && now(all[n]!)) over(n, 1);
  }

  /**
   * The years in which a spot is in one of the settings round it: those that the time from `from` to `to` is in, or the
   * first of them.
   */
  #years(round: Around, n: number, p: Vec, from: number, to: number): [number, number] | undefined {
    const own = round.all[n]!;
    if (!this.has(own, p)) return undefined;
    let begins = this.#turns(own.begins, p);
    let ends = this.#turns(own.ends, p);
    const covered = this.#first(round, p, (over, k) => {
      if (k >= n) return false;
      const [a, b] = [this.#turns(over.begins, p), this.#turns(over.ends, p)];
      if (a > from) ends = Math.min(ends, a);
      else if (b <= to) begins = Math.max(begins, b);
      else return true;
      return false;
    });
    return covered < 0 && begins <= to && ends > from && begins < ends ? [begins, ends] : undefined;
  }
  /** Whether another setting has the very same thing at a spot. `part` is how many of its squares have one in this one. */
  #same(place: Place | undefined, sown: Sown, base: number, part: number, p: Vec): boolean {
    const like = place?.sown.filter((s) => s.salt === sown.salt && s.level === sown.level);
    if (!like?.length) return false;
    const patch = this.patch(place!, p);
    const row = like.find((s) => s.patch === patch);
    return !!row && has(base, (row.part / sown.part) * part);
  }
  /**
   * When something stood at a spot, if it is the setting `n` that has to tell of it between two dates. When the land turned
   * into something else, it went sooner than it would have by itself, or came later. But if the next setting has the very
   * same tree in that spot, the tree goes on.
   */
  stay(
    round: Around,
    n: number,
    sown: Sown,
    base: number,
    part: number,
    p: Vec,
    lived: Lived,
    [from, to]: readonly [number, number],
  ): Lived | undefined {
    const { all } = round;
    const { begins, ends } = all[n]!;
    const calm =
      all.length === 1 &&
      begins.year + begins.over / 2 <= lived.from &&
      ends.year - ends.over / 2 >= lived.to;
    if (calm) return lived;
    const years = this.#years(round, n, p, Math.max(from, lived.from), Math.min(to, lived.to));
    if (!years) return undefined;
    let [first, last] = years;
    // back through the settings before this one, as long as they have it as well
    for (let i = 0; i < 6 && first > lived.from; i++) {
      const just = first - moment(first);
      const before = this.at(round, p, just);
      if (before < 0 || !this.#same(all[before], sown, base, part, p)) break;
      // whoever comes first in this time tells of it
      if (just >= from) return undefined;
      first = this.#years(round, before, p, just, just)?.[0] ?? first;
    }
    for (let i = 0; i < 6 && last < lived.to; i++) {
      const just = last + moment(last);
      const after = this.at(round, p, just);
      if (after < 0 || !this.#same(all[after], sown, base, part, p)) break;
      last = this.#years(round, after, p, just, just)?.[1] ?? last;
    }
    const [a, b] = [Math.max(first, lived.from), Math.min(last, lived.to)];
    return a < b && a <= to && b >= from ? { seed: lived.seed, from: a, to: b } : undefined;
  }

  /** What is written about one spot at one date: the setting, and the patch of it. */
  rules(at: LonLat, year: number): Ruled | undefined {
    const p = fromLonLat(at);
    this.#goTo(p, 0, year);
    const round = this.#around(p, 0, year, year);
    const place = round.all[this.at(round, p, year)];
    return place && ruled(place.setting, this.patch(place, p), this.#above);
  }
  /** Which patch of a setting a spot is in, or something else, by its number. */
  patch({ ground }: Place, p: Vec): number {
    return ground.patch(p, this.inland(p), this.inLake, this.level);
  }

  /**
   * One tile, with everything that is on it at any time from one year to another. What does not last as long as `brief`
   * years is left out, because nobody could see it while time goes by so fast.
   */
  grow(cell: Cell, from: number, to: number, brief = 0, kept: readonly Kept[] = []): Tile | undefined {
    const middle = middleOf(cell);
    const wide = wideOf(cell.level, this.#radius);
    const reach = wide * 0.9;
    this.#goTo(middle, reach, (from + to) / 2, wide / (NET - 1));
    const round = this.#around(middle, reach, from, to);
    const { all } = round;
    const year = (from + to) / 2;
    const setting = all[this.at(round, middle, year)]?.setting;
    if (!setting) return undefined;
    const g = new Growing(this, cell, middle, round, this.#radius, from, to, kept);
    for (const [n, place] of all.entries()) {
      const { begins, ends, on } = place;
      if (begins.year - begins.over / 2 > to || ends.year + ends.over / 2 <= from) continue;
      if (!g.meets(n)) continue;
      for (const s of place.sown) {
        // it begins to show one level before it is all there
        if (s.first >= cell.level + 1 || s.life < brief || s.since > to || s.until < from) continue;
        if (s.plan) g.along(n, s, s.plan);
        else g.over(n, s);
      }
      // what lies under one that covers all of the land for all of the time is never seen
      const { where } = place.setting;
      const covers =
        begins.year + begins.over / 2 <= from &&
        ends.year - ends.over / 2 > to &&
        (where && 'at' in where
          ? this.#far(middle, place.middle!) + reach < where.within * (1 - EDGE)
          : !on || holds(on.codes, this.#codesOf(on.chart, middle, reach / this.#radius)));
      if (covers) break;
    }
    return {
      ...{ id: nameOf(cell), cell, level: cell.level, at: toLonLat(middle), wide },
      ...{ ground: g.ground, things: g.things(this.names), streets: g.streets() },
      ...{ setting, settings: all.map((k) => k.setting), above: this.#above, from, to, brief, since: 0 },
    };
  }
}

/** How far a change has come at a date, from 0 to 1. */
const gone = ({ year, over }: Turn, at: number): number =>
  over > 0 ? ease(0.5 + (at - year) / over) : +(at >= year);
/** How many years it took until a setting was as it is. */
function comes({ from, to, setting, on }: Stead): number {
  const map = on?.chart.chart;
  // one map gives way to the next everywhere at once
  if (map?.comes !== undefined && map.from === from) return map.comes;
  const long = Math.min(to, 2100) - from;
  const own = from === (setting.from ?? -Infinity) ? setting.comes : undefined;
  return own ?? (Number.isFinite(long) ? Math.max(0, long) / 10 : 0);
}
const meets = (a: ReadonlySet<number>, b: ReadonlySet<number>): boolean => {
  for (const x of a) if (b.has(x)) return true;
  return false;
};
const holds = (all: ReadonlySet<number>, some: ReadonlySet<number>): boolean => {
  for (const x of some) if (!all.has(x)) return false;
  return true;
};
/** Whether two of them are at the same place, one after the other. */
function sameSpot(a: Stead, b: Stead): boolean {
  if (a.on || b.on)
    return (
      !!a.on && !!b.on && a.on.chart.chart.name === b.on.chart.chart.name && meets(a.on.codes, b.on.codes)
    );
  const at = ({ setting: { where } }: Stead): string => (where && 'at' in where ? where.at.join() : '');
  return at(a) === at(b);
}
