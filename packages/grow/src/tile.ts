import {
  type Cell,
  cellAt,
  EARTH,
  type Frame,
  frameAt,
  fromLonLat,
  inFrame,
  type LonLat,
  middleOf,
  nameOf,
  pointOf,
  SIDE,
  sideOf,
  toLonLat,
  type Vec,
  wideOf,
} from './cells.ts';
import { between, mix, share } from './chance.ts';
import { Ground, WATER } from './ground.ts';
import type { Kind, Nature, Setting } from './rules.ts';
import { type Lived, livedIn, pick, ROOM, type Sown, sownIn } from './sown.ts';
import { Plan } from './streets.ts';

/** Everything that stands on a tile, as columns, so that many copies of one thing can be drawn at once. */
export interface Things {
  readonly count: number;
  /** Those of one kind lie next to each other. */
  readonly runs: readonly { readonly kind: string; readonly first: number; readonly count: number }[];
  /** Three to a thing: metres east and north of the middle of the tile, in its flat plane, and how high the ground is there. */
  readonly at: Float32Array;
  /** How high and how wide it gets, in metres, and which way it looks, in radians from east to north. */
  readonly high: Float32Array;
  readonly wide: Float32Array;
  readonly turn: Float32Array;
  /** How close one has to be to see it. `shown()` makes a strength of it. */
  readonly rank: Float32Array;
  /** The years in which it came and went. */
  readonly from: Float64Array;
  readonly to: Float64Array;
  /** The number that is only its own. Everything else about it can be taken from that, by chance and always the same. */
  readonly seed: Uint32Array;
}
/** A square of land. It stays the same object for as long as nothing on it is another. */
export interface Tile {
  readonly id: string;
  readonly cell: Cell;
  readonly level: number;
  /** Its middle, and about how wide it is, in metres. */
  readonly at: LonLat;
  readonly wide: number;
  /** A net of `n` by `n` points over the ground. */
  readonly ground: {
    readonly n: number;
    /** Three to a point: metres east and north of the middle of the tile, in its flat plane, and the height of the ground. */
    readonly at: Float32Array;
    /** Four to a point: how much of the ground there is wood, field, town and water, from 0 to 255. */
    readonly cover: Uint8Array;
    /** Which patch of the setting each point is in. */
    readonly patch: Int8Array;
  };
  readonly things: Things;
  /** The setting that its middle is in. */
  readonly setting: Setting;
  /** From which year to which it holds. */
  readonly from: number;
  readonly to: number;
}

/** What has to be left free for something that is known to have been there. */
export interface Kept {
  readonly at: LonLat;
  readonly wide: number;
}

/** A setting with everything that follows from it, worked out once. */
interface Place {
  readonly setting: Setting;
  readonly ground: Ground;
  readonly sown: readonly Sown[];
  /** For each patch, what was built there without a plan, so that nothing else grows in it. */
  readonly built: readonly (readonly Sown[])[];
}

/** So many points along each side of a tile are looked at for the ground. */
const NET = 33;
/** On a tile that is no wider than this the ground is smooth, in metres. */
const SMOOTH = 600;
/** A town has its streets one way in a square of about this level, which is some 9 km wide. */
const TOWN = 10;

/** Grows tiles from the rules. Nothing is kept here but what follows from the rules alone. */
export class Seeds {
  readonly kinds: readonly string[];
  readonly #nature: Nature;
  readonly #places = new Map<Setting, Place>();
  readonly #radius: number;

  constructor(nature: Nature, radius = EARTH) {
    this.#nature = nature;
    this.#radius = radius;
    this.kinds = Object.keys(nature.kinds);
  }

  #place(setting: Setting): Place {
    let place = this.#places.get(setting);
    if (!place) {
      const sown = sownIn(this.#nature, setting, this.kinds, this.#radius);
      const built = setting.patches.map((_, n) => sown.filter((s) => s.patch === n && s.built && !s.plan));
      place = { setting, ground: new Ground(setting, this.#radius), sown, built };
      this.#places.set(setting, place);
    }
    return place;
  }
  /** The settings that a round piece of ground can be in at a date, with the smallest first. */
  #around(p: Vec, wide: number, year: number): Place[] {
    const here = this.#nature.settings.filter((s) => {
      if (year < (s.from ?? -Infinity) || year >= (s.to ?? Infinity)) return false;
      return !s.where || this.#far(p, fromLonLat(s.where.at)) < s.where.within * 1.06 + wide;
    });
    const size = (s: Setting): number => s.where?.within ?? Infinity;
    here.sort((a, b) => size(a) - size(b) || (b.from ?? -Infinity) - (a.from ?? -Infinity));
    // what lies under one that covers all of it is never seen
    const whole = here.findIndex(
      (s) => !s.where || this.#far(p, fromLonLat(s.where.at)) + wide < s.where.within * 0.94,
    );
    return here.slice(0, whole < 0 ? undefined : whole + 1).map((s) => this.#place(s));
  }
  #far(a: Vec, b: Vec): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * this.#radius;
  }
  /** The setting that one spot is in. Where one ends and the next begins they are mixed, by the seed of what is there. */
  #at(places: readonly Place[], p: Vec, seed: number): Place | undefined {
    if (places.length < 2) return places[0];
    return places.find(({ setting: { where }, ground }) => {
      return !where || this.#far(p, ground.middle!) < where.within * (0.94 + 0.12 * share(seed, 21));
    });
  }

  /** What is written about one spot at one date: the setting, and the patch of it. */
  rules(
    at: LonLat,
    year: number,
  ): { setting: Setting; patch: Setting['patches'][number] | undefined } | undefined {
    const p = fromLonLat(at);
    const place = this.#at(this.#around(p, 0, year), p, 0);
    if (!place) return undefined;
    return { setting: place.setting, patch: place.setting.patches[place.ground.patch(p)] };
  }

  /**
   * One tile, with everything that is on it at any time from one year to another. What does not last as long as `brief`
   * years is left out, because nobody could see it while time goes by so fast.
   */
  grow(cell: Cell, from: number, to: number, brief = 0, kept: readonly Kept[] = []): Tile | undefined {
    const middle = middleOf(cell);
    const wide = wideOf(cell.level, this.#radius);
    const places = this.#around(middle, wide * 0.9, from);
    const mine = this.#at(places, middle, 0);
    if (!mine) return undefined;
    const g = new Growing(cell, middle, places, this.#radius, (p, seed) => this.#at(places, p, seed)!);
    g.kept = kept.map((k) => ({ p: fromLonLat(k.at), wide: k.wide }));
    g.kinds = this.kinds.map((k) => this.#nature.kinds[k]!);
    g.net();
    for (const place of places) {
      for (const s of place.sown) {
        if (s.first > cell.level || s.life < brief) continue;
        if (s.plan) g.along(place, s, from, to);
        else g.over(place, s, from, to);
      }
    }
    return {
      ...{
        id: nameOf(cell),
        cell,
        level: cell.level,
        at: toLonLat(middle),
        wide,
        setting: mine.setting,
        from,
        to,
      },
      ground: g.ground,
      things: g.things(this.kinds),
    };
  }
}

/** A tile while it is being grown. */
class Growing {
  kept: readonly { readonly p: Vec; readonly wide: number }[] = [];
  kinds: readonly Kind[] = [];
  readonly ground = {
    n: NET,
    at: new Float32Array(NET * NET * 3),
    cover: new Uint8Array(NET * NET * 4),
    patch: new Int8Array(NET * NET),
  };
  readonly #frame: Frame;
  readonly #cell: Cell;
  readonly #parts: number;
  readonly #radius: number;
  readonly #places: readonly Place[];
  readonly #at: (p: Vec, seed: number) => Place;
  /** Which of the places each point of the net is in. */
  readonly #whose = new Uint8Array(NET * NET);
  /** How large the squares are here, as a share of what they are on average. */
  readonly #area: number;
  readonly #rows: number[][] = Array.from({ length: 11 }, () => []);
  readonly #plans = new Map<string, Plan>();

  constructor(
    cell: Cell,
    middle: Vec,
    places: readonly Place[],
    radius: number,
    at: (p: Vec, seed: number) => Place,
  ) {
    [this.#cell, this.#frame, this.#places, this.#radius, this.#at] = [
      cell,
      frameAt(middle),
      places,
      radius,
      at,
    ];
    this.#parts = 2 ** cell.level;
    const { side, i, j } = cell;
    const n = this.#parts;
    const [a, b, c, d] = [
      [i, j],
      [i + 1, j + 1],
      [i + 1, j],
      [i, j + 1],
    ].map(([s, t]) => pointOf(side, s! / n, t! / n)) as unknown as [Vec, Vec, Vec, Vec];
    const [p, q] = [b.map((v, k) => v - a[k]!), d.map((v, k) => v - c[k]!)] as [number[], number[]];
    const over = [
      p[1]! * q[2]! - p[2]! * q[1]!,
      p[2]! * q[0]! - p[0]! * q[2]!,
      p[0]! * q[1]! - p[1]! * q[0]!,
    ];
    this.#area = Math.hypot(...over) / 2 / (SIDE / n) ** 2;
  }

  /**
   * Looks at the ground, at every point of the net. Where that is much finer than the hills or the patches are, only every
   * eighth point is looked at, and what lies between is taken from those.
   */
  net(): void {
    const { side, i, j } = this.#cell;
    const { at, patch } = this.ground;
    const wide = wideOf(this.#cell.level, this.#radius);
    const look = (a: number, b: number): void => {
      const k = b * NET + a;
      const p = this.#point(a, b);
      const place = this.#at(p, mix(a + i * (NET - 1), b + j * (NET - 1), side * 32 + this.#cell.level));
      const n = place.ground.patch(p);
      const [x, y] = inFrame(this.#frame, p, this.#radius);
      at.set([x, y, n === WATER ? 0 : place.ground.height(p)], k * 3);
      patch[k] = n;
      this.#whose[k] = this.#places.indexOf(place);
      place.ground.shares(n, wide / (NET - 1), this.ground.cover, k * 4);
    };
    const step = wide < SMOOTH ? 8 : 1;
    for (let b = 0; b < NET; b += step) for (let a = 0; a < NET; a += step) look(a, b);
    if (step === 1) return;
    let same = true;
    for (let b = 0; b < NET; b += step) {
      for (let a = 0; a < NET; a += step) {
        const k = b * NET + a;
        if (patch[k] !== patch[0] || this.#whose[k] !== this.#whose[0]) same = false;
      }
    }
    for (let b = 0; b < NET; b++) {
      for (let a = 0; a < NET; a++) {
        if (a % step || b % step) {
          if (same) this.#fill(a, b, step);
          else look(a, b);
        }
      }
    }
  }
  #point(a: number, b: number): Vec {
    const { side, i, j } = this.#cell;
    return pointOf(side, (i + a / (NET - 1)) / this.#parts, (j + b / (NET - 1)) / this.#parts);
  }
  /** Takes a point of the net from the four round it that were looked at. */
  #fill(a: number, b: number, step: number): void {
    const { at, cover, patch } = this.ground;
    const k = b * NET + a;
    const [x, y] = [Math.min(NET - 1 - step, a - (a % step)), Math.min(NET - 1 - step, b - (b % step))];
    const [u, v] = [(a - x) / step, (b - y) / step];
    const four = [y * NET + x, y * NET + x + step, (y + step) * NET + x, (y + step) * NET + x + step];
    const part = [(1 - u) * (1 - v), u * (1 - v), (1 - u) * v, u * v];
    for (let c = 0; c < 3; c++) at[k * 3 + c] = four.reduce((s, q, n) => s + at[q * 3 + c]! * part[n]!, 0);
    for (let c = 0; c < 4; c++) cover[k * 4 + c] = cover[four[0]! * 4 + c]!;
    patch[k] = patch[four[0]!]!;
    this.#whose[k] = this.#whose[four[0]!]!;
  }

  /** Whether a spot is in one patch of one place. Where all the points of the net round it say the same, so does it. */
  #in(place: Place, patch: number, p: Vec, s: number, t: number, seed: number): boolean {
    const cell = wideOf(this.#cell.level, this.#radius) / (NET - 1);
    const least = place.setting.patches[patch]!.wide;
    if (cell * 3 < least) {
      const x = Math.min(NET - 2, Math.max(0, Math.floor((s * this.#parts - this.#cell.i) * (NET - 1))));
      const y = Math.min(NET - 2, Math.max(0, Math.floor((t * this.#parts - this.#cell.j) * (NET - 1))));
      let same = 0;
      for (const k of [y * NET + x, y * NET + x + 1, (y + 1) * NET + x, (y + 1) * NET + x + 1]) {
        if (this.ground.patch[k] === patch && this.#places[this.#whose[k]!] === place) same++;
      }
      if (same === 4) return true;
      if (same === 0) return false;
    }
    return this.#at(p, seed) === place && place.ground.patch(p) === patch;
  }

  /** Sows one kind over the squares of the ground. */
  over(place: Place, sown: Sown, from: number, to: number): void {
    const { side, level, i, j } = this.#cell;
    const { level: own, salt } = sown;
    const top = Math.min(own, level + ROOM);
    // where one square holds the whole tile, it is only looked at once
    const n = 2 ** Math.max(0, top - level);
    const down = 2 ** Math.max(0, level - top);
    for (let b = 0; b < n; b++) {
      for (let a = 0; a < n; a++) {
        const [x, y] = down > 1 ? [Math.floor(i / down), Math.floor(j / down)] : [i * n + a, j * n + b];
        let [u, v] = [x, y];
        for (let l = top; l < own; l++) {
          const c = pick(u, v, side, l, salt);
          [u, v] = [u * 2 + (c & 1), v * 2 + (c >> 1)];
        }
        const base = mix(u, v, side * 32 + own, salt);
        for (const lived of livedIn(base, sown.life, from, to)) {
          const { seed } = lived;
          if (share(seed, 4) >= sown.part * this.#area) continue;
          const s = (u + 0.06 + 0.88 * share(seed, 5)) / 2 ** own;
          const t = (v + 0.06 + 0.88 * share(seed, 6)) / 2 ** own;
          if (down > 1 && !this.#holds(s, t)) continue;
          const p = pointOf(side, s, t);
          if (!this.#in(place, sown.patch, p, s, t, seed)) continue;
          const rank = this.#rank(x, y, top, side, salt) - ROOM;
          this.#put(place, sown, p, lived, rank);
        }
      }
    }
  }
  #holds(s: number, t: number): boolean {
    return Math.floor(s * this.#parts) === this.#cell.i && Math.floor(t * this.#parts) === this.#cell.j;
  }
  /** The widest square that this one stands for. */
  #rank(x: number, y: number, top: number, side: number, salt: number): number {
    let [u, v, l] = [x, y, top];
    while (l > 0 && pick(u >> 1, v >> 1, side, l - 1, salt) === (u & 1) + (v & 1) * 2)
      [u, v, l] = [u >> 1, v >> 1, l - 1];
    return l;
  }

  /** The plan of the streets round one spot. A setting has one, and where there is none each town has its own. */
  #plan(place: Place, sown: Pick<Sown, 'plan'>, p: Vec): Plan {
    const { where } = place.setting;
    const town = where ? undefined : cellAt(p, TOWN);
    const name = `${place.setting.id} ${town ? nameOf(town) : ''}`;
    let plan = this.#plans.get(name);
    if (!plan) {
      const middle = town ? middleOf(town) : place.ground.middle!;
      const turn = town ? share(mix(town.i, town.j, town.side), 3) * 90 : sown.plan!.turn;
      plan = new Plan(sown.plan!, frameAt(middle), this.#radius, turn);
      this.#plans.set(name, plan);
    }
    return plan;
  }
  /** Puts houses along the streets. */
  along(place: Place, sown: Sown, from: number, to: number): void {
    const { side, level, i, j } = this.#cell;
    const n = this.#parts;
    const plan = this.#plan(place, sown, this.#frame.at);
    const corners = [
      [i, j],
      [i + 1, j],
      [i, j + 1],
      [i + 1, j + 1],
    ].map(([s, t]) => plan.number(...plan.on(pointOf(side, s! / n, t! / n))));
    // so many plots, each way, are told by one of them
    const own = Math.log2((SIDE * this.#radius) / plan.wide);
    const up = Math.max(0, Math.round(own - level - ROOM));
    const [x0, x1, y0, y1] = [0, 1].flatMap((k) => {
      const all = corners.map((c) => c[k]!);
      return [Math.floor(Math.min(...all) / 2 ** up - 0.1), Math.floor(Math.max(...all) / 2 ** up + 0.1)];
    }) as [number, number, number, number];
    const part = (sown.part * 4 ** sown.level * plan.wide ** 2) / (SIDE * this.#radius) ** 2;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        let [u, v] = [x, y];
        for (let l = up; l > 0; l--) {
          const c = pick(u, v, 7, l, sown.salt);
          [u, v] = [u * 2 + (c & 1), v * 2 + (c >> 1)];
        }
        for (const lived of livedIn(mix(u, v, 7, sown.salt), sown.life, from, to)) {
          const { seed } = lived;
          if (share(seed, 4) >= part) continue;
          const kind = this.kinds[this.#kind(sown, seed)]!;
          const house = plan.house(u, v, between(kind.wide, seed, 8));
          const p = plan.off(house.x, house.y);
          const [on, s, t] = sideOf(p);
          if (on !== side || !this.#holds(s, t) || !this.#in(place, sown.patch, p, s, t, seed)) continue;
          let [a, b, l] = [x, y, up];
          while (l < own && pick(a >> 1, b >> 1, 7, l + 1, sown.salt) === (a & 1) + (b & 1) * 2) {
            [a, b, l] = [a >> 1, b >> 1, l + 1];
          }
          const turn = plan.turn + (house.back ? Math.PI / 2 : -Math.PI / 2);
          this.#put(place, sown, p, lived, own - l - ROOM, turn);
        }
      }
    }
  }

  #kind({ of }: Sown, seed: number): number {
    const x = share(seed, 7);
    return (of.find((k) => x < k.upTo) ?? of.at(-1)!).kind;
  }
  /** Whether there is room for something: not in a house, and not in the middle of a street unless it walks. */
  #free(place: Place, sown: Sown, p: Vec, wide: number, from: number, to: number): boolean {
    for (const k of this.kept) {
      if (Math.hypot(p[0] - k.p[0], p[1] - k.p[1], p[2] - k.p[2]) * this.#radius < (k.wide + wide) / 2)
        return false;
    }
    for (const b of place.built[sown.patch]!) {
      if (b === sown || (sown.built && b.level >= sown.level)) continue;
      const own = cellAt(p, b.level);
      const room = wideOf(b.level, this.#radius);
      // a house near the edge of its square reaches into the next one
      const [, s, t] = sideOf(p);
      const [fx, fy] = [s * 2 ** b.level - own.i, t * 2 ** b.level - own.j];
      for (let v = -1; v <= 1; v++) {
        for (let u = -1; u <= 1; u++) {
          const most = 40 / room;
          if (
            (u < 0 && fx > most) ||
            (u > 0 && fx < 1 - most) ||
            (v < 0 && fy > most) ||
            (v > 0 && fy < 1 - most)
          )
            continue;
          for (const { seed } of livedIn(
            mix(own.i + u, own.j + v, own.side * 32 + b.level, b.salt),
            b.life,
            from,
            to,
          )) {
            if (share(seed, 4) >= b.part * this.#area) continue;
            const [x, y] = [
              (own.i + u + 0.06 + 0.88 * share(seed, 5)) / 2 ** b.level,
              (own.j + v + 0.06 + 0.88 * share(seed, 6)) / 2 ** b.level,
            ];
            const q = pointOf(own.side, x, y);
            const far = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) * this.#radius;
            if (far < (this.kinds[this.#kind(b, seed)]!.wide[1] + wide) / 2) return false;
          }
        }
      }
    }
    return true;
  }

  #put(place: Place, sown: Sown, spot: Vec, { seed, from, to }: Lived, rank: number, looks?: number): void {
    const number = this.#kind(sown, seed);
    const kind = this.kinds[number]!;
    const large = share(seed, 9);
    const high = kind.high[0] + (kind.high[1] - kind.high[0]) * large;
    // what is high is wide as well, though not always
    const wide = kind.wide[0] + (kind.wide[1] - kind.wide[0]) * (0.7 * large + 0.3 * share(seed, 10));
    let p = spot;
    let turn = looks ?? share(seed, 11) * 2 * Math.PI;
    const streets = !sown.plan && place.setting.patches[sown.patch]!.plan;
    if (streets) {
      const plan = this.#plan(place, { plan: streets }, spot);
      const [x, y] = plan.on(spot);
      const at = plan.spot(x, y);
      if (sown.moves) {
        p = plan.off(...plan.walk(x, y, share(seed, 12)));
        turn = plan.turn + (share(seed, 13) < 0.5 ? 0 : Math.PI);
      } else if (at.street || at.deep < 12) return;
    }
    if (looks === undefined && !this.#free(place, sown, p, wide, from, to)) return;
    const [x, y] = inFrame(this.#frame, p, this.#radius);
    const z = place.ground.height(p);
    const row = [number, x, y, z, high, wide, turn, Math.max(rank, sown.first), from, to, seed];
    for (const [k, v] of row.entries()) this.#rows[k]!.push(v);
  }

  things(names: readonly string[]): Things {
    const [kind, x, y, z, high, wide, turn, rank, from, to, seed] = this.#rows as [
      number[],
      number[],
      number[],
      number[],
      number[],
      number[],
      number[],
      number[],
      number[],
      number[],
      number[],
    ];
    const order = kind.map((_, i) => i).sort((a, b) => kind[a]! - kind[b]!);
    const runs: { kind: string; first: number; count: number }[] = [];
    const at = new Float32Array(kind.length * 3);
    order.forEach((i, n) => {
      at.set([x[i]!, y[i]!, z[i]!], n * 3);
      const name = names[kind[i]!]!;
      if (runs.at(-1)?.kind === name) runs.at(-1)!.count++;
      else runs.push({ kind: name, first: n, count: 1 });
    });
    const f32 = (c: number[]): Float32Array => Float32Array.from(order, (i) => c[i]!);
    const f64 = (c: number[]): Float64Array => Float64Array.from(order, (i) => c[i]!);
    return {
      ...{ count: kind.length, runs, at, high: f32(high), wide: f32(wide), turn: f32(turn), rank: f32(rank) },
      ...{ from: f64(from), to: f64(to), seed: Uint32Array.from(order, (i) => seed[i]!) },
    };
  }
}
