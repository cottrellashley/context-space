import { EARTH, frameAt, fromLonLat, type LonLat, toLonLat, type Vec } from './cells.ts';
import { land, seedOf, share } from './chance.ts';
import { LOOKS, type Patch, type Setting, type Shape } from './rules.ts';

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** From one hill to the next, in metres, how far a river has worn down the land beside it, and how wide its banks are. */
const [HILLS, VALLEY, BANK] = [9000, 1800, 200];
/** The hills are the same in every setting, so that they stay where they are when the woods on them go. */
const RELIEF = seedOf('hills');
/** So many spots are looked at to find out where each patch has to end, so that it takes up its share. */
const SPOTS = 2400;
/** A known river that none of the patches is made of. */
export const WATER = -2;
const [WET, MANY] = [LOOKS.indexOf('water'), LOOKS.length];

/**
 * Rivers that nobody wrote down run along where smooth chance is 0. So each of them winds on and never ends, and they are
 * in the same places in every setting. How far it is from one to the next, how wide they are and how wide their valley is,
 * in metres. The last ones are only where the land is wet.
 */
export const RIVERS = [
  { apart: 70_000, wide: 420, valley: 1800, seed: seedOf('great river') },
  { apart: 17_000, wide: 90, valley: 900, seed: seedOf('river') },
  { apart: 4500, wide: 14, valley: 350, seed: seedOf('stream') },
  { apart: 6000, wide: 90, valley: 600, seed: seedOf('river in wet land') },
] as const;
/** How steep such chance is where it is 0, and how long all those lines are together on a square that is 1 wide. */
const [STEEP, LONG] = [0.847, 1.527];
/** From how much water on the land there are the last ones, and how much the others are of it by themselves. */
const SOAKED = 0.045;
const OWN = RIVERS.slice(0, 3).reduce((s, r) => s + (r.wide / r.apart) * LONG, 0);

/** Something that is known to have been there: a line so many metres wide, or an area. */
interface Known {
  readonly patch: number;
  /** Which of the looks it has, or -1. */
  readonly like: number;
  readonly half: number;
  readonly points: readonly Vec[];
  readonly border: readonly LonLat[] | undefined;
  /** A ball that all of it is in. */
  readonly middle: Vec;
  readonly round: number;
}

/**
 * The ground of one setting: how high it is and what covers it, at every point. It is made by chance, but always the same,
 * and each cover takes up the share that the setting says.
 */
export class Ground {
  readonly setting: Setting;
  readonly middle: Vec | undefined;
  readonly #radius: number;
  readonly #known: readonly Known[];
  /** How much a spot has to be like each patch before it is one. */
  readonly #least: number[] = [];
  /** For each patch, which of the looks it has, and a number that comes from what it is called. */
  readonly #like: readonly number[];
  readonly #seeds: readonly number[];
  /** How much of the whole setting has each of the looks, and how wide a piece of it is on average. */
  readonly #whole = new Float64Array(MANY);
  readonly #piece: number;
  /** The patch that the rivers are of which nobody wrote down, or -1, and how wide they are against what is usual. */
  readonly #stream: number;
  readonly wet: readonly [usual: number, last: number];
  /** There is nothing but water between its islands. */
  readonly sea: boolean;
  /** The spot that was asked about last, because its hill and its water are asked for more than once. */
  #spot: Vec | undefined;
  #high = 0;
  #off = 0;
  #worn = 1;
  /** How far the last spot is from the middle of each sort of river, in metres. The sign says on which side it is. */
  readonly aside = new Float64Array(RIVERS.length);
  /** How far a spot is inside each of the looks, in metres: by what is known, and by what was made up. */
  readonly #sure = new Float64Array(MANY);
  readonly #made = new Float64Array(MANY);

  constructor(setting: Setting, radius = EARTH) {
    this.setting = setting;
    this.#radius = radius;
    const { where, patches } = setting;
    this.middle = where && 'at' in where ? fromLonLat(where.at) : undefined;
    this.#like = patches.map((p) => (p.like ? LOOKS.indexOf(p.like) : -1));
    this.#seeds = patches.map((p) => seedOf(p.cover));
    this.#known = (setting.known ?? []).map((k) => this.#knownOf(k));
    this.sea = this.#like.at(-1) === WET;
    // water that is only a small part of the land runs in rivers
    const some = patches.findIndex((p, n) => this.#like[n] === WET && p.share > 0 && p.share < 0.45);
    const free = !this.sea && !this.#known.some((k) => k.like === WET);
    this.#stream = free ? some : -1;
    const much = this.#stream < 0 ? 0 : patches[this.#stream]!.share;
    const last = Math.max(0, much - SOAKED);
    const { wide, apart } = RIVERS[3];
    this.wet = [(much - last) / OWN, (last * apart) / (wide * LONG)];
    let left = 1;
    let piece = 0;
    patches.forEach((p, n) => {
      const part = n === patches.length - 1 ? left : Math.min(left, p.share);
      left -= part;
      piece += part * p.wide;
      const like = this.#like[n]!;
      if (like >= 0) this.#whole[like]! += part;
    });
    this.#piece = piece;
    this.#share();
  }

  #knownOf({ cover, line, wide = 0, area }: Shape): Known {
    const found = this.setting.patches.findIndex((p) => p.cover === cover);
    const patch = found < 0 && cover === 'water' ? WATER : found;
    if (patch < 0 && patch !== WATER) throw new Error(`${this.setting.id} has no patch of ${cover}`);
    const like = patch === WATER ? WET : this.#like[patch]!;
    const points = (line ?? [...area!, area![0]!]).map(fromLonLat);
    const sum = points.reduce((a, p) => [a[0] + p[0], a[1] + p[1], a[2] + p[2]] as Vec, [0, 0, 0] as Vec);
    const long = Math.hypot(...sum);
    const middle: Vec = [sum[0] / long, sum[1] / long, sum[2] / long];
    const round = Math.max(...points.map((p) => this.#far(p, middle))) + wide / 2;
    return { patch, like, half: wide / 2, points, border: line ? undefined : area, middle, round };
  }
  #far(a: Vec, b: Vec): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * this.#radius;
  }

  /** Puts the ends of the patches where each of them gets its share of what those before it have left. */
  #share(): void {
    const { patches, id } = this.setting;
    const seed = seedOf(id);
    // away from a known place chance is the same everywhere, and need not be asked again for every setting
    const usual = this.middle ? undefined : chances();
    let left = Array.from({ length: SPOTS }, (_, i) => {
      const [a, b] = [share(seed, i * 2 + 11), share(seed, i * 2 + 12)];
      return { i, p: this.middle ? this.#round(a, b) : anywhere(a, b) };
    });
    let gone = 0;
    if (this.#stream >= 0) {
      gone = patches[this.#stream]!.share;
      left = left.filter(({ p }) => {
        this.#look(p);
        return this.#off > 0;
      });
    }
    const many = left.length;
    patches.forEach((patch, k) => {
      if (k === patches.length - 1) this.#least.push(Number.NEGATIVE_INFINITY);
      else if (k === this.#stream) this.#least.push(Number.POSITIVE_INFINITY);
      else {
        const likes = left.map(({ i, p }) =>
          usual ? this.#likes(patch, usual.by(i, k), usual.high(i), p) : this.#fits(patch, k, p),
        );
        const want = Math.min(left.length, Math.round((patch.share / (1 - gone)) * many));
        const least = want ? Float64Array.from(likes).sort()[likes.length - want]! : Number.POSITIVE_INFINITY;
        this.#least.push(least);
        left = left.filter((_, i) => likes[i]! < least);
      }
    });
  }
  /** Somewhere in a setting that is round one spot. */
  #round(a: number, b: number): Vec {
    const { at, east, north } = frameAt(this.middle!);
    const { within } = this.setting.where as { within: number };
    const [r, turn] = [Math.sqrt(a) * (within / this.#radius), b * 2 * Math.PI];
    const [x, y] = [r * Math.cos(turn), r * Math.sin(turn)];
    const p = at.map((v, k) => v + east[k]! * x + north[k]! * y) as unknown as Vec;
    const long = Math.hypot(...p);
    return [p[0] / long, p[1] / long, p[2] / long];
  }

  /** How much a spot is the sort of place where there is such a patch. */
  #fits(patch: Patch, k: number, p: Vec): number {
    const s = this.#radius / (patch.wide * 1.7);
    const by = land(p[0] * s, p[1] * s, p[2] * s, this.#seeds[k]!, 3);
    if (!patch.lies || patch.lies === 'any') return by;
    this.#look(p);
    return this.#likes(patch, by, this.#high, p);
  }
  #likes(patch: Patch, by: number, high: number, p: Vec): number {
    if (!patch.lies || patch.lies === 'any') return by;
    if (patch.lies === 'water') {
      this.#look(p);
      return by * 0.35 - Math.min(this.#off, 6000) / 3000;
    }
    return by * 0.6 + (patch.lies === 'high' ? 1 : -1) * (high - 0.5);
  }
  /** Works out the hill and the water of a spot, once. */
  #look(p: Vec): void {
    if (p === this.#spot) return;
    this.#spot = p;
    this.#high = hill(p, this.#radius);
    let off = Number.POSITIVE_INFINITY;
    for (const k of this.#known) if (k.like === WET) off = Math.min(off, -this.#deep(k, p));
    this.#worn = worn(off, VALLEY, BANK);
    this.aside.fill(Number.POSITIVE_INFINITY);
    if (this.#stream >= 0) {
      for (let i = 0; i < RIVERS.length; i++) {
        const { apart, valley, seed } = RIVERS[i]!;
        const half = this.half(i);
        if (!half) continue;
        const s = this.#radius / apart;
        const aside = (land(p[0] * s, p[1] * s, p[2] * s, seed, 2) * apart) / STEEP;
        this.aside[i] = aside;
        const bank = Math.abs(aside) - half;
        off = Math.min(off, bank);
        this.#worn = Math.min(this.#worn, worn(bank, valley, Math.min(BANK, 6 + half * 2)));
      }
    }
    this.#off = off;
  }
  /** Half the width of one sort of river here, in metres. */
  half(i: number): number {
    return (RIVERS[i]!.wide / 2) * this.wet[i < 3 ? 0 : 1];
  }
  /** How high the ground is, in metres. A river has worn down what lies beside it, and its banks are low. */
  height(p: Vec): number {
    if (this.sea) return 0;
    this.#look(p);
    if (this.#off <= 0) return 0;
    const [low, high] = this.setting.relief;
    return (low + (high - low) * this.#high) * this.#worn;
  }

  /** How far a spot is inside something that is known, in metres. It is less than nothing outside. */
  #deep(k: Known, p: Vec): number {
    const out = this.#far(p, k.middle) - k.round;
    // so far off it does not matter where exactly it begins
    if (out > k.round * 0.5 + 3 * VALLEY) return -out;
    const { points } = k;
    let least = Number.POSITIVE_INFINITY;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      const bx = b[0] - a[0];
      const by = b[1] - a[1];
      const bz = b[2] - a[2];
      const px = p[0] - a[0];
      const py = p[1] - a[1];
      const pz = p[2] - a[2];
      const u = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz || 1)));
      const dx = px - bx * u;
      const dy = py - by * u;
      const dz = pz - bz * u;
      // the line is a little way under the ground between its points, and that does not count
      const up = dx * p[0] + dy * p[1] + dz * p[2];
      least = Math.min(least, dx * dx + dy * dy + dz * dz - up * up);
    }
    const far = Math.sqrt(Math.max(0, least)) * this.#radius;
    if (!k.border) return k.half - far;
    return inside(k.border, toLonLat(p)) ? far : -far;
  }

  /** Which patch a spot belongs to. It is `WATER` where there is a known river that no patch is made of. */
  patch(p: Vec): number {
    for (const k of this.#known) if (this.#deep(k, p) > 0) return k.patch;
    if (this.#stream >= 0) {
      this.#look(p);
      if (this.#off <= 0) return this.#stream;
    }
    const { patches } = this.setting;
    for (let k = 0; k < patches.length - 1; k++) {
      if (this.#fits(patches[k]!, k, p) >= this.#least[k]!) return k;
    }
    return patches.length - 1;
  }

  /**
   * The same for a point of a net whose points are `cell` metres apart. It also writes down how much of the ground there has
   * each of the looks, from 0 to 255. A border runs where that is a half, and between the points of the net it runs as
   * smoothly as it should. Where the pieces are too small to be told apart, each has its share of the whole instead.
   */
  read(p: Vec, cell: number, looks: Uint8Array): number {
    const { patches } = this.setting;
    const sure = this.#sure.fill(Number.NEGATIVE_INFINITY);
    const made = this.#made.fill(Number.NEGATIVE_INFINITY);
    let found = -1;
    let out = Number.POSITIVE_INFINITY;
    for (const one of this.#known) {
      const deep = this.#deep(one, p);
      if (one.like >= 0) sure[one.like] = Math.max(sure[one.like]!, Math.min(deep, out));
      if (deep > 0 && found === -1) found = one.patch;
      out = Math.min(out, -deep);
    }
    if (this.#stream >= 0) {
      this.#look(p);
      sure[WET] = -this.#off;
      if (this.#off <= 0 && found === -1) found = this.#stream;
      out = Math.min(out, this.#off);
    }
    let free = Number.POSITIVE_INFINITY;
    for (let n = 0; n < patches.length && free > -4 * cell; n++) {
      if (n === this.#stream) continue;
      const patch = patches[n]!;
      const last = n === patches.length - 1;
      // so many metres from the border, by how steep such hills are on average
      const deep = last
        ? Number.POSITIVE_INFINITY
        : (this.#fits(patch, n, p) - this.#least[n]!) * patch.wide * 2.1;
      const like = this.#like[n]!;
      if (like >= 0) made[like] = Math.max(made[like]!, Math.min(deep, free));
      if (deep >= 0 && found === -1) found = n;
      free = Math.min(free, -deep);
    }
    const blurred = this.blurred(cell);
    const part = (deep: number): number => Math.min(1, Math.max(0, 0.5 + deep / (4 * cell)));
    for (let c = 0; c < MANY; c++) {
      const by = part(made[c]!) * (1 - blurred) + this.#whole[c]! * blurred;
      looks[c] = 255 * Math.max(Math.min(by, part(out)), part(sure[c]!));
    }
    return found;
  }
  /** Whether the pieces are too small to be told apart on such a net, from 0 to 1. */
  blurred(cell: number): number {
    return ease((cell / this.#piece - 0.35) / 1.1);
  }
  /** How far it is to the nearest bank of a river, in metres. It is less than nothing in the water. */
  bank(p: Vec): number {
    if (this.sea) return Number.NEGATIVE_INFINITY;
    this.#look(p);
    return this.#off;
  }
}

/** How much of a hill is left so far from the bank of a river, from 0 to 1. */
const worn = (off: number, valley: number, bank: number): number =>
  0.08 * ease(off / bank) + 0.92 * ease(off / valley);
/** How high a spot is, from the hollows to the hills. */
function hill(p: Vec, radius: number): number {
  const s = radius / HILLS;
  return Math.min(1, Math.max(0, 0.5 + 0.95 * land(p[0] * s, p[1] * s, p[2] * s, RELIEF, 4)));
}
/** Somewhere on the whole ball. */
function anywhere(a: number, b: number): Vec {
  const z = a * 2 - 1;
  const flat = Math.sqrt(1 - z * z);
  return [flat * Math.cos(b * 2 * Math.PI), flat * Math.sin(b * 2 * Math.PI), z];
}
/** What chance comes to at many spots, worked out once. Each patch goes through them in an order of its own. */
let once: { readonly by: Float64Array; readonly high: Float64Array } | undefined;
const STRIDES = [7, 11, 13, 17, 19, 23, 29, 31, 37, 41];
function chances(): { by(i: number, patch: number): number; high(i: number): number } {
  if (!once) {
    once = { by: new Float64Array(SPOTS), high: new Float64Array(SPOTS) };
    for (let i = 0; i < SPOTS; i++) {
      const p = anywhere(share(RELIEF, i * 2), share(RELIEF, i * 2 + 1));
      once.by[i] = land(p[0] * 900, p[1] * 900, p[2] * 900, 1, 3);
      once.high[i] = hill(p, EARTH);
    }
  }
  const { by, high } = once;
  return {
    by: (i, patch) => by[(i * STRIDES[patch % STRIDES.length]! + patch * 997 + 1) % SPOTS]!,
    high: (i) => high[i]!,
  };
}

function inside(border: readonly LonLat[], [x, y]: LonLat): boolean {
  let is = false;
  for (let i = 0, k = border.length - 1; i < border.length; k = i++) {
    const a = border[i]!;
    const b = border[k]!;
    if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) is = !is;
  }
  return is;
}
