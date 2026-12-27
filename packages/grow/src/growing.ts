import {
  areaAt,
  type Cell,
  cellAt,
  type Frame,
  frameAt,
  fromLonLat,
  inFrame,
  middleOf,
  nameOf,
  pointOf,
  SIDE,
  sideOf,
  type Vec,
  wideOf,
} from './cells.ts';
import { between, mix, share } from './chance.ts';
import { ABOVE, asideOf, KNOWN, RIVERS } from './ground.ts';
import { LOOKS } from './rules.ts';
import type { Around, Place, Seeds } from './seeds.ts';
import { has, type Lived, livedIn, pick, ROOM, type Sown } from './sown.ts';
import { Plan } from './streets.ts';
import type { Kept, Square, Things, Tile } from './tile.ts';
import { type Stood, towards } from './towns.ts';

/** So many points along each side of a tile are looked at for the ground. */
export const NET = 33;
/** On a tile that is no wider than this the ground is smooth, in metres. */
const SMOOTH = 600;
/** A town without a middle has its streets one way in a square of about this level, which is some 9 km wide. */
const TOWN = 10;
/** One that is known and has grown by itself has quarters, each with its streets one way, in squares that are some 1 km wide. */
const QUARTER = 13;
/** On a tile that is wider than this nobody asks for the squares of a town, in metres. */
const SQUARED = 4000;
/** A great building takes up at most so much of the side of its square, and so much of the way to the other side. */
const [BESIDE, BEFORE] = [0.9, 0.5];
/** Nothing that was built without a plan reaches further than this, in metres. */
const REACH = 40;
/** Bare rock and snow change to what is beside them in pieces of about so many metres. */
const ZONED = 150;
/** What is further than this is just far, in metres. */
const FAR = 1e6;
/** Where the streets run one way: round some spot, or in one square of the ground. */
interface Quarter {
  readonly plan: Plan;
  readonly cell: Cell | undefined;
  /** The known town that it is a part of. */
  readonly town: Stood | undefined;
  /** What tells its plots from those with the same numbers in another one. */
  readonly seed: number;
}
/** Whether a spot is in a quarter. */
function inQuarter({ cell }: Quarter, p: Vec): boolean {
  if (!cell) return true;
  const [side, s, t] = sideOf(p);
  const many = 2 ** cell.level;
  return side === cell.side && Math.floor(s * many) === cell.i && Math.floor(t * many) === cell.j;
}
/** From where to where something goes along the streets, and across them, in metres. */
type Ends = readonly [readonly [number, number], readonly [number, number]];
const COLUMNS = ['kind', 'x', 'y', 'z', 'high', 'wide', 'turn', 'rank', 'from', 'to', 'seed'] as const;

/** A tile while it is being grown. */
export class Growing {
  readonly ground = {
    n: NET,
    at: new Float32Array(NET * NET * 3),
    cover: new Uint8Array(NET * NET * 4),
    bare: new Uint8Array(NET * NET * 4),
    soft: new Uint8Array(NET * NET),
    bank: new Float32Array(NET * NET),
    aside: new Float32Array(NET * NET * 4).fill(FAR),
    half: new Float32Array(NET * NET * 4),
    shore: new Float32Array(NET * NET).fill(FAR),
    /** Which of the settings each point of the net is in. */
    whose: new Int8Array(NET * NET),
    patch: new Int8Array(NET * NET),
  };
  readonly #seeds: Seeds;
  readonly #frame: Frame;
  readonly #cell: Cell;
  /** So many tiles of this level lie along a side of the cube, and so wide is one of them. */
  readonly #parts: number;
  readonly #wide: number;
  readonly #radius: number;
  readonly #around: Around;
  readonly #all: readonly Place[];
  readonly #span: readonly [number, number];
  readonly #kept: readonly { readonly p: Vec; readonly wide: number }[];
  readonly #rows: number[][] = COLUMNS.map(() => []);
  readonly #quarters = new Map<string, Quarter>();

  constructor(
    seeds: Seeds,
    cell: Cell,
    middle: Vec,
    around: Around,
    radius: number,
    from: number,
    to: number,
    kept: readonly Kept[],
  ) {
    [this.#seeds, this.#cell, this.#frame] = [seeds, cell, frameAt(middle)];
    [this.#around, this.#all, this.#radius, this.#span] = [around, around.all, radius, [from, to]];
    this.#met = new Uint8Array(around.all.length);
    this.#kept = kept.map((k) => ({ p: fromLonLat(k.at), wide: k.wide }));
    this.#parts = 2 ** cell.level;
    this.#wide = wideOf(cell.level, radius);
    this.#net((from + to) / 2);
  }
  /** A point of the tile. `a` and `b` go from 0 to 1 along its sides. */
  #point(a: number, b: number): Vec {
    const { side, i, j } = this.#cell;
    return pointOf(side, (i + a) / this.#parts, (j + b) / this.#parts);
  }

  /**
   * Looks at the ground, at every point of the net. Where that is much finer than the hills and the patches are, only every
   * eighth point is looked at, and what lies between is taken from those.
   */
  #net(year: number): void {
    const { at, patch, cover, bare, soft, bank, aside, half, shore } = this.ground;
    const cell = this.#wide / (NET - 1);
    const all = this.#all;
    const parts = new Float64Array(all.length);
    const looks = new Uint8Array(LOOKS.length);
    const step = this.#wide < SMOOTH ? 8 : 1;
    const turning = this.#seeds.turning(this.#around, year, cell);
    const look = (a: number, b: number): void => {
      const k = b * NET + a;
      const p = this.#point(a / (NET - 1), b / (NET - 1));
      const n = this.#seeds.at(this.#around, p, year);
      const inland = this.#seeds.inland(p);
      const lake = this.#seeds.inLake;
      const place = all[n];
      const [x, y] = inFrame(this.#frame, p, this.#radius);
      this.ground.whose[k] = n;
      shore[k] = Math.min(FAR, inland);
      patch[k] = place ? place.ground.read(p, cell, looks, inland, lake, this.#seeds.level) : -1;
      bank[k] = place?.ground.bank(p, inland, cell) ?? Number.POSITIVE_INFINITY;
      // a river goes on a little way into the sea, or it would end before it gets there
      const mouth = place?.sea && inland > -3 * cell;
      const { river } = this.#seeds;
      for (let i = 0; place && i < 4; i++) {
        let [far, by] = [place.ground.aside[i]!, place.ground.half(i)];
        if (mouth && i < 3) [far, by] = [asideOf(i, p, this.#radius, cell), RIVERS[i]!.wide / 2];
        if (mouth && i < KNOWN && river) {
          river.look(p);
          [far, by] = [river.aside[i]!, river.half[i]!];
        }
        // halfway between two known rivers the side changes, and there must be none between those two points of the net
        if (i < KNOWN && river && Math.abs(far) - by > cell * step * 1.5) by = 0;
        aside[k * 4 + i] = Math.min(FAR, Math.max(-FAR, far));
        half[k * 4 + i] = by;
      }
      this.#seeds.parts(this.#around, p, year, parts);
      let [high, blurred, turns] = [0, 0, false];
      for (let i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        this.#met[i] = 1;
        turns ||= turning[i]!;
        high += parts[i]! * all[i]!.ground.height(p, inland, cell, this.#seeds.level);
        blurred += parts[i]! * all[i]!.ground.blurred(cell);
      }
      // from far off the border between two settings is not ragged but soft
      if ((blurred > 0.5 || turns) && place && parts[n]! < 0.999)
        this.#mix(p, cell, parts, looks, inland, lake);
      cover.set(looks.subarray(0, 4), k * 4);
      bare.set(looks.subarray(4), k * 4);
      soft[k] = 255 * blurred;
      at[k * 3] = x;
      at[k * 3 + 1] = y;
      at[k * 3 + 2] = high;
    };
    for (let b = 0; b < NET; b += step) for (let a = 0; a < NET; a += step) look(a, b);
    if (step === 1) return;
    let same = true;
    for (let b = 0; b < NET; b += step) {
      for (let a = 0; a < NET; a += step) {
        const k = b * NET + a;
        if (patch[k] !== patch[0] || this.ground.whose[k] !== this.ground.whose[0]) same = false;
        if (Math.abs(shore[k]!) < cell * step) same = false;
      }
    }
    for (let b = 0; b < NET; b++) {
      for (let a = 0; a < NET; a++) {
        if (!(a % step || b % step)) continue;
        if (same) this.#fill(a, b, step);
        else look(a, b);
      }
    }
  }
  /** Gives a point of the net something of each of the settings that meet there. */
  #mix(p: Vec, cell: number, parts: Float64Array, looks: Uint8Array, inland: number, lake: boolean): void {
    const sum = new Float64Array(looks.length);
    parts.forEach((part, n) => {
      if (!part) return;
      this.#all[n]!.ground.read(p, cell, looks, inland, lake, this.#seeds.level);
      for (let c = 0; c < looks.length; c++) sum[c]! += part * looks[c]!;
    });
    looks.set(sum);
  }
  /** Which of the settings round it the tile really meets. */
  readonly #met: Uint8Array;
  /** Whether any of the ground of a setting is on the tile, as far as it goes by the maps. */
  meets(n: number): boolean {
    return !this.#all[n]!.on || this.#met[n] === 1;
  }
  /** Takes a point of the net from the four round it that were looked at. */
  #fill(a: number, b: number, step: number): void {
    const { at, cover, bare, soft, patch, bank, aside, half, shore } = this.ground;
    const k = b * NET + a;
    const x = Math.min(NET - 1 - step, a - (a % step));
    const y = Math.min(NET - 1 - step, b - (b % step));
    const u = (a - x) / step;
    const v = (b - y) / step;
    const [p, q, r, s] = [y * NET + x, y * NET + x + step, (y + step) * NET + x, (y + step) * NET + x + step];
    const between4 = (from: Float32Array | Uint8Array, many: number, c: number): number =>
      (from[p * many + c]! * (1 - u) + from[q * many + c]! * u) * (1 - v) +
      (from[r * many + c]! * (1 - u) + from[s * many + c]! * u) * v;
    for (let c = 0; c < 3; c++) at[k * 3 + c] = between4(at, 3, c);
    for (let c = 0; c < 4; c++) {
      cover[k * 4 + c] = between4(cover, 4, c);
      bare[k * 4 + c] = between4(bare, 4, c);
      aside[k * 4 + c] = between4(aside, 4, c);
      half[k * 4 + c] = between4(half, 4, c);
    }
    bank[k] = bank[p] === Number.POSITIVE_INFINITY ? bank[p] : between4(bank, 1, 0);
    shore[k] = between4(shore, 1, 0);
    soft[k] = soft[p]!;
    patch[k] = patch[p]!;
    this.ground.whose[k] = this.ground.whose[p]!;
  }

  /** Which patch of one setting a spot is in. If all the points of the net round it say the same, so does it. */
  #patch(n: number, p: Vec, s: number, t: number): number {
    const { ground, setting } = this.#all[n]!;
    const a = (s * this.#parts - this.#cell.i) * (NET - 1);
    const b = (t * this.#parts - this.#cell.j) * (NET - 1);
    const x = Math.min(NET - 2, Math.max(0, Math.floor(a)));
    const y = Math.min(NET - 2, Math.max(0, Math.floor(b)));
    const k = y * NET + x;
    const { patch, shore } = this.ground;
    const whose = this.ground.whose;
    if (whose[k] === n && whose[k + 1] === n && whose[k + NET] === n && whose[k + NET + 1] === n) {
      const is = patch[k]!;
      const cell = this.#wide / (NET - 1);
      const same = patch[k + 1] === is && patch[k + NET] === is && patch[k + NET + 1] === is;
      const wide = is >= 0 ? setting.patches[is]!.wide : is <= ABOVE ? ZONED : 0;
      // a small town can lie between the points of the net
      const plain = cell * 3 < wide && !ground.towns.some((t) => t.round < cell * 2);
      if (same && plain && (!ground.wet[0] || this.#dry(k, a - x, b - y))) {
        // near a shore it has to be asked exactly
        const least = Math.min(shore[k]!, shore[k + 1]!, shore[k + NET]!, shore[k + NET + 1]!);
        const most = Math.max(shore[k]!, shore[k + 1]!, shore[k + NET]!, shore[k + NET + 1]!);
        if (least > cell * 2.5 + 200 || most < -cell * 2.5) return is;
      }
    }
    return this.#seeds.patch(this.#all[n]!, p);
  }
  /** Whether no river that nobody wrote down runs between the points of the net there. */
  #dry(k: number, u: number, v: number): boolean {
    const { aside, half } = this.ground;
    for (let i = 0; i < 4; i++) {
      const [p, q] = [k * 4 + i, (k + NET) * 4 + i];
      const above = aside[p]! + (aside[p + 4]! - aside[p]!) * u;
      const off = above + (aside[q]! + (aside[q + 4]! - aside[q]!) * u - above) * v;
      if (Math.abs(off) < half[p]! + 2) return false;
    }
    return true;
  }
  /** How high the ground is as it is drawn, so that everything stands on it. */
  #high(s: number, t: number): number {
    const a = Math.min(NET - 1, Math.max(0, (s * this.#parts - this.#cell.i) * (NET - 1)));
    const b = Math.min(NET - 1, Math.max(0, (t * this.#parts - this.#cell.j) * (NET - 1)));
    const x = Math.min(NET - 2, Math.floor(a));
    const y = Math.min(NET - 2, Math.floor(b));
    const [u, v, k, { at }] = [a - x, b - y, (y * NET + x) * 3 + 2, this.ground];
    const low = at[k]! + (at[k + 3]! - at[k]!) * u;
    return low + (at[k + NET * 3]! + (at[k + NET * 3 + 3]! - at[k + NET * 3]!) * u - low) * v;
  }

  /** Sows one kind over the squares of the ground. */
  over(n: number, sown: Sown): void {
    const { side, level, i, j } = this.#cell;
    const { level: own, salt, since, until } = sown;
    const top = Math.min(own, level + ROOM);
    // where one square holds the whole tile, it is only looked at once
    const many = 2 ** Math.max(0, top - level);
    const down = 2 ** Math.max(0, level - top);
    for (let b = 0; b < many; b++) {
      for (let a = 0; a < many; a++) {
        const x = down > 1 ? Math.floor(i / down) : i * many + a;
        const y = down > 1 ? Math.floor(j / down) : j * many + b;
        if (!this.#finds(x, y, top, sown)) continue;
        const [u, v] = [this.#u, this.#v];
        const base = mix(u, v, side * 32 + own, salt);
        let rank = -1;
        for (const lived of livedIn(base, sown.life, ...this.#span)) {
          const { seed } = lived;
          if (lived.from < since || lived.to > until) continue;
          const s = (u + 0.06 + 0.88 * share(seed, 5)) / 2 ** own;
          const t = (v + 0.06 + 0.88 * share(seed, 6)) / 2 ** own;
          if (down > 1 && !this.#holds(s, t)) continue;
          const p = pointOf(side, s, t);
          if (this.#all.length > 1 && !this.#seeds.has(this.#all[n]!, p)) continue;
          if (this.#patch(n, p, s, t) !== sown.patch) continue;
          const stood = this.#seeds.stay(
            this.#around,
            n,
            sown,
            base,
            partAt(sown, u, v),
            p,
            lived,
            this.#span,
          );
          if (!stood) continue;
          if (rank < 0) rank = this.#rank(x, y, top, sown);
          this.#put(n, sown, p, stood, rank - ROOM);
        }
      }
    }
  }
  #holds(s: number, t: number): boolean {
    return Math.floor(s * this.#parts) === this.#cell.i && Math.floor(t * this.#parts) === this.#cell.j;
  }
  /**
   * Looks for the one that stands for a square when it is seen from so far off that there is only room for one. It is the
   * first that there is in one of the four squares in it, and so on. Leaves its own square in `u` and `v`.
   */
  #finds(x: number, y: number, level: number, sown: Sown): boolean {
    const { side } = this.#cell;
    if (level === sown.level) {
      [this.#u, this.#v] = [x, y];
      return has(mix(x, y, side * 32 + level, sown.salt), partAt(sown, x, y));
    }
    const first = pick(x, y, side, level, sown.salt);
    const tries = level >= sown.level - sown.deep ? 4 : 1;
    for (let k = 0; k < tries; k++) {
      const c = (first + k) & 3;
      if (this.#finds(x * 2 + (c & 1), y * 2 + (c >> 1), level + 1, sown)) return true;
    }
    return false;
  }
  #u = 0;
  #v = 0;
  /** The level of the widest square that something stands for, if it stands for one of level `top`. */
  #rank(x: number, y: number, top: number, sown: Sown): number {
    const [own, other] = [this.#u, this.#v];
    let [u, v, l] = [x, y, top];
    while (l > 0) {
      if (l - 1 >= sown.level - sown.deep) {
        this.#finds(u >> 1, v >> 1, l - 1, sown);
        if (this.#u !== own || this.#v !== other) break;
      } else if (pick(u >> 1, v >> 1, this.#cell.side, l - 1, sown.salt) !== (u & 1) + (v & 1) * 2) break;
      u >>= 1;
      v >>= 1;
      l--;
    }
    return l;
  }

  /** The streets at one spot. Each town has its own, but a setting that is for one spot has one plan for all that it makes up. */
  #quarterAt(n: number, patch: number, p: Vec): Quarter {
    const { ground, setting } = this.#all[n]!;
    const town = patch === ground.built ? ground.near(p).town : undefined;
    if (!town) return this.#ownOf(n, patch) ?? this.#quarter(n, patch, cellAt(p, TOWN), undefined);
    if (setting.patches[patch]!.plan!.streets !== 'grown') return this.#laid(n, patch, town.at, town);
    return this.#quarter(n, patch, cellAt(p, QUARTER), town);
  }
  /** The plan of a setting that is for one spot. */
  #ownOf(n: number, patch: number): Quarter | undefined {
    const { ground, setting } = this.#all[n]!;
    const { at } = setting.patches[patch]!.plan!;
    const middle = at ? fromLonLat(at) : ground.middle;
    return middle && this.#laid(n, patch, middle, undefined);
  }
  /** The streets of a town that was laid out all at once, from its middle. */
  #laid(n: number, patch: number, middle: Vec, town: Stood | undefined): Quarter {
    const name = `${n} ${patch} ${town?.seed}`;
    let q = this.#quarters.get(name);
    if (!q) {
      const plan = new Plan(this.#all[n]!.setting.patches[patch]!.plan!, frameAt(middle), this.#radius);
      q = { plan, cell: undefined, town, seed: town?.seed ?? 7 };
      this.#quarters.set(name, q);
    }
    return q;
  }
  /** The streets in one square of the ground. In a town that is known they run to its middle, and across that. */
  #quarter(n: number, patch: number, cell: Cell, town: Stood | undefined): Quarter {
    const name = `${n} ${patch} ${nameOf(cell)}`;
    let q = this.#quarters.get(name);
    if (!q) {
      const middle = middleOf(cell);
      const seed = mix(cell.i, cell.j, cell.side);
      const turn = town ? towards(middle, town) : share(seed, 3) * 90;
      const { plan } = this.#all[n]!.setting.patches[patch]!;
      q = {
        plan: new Plan(plan!, frameAt(middle), this.#radius, turn),
        ...{ cell, town, seed: town ? seed : 7 },
      };
      this.#quarters.set(name, q);
    }
    return q;
  }
  /** The streets as they cross the middle of the tile, if any of it is in a town. */
  streets(): Tile['streets'] {
    const { patch: patches, whose } = this.ground;
    const planned = (patch: number, i: number): boolean =>
      !!this.#all[whose[i]!]?.setting.patches[patch]?.plan;
    // a town that is known comes before a village beside it
    const known = patches.findIndex(
      (patch, i) =>
        planned(patch, i) &&
        !!this.#all[whose[i]!]!.ground.towns.length &&
        patch === this.#all[whose[i]!]!.ground.built,
    );
    const k = known < 0 ? patches.findIndex(planned) : known;
    if (k < 0) return undefined;
    const [n, patch] = [whose[k]!, patches[k]!];
    const streets = this.#all[n]!.setting.patches[patch]!.plan!;
    const { plan } = this.#quarterAt(n, patch, this.#frame.at);
    const [x, y] = plan.on(this.#frame.at);
    const [over, up] = [streets.block[0] + streets.street, streets.block[1] + streets.street];
    const from = (a: number, b: number): number => a - Math.floor(a / b) * b;
    return { turn: plan.turn, wide: streets.street, over, up, x: from(x, over), y: from(y, up) };
  }
  /** Puts houses along the streets of every quarter that is on the tile. */
  along(n: number, sown: Sown): void {
    const { side, level, i, j } = this.#cell;
    const first = this.#quarterAt(n, sown.patch, this.#frame.at);
    const known = this.#townsOf(n, sown.patch);
    if (!known.length && (!first.cell || level >= TOWN)) {
      this.#along(n, sown, first);
      return;
    }
    const done = new Set<Quarter>();
    const add = (q: Quarter): void => {
      if (!done.has(q)) this.#along(n, sown, q);
      done.add(q);
    };
    /** Goes through the squares of a level that are on the tile, or that the tile is on. */
    const squares = (own: number, look: (cell: Cell) => void): void => {
      const many = 2 ** Math.max(0, own - level);
      const down = 2 ** Math.max(0, level - own);
      for (let b = 0; b < many; b++)
        for (let a = 0; a < many; a++)
          look({
            ...{ side, level: own },
            ...{ i: Math.floor((i * many + a) / down), j: Math.floor((j * many + b) / down) },
          });
    };
    // no made-up town is near a known one, but both can be on one large tile
    const one = this.#ownOf(n, sown.patch);
    if (one) add(one);
    else squares(TOWN, (cell) => add(this.#quarter(n, sown.patch, cell, undefined)));
    const grown = this.#all[n]!.setting.patches[sown.patch]!.plan!.streets === 'grown';
    const wide = wideOf(QUARTER, this.#radius);
    for (const town of known) {
      if (!grown) add(this.#quarterAt(n, sown.patch, town.at));
      else
        squares(QUARTER, (cell) => {
          const p = middleOf(cell);
          const far = Math.hypot(p[0] - town.at[0], p[1] - town.at[1], p[2] - town.at[2]) * this.#radius;
          if (far < town.round * 1.7 + wide) add(this.#quarter(n, sown.patch, cell, town));
        });
    }
  }
  /** The known towns near the tile, if this is the patch that they are made of. */
  #townsOf(n: number, patch: number): readonly Stood[] {
    const { ground } = this.#all[n]!;
    return patch === ground.built ? ground.towns : [];
  }
  #along(n: number, sown: Sown, quarter: Quarter): void {
    const ends = this.#endsOf(quarter);
    if (!ends) return;
    if (sown.great) this.#great(n, sown, quarter, ends);
    else {
      this.#houses(n, sown, quarter, ends);
      if (sown.open && this.#wide < SQUARED) this.#opens(n, sown, quarter, ends);
    }
  }
  /** From where to where the tile goes, in metres along and across the streets of a quarter that is on it. */
  #endsOf({ plan, cell: square, town }: Quarter): Ends | undefined {
    const { side, level, i, j } = this.#cell;
    // of a square that is smaller than the tile only that is gone through
    const small = square && square.level > level ? square : undefined;
    const many = small ? 2 ** small.level : this.#parts;
    const [i0, j0] = small ? [small.i, small.j] : [i, j];
    const corners = [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ].map(([a, b]) => plan.on(pointOf(side, (i0 + a!) / many, (j0 + b!) / many)));
    // and of a town that was laid out all at once no more than there is of it
    const room = town && !square ? town.round * 1.7 : Number.POSITIVE_INFINITY;
    const ends = [0, 1].map((k) => {
      const all = corners.map((c) => c[k]!);
      return [Math.max(-room, Math.min(...all)), Math.min(room, Math.max(...all))] as const;
    }) as [Ends[0], Ends[1]];
    return ends.some(([a, b]) => a > b) ? undefined : ends;
  }
  /** Whether a spot is on this tile. */
  #here(p: Vec): boolean {
    const [side, s, t] = sideOf(p);
    return side === this.#cell.side && this.#holds(s, t);
  }
  /** Whether a spot is in a patch of a town, and in that very town. */
  #built(n: number, patch: number, town: Stood | undefined, p: Vec): boolean {
    const [, s, t] = sideOf(p);
    if (this.#patch(n, p, s, t) !== patch) return false;
    if (!this.#townsOf(n, patch).length) return true;
    const { town: whose, deep } = this.#all[n]!.ground.near(p);
    return (deep > 0 ? whose : undefined) === town;
  }
  /** Goes through the places of a quarter that the tile touches, for those that are left open, and says where their middle is. */
  *#places(
    { open }: Sown,
    { plan, seed }: Quarter,
    [[x0, x1], [y0, y1]]: Ends,
  ): Generator<{ readonly base: number; readonly x: number; readonly y: number }> {
    const [[a0, b0], [a1, b1]] = [plan.block(x0, y0), plan.block(x1, y1)];
    for (let b = b0; b <= b1; b++) {
      for (let a = a0; a <= a1; a++) {
        const base = mix(a, b, seed, open!.salt);
        if (!has(base, open!.part)) continue;
        const [x, y] = plan.middle(a, b);
        yield { base, x, y };
      }
    }
  }
  /** Whether there is a square round its middle. No part of it may be in a river, or beyond the last houses. */
  #whole(n: number, { patch }: Sown, quarter: Quarter, x: number, y: number): boolean {
    const { plan, town } = quarter;
    const p = plan.off(x, y);
    if (!inQuarter(quarter, p) || (this.#all.length > 1 && !this.#seeds.has(this.#all[n]!, p))) return false;
    const [long, deep] = [plan.long / 2, plan.deep / 2];
    return (
      this.#built(n, patch, town, p) &&
      [-1, 1].every((u) =>
        [-1, 1].every((v) => this.#built(n, patch, town, plan.off(x + u * long, y + v * deep))),
      )
    );
  }
  /** Writes down where the squares are that have their middle on the tile, for whoever looks for a place to stand. */
  #opens(n: number, sown: Sown, quarter: Quarter, ends: Ends): void {
    const { plan } = quarter;
    const { street } = this.#all[n]!.setting.patches[sown.patch]!.plan!;
    for (const { base, x, y } of this.#places(sown, quarter, ends)) {
      const p = plan.off(x, y);
      if (!this.#here(p) || !this.#whole(n, sown, quarter, x, y)) continue;
      if (this.#seeds.at(this.#around, p, this.#date) !== n) continue;
      const [east, north] = inFrame(this.#frame, p, this.#radius);
      const { turn, long, deep } = plan;
      this.squares.set(`${n} ${sown.patch} ${base}`, {
        ...{ at: [east, north], turn, long, deep, street },
        great: undefined,
      });
    }
  }
  /** The year in the middle of its time. */
  get #date(): number {
    return (this.#span[0] + this.#span[1]) / 2;
  }
  /** The squares of all towns on the tile, by what tells them. */
  readonly squares = new Map<string, Square>();
  /** Puts a great building at one side of some of the squares. */
  #great(n: number, sown: Sown, quarter: Quarter, ends: Ends): void {
    const { plan } = quarter;
    // it looks back from its side over the rest of the square
    const turn = plan.turn + (plan.side / 2 + 1) * Math.PI;
    const [side, room] = plan.side % 2 ? [plan.long, plan.deep] : [plan.deep, plan.long];
    for (const { base, x, y } of this.#places(sown, quarter, ends)) {
      if (!has(base, sown.part)) continue;
      const name = `${n} ${sown.patch} ${base}`;
      let whole: boolean | undefined;
      for (const lived of livedIn(base, sown.life, ...this.#span)) {
        const number = kindOf(sown, lived.seed);
        const by = this.#seeds.kinds[number]!.deep ?? 1;
        const most = Math.min(side * BESIDE, (room * BEFORE) / by);
        const [high, wide] = this.#sizeOf(number, lived.seed, most);
        const off = ((room - wide * by) / 2) * (plan.side < 2 ? 1 : -1);
        const p = plan.side % 2 ? plan.off(x, y + off) : plan.off(x + off, y);
        // it stands on the tile that has its own place, which need not be the one with the middle of the square
        const [stands, square] = [this.#here(p), this.squares.get(name)];
        if (!inQuarter(quarter, p) || (!stands && !square)) continue;
        whole ??= this.#whole(n, sown, quarter, x, y);
        if (!whole) break;
        const stood = this.#seeds.stay(this.#around, n, sown, base, sown.part, p, lived, this.#span);
        if (!stood) continue;
        if (stands) this.#put(n, sown, p, stood, 0, turn, most);
        if (!square || stood.from > this.#date || stood.to < this.#date) continue;
        const [east, north] = inFrame(this.#frame, p, this.#radius);
        this.squares.set(name, {
          ...square,
          great: { at: [east, north], turn, high, wide, deep: wide * by },
        });
      }
    }
  }
  /** Puts houses at the front of the plots of a quarter. */
  #houses(n: number, sown: Sown, quarter: Quarter, ends: Ends): void {
    const { side, level } = this.#cell;
    const { plan, cell: square, town, seed: own } = quarter;
    const { ground } = this.#all[n]!;
    const others = this.#townsOf(n, sown.patch).length > 0;
    const small = square && square.level > level ? square : undefined;
    const many = small ? 2 ** small.level : this.#parts;
    const [low, high] = [plan.number(ends[0][0], ends[1][0]), plan.number(ends[0][1], ends[1][1])];
    // so many plots, each way, are told by one of them
    const finest = Math.log2((SIDE * this.#radius) / plan.wide);
    const up = Math.max(0, Math.floor(finest - level - ROOM));
    const [x0, x1, y0, y1] = [0, 1].flatMap((k) => [
      Math.floor(low[k]! / 2 ** up - 0.1),
      Math.floor(high[k]! / 2 ** up + 0.1),
    ]) as [number, number, number, number];
    const part = (sown.part * 4 ** sown.level * plan.wide ** 2) / (SIDE * this.#radius) ** 2;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let [u, v] = [x, y];
        for (let l = up; l > 0; l--) {
          const c = pick(u, v, own, l, sown.salt);
          [u, v] = [u * 2 + (c & 1), v * 2 + (c >> 1)];
        }
        const base = mix(u, v, own, sown.salt);
        if (!has(base, part)) continue;
        if (plan.opens(u, v) && this.#open(sown, quarter, ...plan.home(u, v))) continue;
        for (const lived of livedIn(base, sown.life, ...this.#span)) {
          const { seed } = lived;
          const kind = this.#seeds.kinds[kindOf(sown, seed)]!;
          const house = plan.house(u, v, between(kind.wide, seed, 8));
          const p = plan.off(house.x, house.y);
          const [on, s, t] = sideOf(p);
          if (on !== side || !this.#holds(s, t)) continue;
          if (small && (Math.floor(s * many) !== small.i || Math.floor(t * many) !== small.j)) continue;
          if (this.#patch(n, p, s, t) !== sown.patch) continue;
          if (others) {
            const { town: whose, deep } = ground.near(p);
            if ((deep > 0 ? whose : undefined) !== town) continue;
          }
          const stood = this.#seeds.stay(this.#around, n, sown, base, part, p, lived, this.#span);
          if (!stood) continue;
          let [a, b, l] = [x, y, up];
          while (l < finest && pick(a >> 1, b >> 1, own, l + 1, sown.salt) === (a & 1) + (b & 1) * 2) {
            [a, b, l] = [a >> 1, b >> 1, l + 1];
          }
          this.#put(n, sown, p, stood, finest - l - ROOM, plan.turn + (house.back ? 0.5 : -0.5) * Math.PI);
        }
      }
    }
  }

  /** Whether there is a square at a place of the plan, by its numbers. */
  #open({ open }: Sown, { seed }: Quarter, a: number, b: number): boolean {
    return !!open && has(mix(a, b, seed, open.salt), open.part);
  }
  /** What a spot is that is so far along the streets and across them, if it is on a square: free, or where a building can be. */
  #squareAt(sown: Sown, quarter: Quarter, x: number, y: number): 'free' | 'great' | undefined {
    const { plan, seed } = quarter;
    const [a, b] = plan.block(x, y);
    const [mx, my] = plan.middle(a, b);
    if (Math.abs(x - mx) > plan.long / 2 || Math.abs(y - my) > plan.deep / 2) return undefined;
    if (!this.#open(sown, quarter, a, b)) return undefined;
    if (!has(mix(a, b, seed, sown.open!.salt), sown.open!.great)) return 'free';
    const [off, room] = plan.side % 2 ? [y - my, plan.deep] : [x - mx, plan.long];
    return off * (plan.side < 2 ? 1 : -1) > room * (0.5 - BEFORE) ? 'great' : 'free';
  }

  /** Whether there is room for something here. Nothing grows in a house, or where something known has been. */
  #free(n: number, sown: Sown, p: Vec, wide: number): boolean {
    const far = (q: Vec): number => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * this.#radius;
    if (this.#kept.some((k) => far(k.p) < (k.wide + wide) / 2)) return false;
    const [side, s, t] = sideOf(p);
    for (const b of this.#all[n]!.built[sown.patch]!) {
      if (b === sown || (sown.built && b.level >= sown.level)) continue;
      const many = 2 ** b.level;
      const near = REACH / wideOf(b.level, this.#radius);
      // a house near the edge of its square reaches into the next one
      for (let v = Math.floor(t * many - near); v <= Math.floor(t * many + near); v++) {
        for (let u = Math.floor(s * many - near); u <= Math.floor(s * many + near); u++) {
          const base = mix(u, v, side * 32 + b.level, b.salt);
          if (!has(base, partAt(b, u, v))) continue;
          for (const { seed } of livedIn(base, b.life, ...this.#span)) {
            const q = pointOf(
              side,
              (u + 0.06 + 0.88 * share(seed, 5)) / many,
              (v + 0.06 + 0.88 * share(seed, 6)) / many,
            );
            if (far(q) < (this.#seeds.kinds[kindOf(b, seed)]!.wide[1] + wide) / 2) return false;
          }
        }
      }
    }
    return true;
  }

  /** How high and how wide something of a kind gets, by its number. What would get wider than `most` is smaller in all. */
  #sizeOf(number: number, seed: number, most: number): readonly [high: number, wide: number] {
    const { high, wide } = this.#seeds.kinds[number]!;
    const large = share(seed, 9);
    const tall = high[0] + (high[1] - high[0]) * large;
    // what is high is wide as well, though not always
    const broad = wide[0] + (wide[1] - wide[0]) * (0.7 * large + 0.3 * share(seed, 10));
    return broad > most ? [(tall * most) / broad, most] : [tall, broad];
  }
  #put(
    n: number,
    sown: Sown,
    spot: Vec,
    { seed, from, to }: Lived,
    rank: number,
    looks?: number,
    most = Number.POSITIVE_INFINITY,
  ): void {
    const number = kindOf(sown, seed);
    const [high, wide] = this.#sizeOf(number, seed, most);
    let p = spot;
    let turn = looks ?? share(seed, 11) * 2 * Math.PI;
    if (looks === undefined && this.#all[n]!.setting.patches[sown.patch]!.plan) {
      const quarter = this.#quarterAt(n, sown.patch, spot);
      const { plan } = quarter;
      const [x, y] = plan.on(spot);
      const at = plan.spot(x, y);
      const square = this.#squareAt(sown, quarter, x, y);
      if (sown.moves) {
        // on a square people go this way and that, and otherwise along the streets
        if (square !== 'free') {
          p = plan.off(...plan.walk(x, y, share(seed, 12)));
          turn = plan.turn + (share(seed, 13) < 0.5 ? 0 : Math.PI);
        }
      } else if (square === 'great' || at.street || (at.deep < 12 && !square)) return;
    }
    if (looks === undefined && !this.#free(n, sown, p, wide)) return;
    const [x, y] = inFrame(this.#frame, p, this.#radius);
    const [, s, t] = sideOf(p);
    const row = [
      number,
      x,
      y,
      this.#high(s, t),
      high,
      wide,
      turn,
      Math.max(rank, sown.first),
      from,
      to,
      seed,
    ];
    for (let k = 0; k < row.length; k++) this.#rows[k]!.push(row[k]!);
  }

  /** Everything that was put on it, one kind after another. */
  things(names: readonly string[]): Things {
    const of = (c: (typeof COLUMNS)[number]): number[] => this.#rows[COLUMNS.indexOf(c)]!;
    const [kind, x, y, z] = [of('kind'), of('x'), of('y'), of('z')];
    const rank = of('rank');
    const order = kind.map((_, i) => i).sort((a, b) => kind[a]! - kind[b]! || rank[a]! - rank[b]!);
    const runs: { kind: string; first: number; count: number }[] = [];
    const at = new Float32Array(kind.length * 3);
    order.forEach((i, n) => {
      at.set([x[i]!, y[i]!, z[i]!], n * 3);
      const name = names[kind[i]!]!;
      if (runs.at(-1)?.kind === name) runs.at(-1)!.count++;
      else runs.push({ kind: name, first: n, count: 1 });
    });
    const f32 = (c: (typeof COLUMNS)[number]): Float32Array => {
      const all = of(c);
      return Float32Array.from(order, (i) => all[i]!);
    };
    const f64 = (c: (typeof COLUMNS)[number]): Float64Array => {
      const all = of(c);
      return Float64Array.from(order, (i) => all[i]!);
    };
    const seed = of('seed');
    return {
      ...{ count: kind.length, runs, at, high: f32('high'), wide: f32('wide'), turn: f32('turn') },
      ...{ rank: f32('rank'), from: f64('from'), to: f64('to') },
      seed: Uint32Array.from(order, (i) => seed[i]!),
    };
  }
}

/** How large the squares are, one for each square of this level, which is the same on all sides of the cube. */
const [PARTS, AREAS] = [6, new Float64Array(4 ** 6)];
for (let k = 0; k < AREAS.length; k++) {
  const many = 2 ** PARTS;
  AREAS[k] = areaAt(((k % many) + 0.5) / many, (Math.floor(k / many) + 0.5) / many);
}
/** How many of the squares have one, for one square. They are not all as large. */
function partAt({ part, level }: Sown, u: number, v: number): number {
  if (level < PARTS) return part * areaAt((u + 0.5) / 2 ** level, (v + 0.5) / 2 ** level);
  const down = level - PARTS;
  return part * AREAS[(v >> down) * 2 ** PARTS + (u >> down)]!;
}
/** Which of the kinds of a row something is. */
function kindOf({ of }: Sown, seed: number): number {
  const x = share(seed, 7);
  return (of.find((k) => x < k.upTo) ?? of.at(-1)!).kind;
}
