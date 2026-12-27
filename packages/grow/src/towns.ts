import { EARTH, fromLonLat, type LonLat, toLonLat, type Vec } from './cells.ts';
import { land, mix } from './chance.ts';
import { type Flat, flatTo } from './lay.ts';
import type { Town, Towns } from './rules.ts';
import { ALWAYS, type Quiet, quietIn } from './tile.ts';

/**
 * The land round a town goes by it, as far as so many times from its middle to its edge and so many metres more. There it has
 * more fields and fewer woods than elsewhere, and no other town.
 */
const [TIMES, MORE] = [4, 1500];
/** The edge of a town winds by up to such a part of how far it is from the middle, in bends that are about so many times that. */
const [WINDS, BENDS] = [0.62, 0.9];
/** A town is left out where one cell of the net is so many times as wide as it is from its middle to its edge, or more. */
const FAINT = 1.4;
/**
 * A town becomes larger or smaller in steps of so much, all of it on New Year's Day, so that the ground does not have to be grown
 * anew all the time. The next step is not looked for further than so many years away.
 */
const [STEP, SOON] = [1.1, 60];
/** Where there is none yet, the ground takes notice of a new one from as far as if it were so wide, in metres. */
const NEW = 800;
/** The land is gentle where a town stands, but where it was not looked for it is as it is: that far out from the middle, in metres. */
const [LEAST, MOST] = [400, 4000];
/** On a net with wider cells than this nobody can tell, in metres. */
const TELLS = 1200;

/** A town as it stood at one date. */
export interface Stood {
  /** Its number in the list of all. */
  readonly of: number;
  readonly at: Vec;
  /** From its middle to its edge, in metres. */
  readonly round: number;
  /** A number that is only its own. */
  readonly seed: number;
}

/** From its middle to its edge, as a town is drawn in a year, in metres. */
function roundIn(town: Town, year: number): number {
  const round = wideIn(town, year) / 2;
  return round && STEP ** Math.round(Math.log(round) / Math.log(STEP));
}
/** How wide a town was in a year, in metres. */
export function wideIn({ wide }: Town, year: number): number {
  let i = wide.length - 1;
  while (i >= 0 && wide[i]![0] > year) i--;
  if (i < 0) return 0;
  const [from, a] = wide[i]!;
  const next = wide[i + 1];
  if (!next) return a;
  const [to, b] = next;
  const part = (year - from) / (to - from);
  // nothing cannot grow by shares
  return a && b ? a * (b / a) ** part : a + (b - a) * part;
}

/** A setting for one spot that says itself what the town there is like. */
export interface Own {
  readonly at: Vec;
  readonly within: number;
  readonly from: number;
  readonly to: number;
}

/** All towns that are known, ready to be asked for those near a place. */
export class Towned {
  readonly #radius: number;
  readonly #own: readonly Own[];
  readonly #all: readonly {
    readonly town: Town;
    readonly at: Vec;
    readonly seed: number;
    /** From its middle to its edge when it was largest, in metres. The land lies as it does whether the town is there yet or not. */
    readonly most: number;
    /** How large it was when it was last asked about, and the years in which it was so large. */
    round: number;
    quiet: Quiet;
  }[];
  /** The years round the date that was asked about last in which none of those that `near` found has another size. */
  quiet: Quiet = ALWAYS;

  constructor({ all }: Towns, radius: number, own: readonly Own[] = []) {
    [this.#radius, this.#own] = [radius, own];
    this.#all = all.map((town) => ({
      ...{ town, at: fromLonLat(town.at) },
      // by where it is, so that it stays as it is when others are added
      seed: mix(Math.round(town.at[0] * 1e4), Math.round(town.at[1] * 1e4), 0x70),
      most: Math.max(...town.wide.map(([, wide]) => wide)) / 2,
      ...{ round: 0, quiet: [0, 0] },
    }));
  }
  /** How large one was at a date. */
  #roundAt(of: number, date: number): number {
    const one = this.#all[of]!;
    if (date < one.quiet[0] || date >= one.quiet[1]) {
      const { town } = one;
      const [first, last] = [town.wide[0]?.[0] ?? Number.POSITIVE_INFINITY, town.wide.at(-1)?.[0] ?? 0];
      const year = Math.floor(date);
      one.round = date < first ? 0 : roundIn(town, year);
      let [since, until] = date < first ? [Number.NEGATIVE_INFINITY, first] : [year, year + 1];
      while (until < year + SOON && roundIn(town, until) === one.round) until++;
      while (since > year - SOON && roundIn(town, since - 1) === one.round) since--;
      if (year >= last) until = Number.POSITIVE_INFINITY;
      one.quiet = [since, until];
    }
    return one.round;
  }
  /**
   * Those that have something to do with a round piece of ground at a date, for a net with such cells. `year` is the one that
   * the settings there are for.
   */
  near(p: Vec, wide: number, date: number, cell = 0, year = date): readonly Stood[] {
    const out: Stood[] = [];
    this.quiet = ALWAYS;
    // nothing is further than this, however large it is
    const most = 1 - ((wide + 4e5) / this.#radius) ** 2 / 2;
    for (let of = 0; of < this.#all.length; of++) {
      const { at, seed } = this.#all[of]!;
      const cos = p[0] * at[0] + p[1] * at[1] + p[2] * at[2];
      if (cos < most) continue;
      const round = this.#roundAt(of, date);
      if (cell > (round || NEW) * FAINT) continue;
      const far = this.#radius * Math.sqrt(Math.max(0, 2 - 2 * cos));
      if (far >= wide + reachOf(round || NEW) || (round && this.#drawn(at, round, year))) continue;
      this.quiet = quietIn(this.quiet, date, this.#all[of]!.quiet);
      if (round) out.push({ of, at, round, seed });
    }
    return out;
  }
  /** Where the land is gentle because there is a town at some time, near a round piece of ground and for a net with such cells. */
  flats(p: Vec, wide: number, cell: number): readonly Flat[] {
    if (cell > TELLS) return [];
    const out: Flat[] = [];
    const most = 1 - ((wide + flatTo(MOST)) / this.#radius) ** 2 / 2;
    for (const { at, most: large } of this.#all) {
      const cos = p[0] * at[0] + p[1] * at[1] + p[2] * at[2];
      if (cos < most) continue;
      const round = Math.min(MOST, Math.max(LEAST, large));
      if (this.#radius * Math.sqrt(Math.max(0, 2 - 2 * cos)) < wide + flatTo(round)) out.push({ at, round });
    }
    return out;
  }
  /** Whether a setting is about that town alone. It is if it goes no further than the land that goes by the town. */
  #drawn(at: Vec, round: number, year: number): boolean {
    return this.#own.some(({ at: b, within, from, to }) => {
      if (year < from || year >= to || within > reachOf(round)) return false;
      return Math.hypot(at[0] - b[0], at[1] - b[1], at[2] - b[2]) * this.#radius < within;
    });
  }
}
const reachOf = (round: number): number => round * (1 + TIMES) + MORE;

/** The towns near a piece of ground, as one spot after another is asked about. */
export class Nearest {
  readonly #radius: number;
  #spot: Vec | undefined;
  #towns: readonly Stood[] = [];
  /** The town that the last spot has most to do with, if there is one near. */
  town: Stood | undefined;
  /** How far that spot is inside it, in metres. It is less than nothing outside. */
  deep = Number.NEGATIVE_INFINITY;
  /** How much the land there goes by it, from 0 to 1 at its edge. */
  close = 0;

  constructor(radius: number) {
    this.#radius = radius;
  }
  look(p: Vec, towns: readonly Stood[]): this {
    if (p === this.#spot && towns === this.#towns) return this;
    [this.#spot, this.#towns] = [p, towns];
    [this.town, this.deep, this.close] = [undefined, Number.NEGATIVE_INFINITY, 0];
    for (const t of towns) {
      const { at, round, seed } = t;
      const [x, y, z] = [p[0] - at[0], p[1] - at[1], p[2] - at[2]];
      const far = Math.hypot(x, y, z) * this.#radius;
      const near = Math.min(1, Math.max(0, 1 - (far - round) / (reachOf(round) - round)));
      if (!near) continue;
      // told from its middle, so that it keeps its shape while it grows
      const s = this.#radius / (round * BENDS);
      const by = WINDS * land(x * s, y * s, z * s, seed, 4);
      const deep = round * (1 + by) - far;
      if (deep > this.deep) [this.town, this.deep] = [t, deep];
      this.close = Math.max(this.close, near);
    }
    return this;
  }
}

/**
 * Tells on the ground of which known town a spot lies at a date, by its number in the list. It goes by the same winding edge that
 * the ground is drawn with.
 */
export function townFinder(towns: Towns, radius = EARTH): (at: LonLat, year: number) => number | undefined {
  const [all, nearest] = [new Towned(towns, radius), new Nearest(radius)];
  return (at, year) => {
    const p = fromLonLat(at);
    const { town, deep } = nearest.look(p, all.near(p, 0, year, 0));
    return deep > 0 ? town!.of : undefined;
  };
}

/** Which way it is from one spot to the middle of a town, in degrees from east to north. */
export function towards(p: Vec, { at }: Stood): number {
  const [[a, b], [x, y]] = [toLonLat(p), toLonLat(at)];
  const over = ((((x - a + 180) % 360) + 360) % 360) - 180;
  return (Math.atan2(y - b, over * Math.cos((b * Math.PI) / 180)) * 180) / Math.PI;
}
