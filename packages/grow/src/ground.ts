import { EARTH, frameAt, fromLonLat, type LonLat, toLonLat, type Vec } from './cells.ts';
import { hills, land, seedOf, share } from './chance.ts';
import type { Lay } from './lay.ts';
import { REACH, type River } from './rivers.ts';
import { LOOKS, type Patch, type Setting, type Shape } from './rules.ts';
import type { Tile } from './tile.ts';
import { Nearest, type Stood } from './towns.ts';

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** From one hill to the next, in metres, how far a river has worn down the land beside it, and how wide its banks are. */
const [HILLS, VALLEY, BANK] = [9000, 1800, 200];
/** The hills are the same in every setting, so that they stay where they are when the woods on them go. */
const RELIEF = seedOf('hills');
const BANKS = seedOf('banks');
/**
 * So many spots are looked at to find out where each patch has to end, so that it takes up its share. For one that takes up less
 * than `FEW` of them, such as the towns of a country, it goes by many more.
 */
const [SPOTS, FEW, MORE] = [2400, 60, 32_768];
/** What a spot can be if it is none of the patches: known water that no patch is made of, or the beach. */
export const [WATER, BEACH] = [-2, -3];
/** The pieces are too small there to say which one it is. */
export const MIXED = -4;
/** From here on down it is one of the zones that begin at some height, such as snow: the first, the second, and so on. */
export const ABOVE = -5;
/** What is written about one spot: the setting, the patch of it if it is one, and what one goes into there if nothing stands on it. */
export interface Ruled {
  readonly setting: Setting;
  readonly patch: Patch | undefined;
  readonly made: string | undefined;
  /** What it is instead of a patch, if it lies so high that there is something else. */
  readonly above?: string;
}
export function ruled(setting: Setting, part: number, above: Tile['above'] = []): Ruled {
  const patch = setting.patches[part];
  const high = part <= ABOVE ? above[ABOVE - part] : undefined;
  if (high) return { setting, patch, made: high.made, above: high.name };
  if (part === WATER || part === BEACH) return { setting, patch, made: part === WATER ? 'water' : 'sand' };
  // where the pieces are too small to be told apart, the largest part stands for all of them
  const { made } = patch ?? setting.patches.reduce((a, b) => (b.share > a.share ? b : a));
  return { setting, patch, made };
}
const [WOOD, FIELD, WET, SAND, ICE, MANY] = [
  LOOKS.indexOf('wood'),
  LOOKS.indexOf('field'),
  LOOKS.indexOf('water'),
  LOOKS.indexOf('sand'),
  LOOKS.indexOf('ice'),
  LOOKS.length,
];
/** A beach is from nothing to so many metres wide, and changes along the shore in pieces of about so many. */
const [STRAND, REACHES] = [130, 2600];
const STRANDS = seedOf('beach');
/** A sort of river is left out of a net if from one to the next there are fewer cells than this. */
const PLAIN = 1.6;
/** A river is part of what covers the ground if the cells of the net are no wider than this part of it. */
const BROAD = 0.4;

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
/** The first ones are not made up where the real ones are known: those are kept in as many sorts, so that two can meet. */
export const KNOWN = 2;
/**
 * But the known ones are only the great ones. So the second sort is there as well, that much narrower, wherever it is further
 * than so many metres from any known one of its own sort. Towards that it dries up.
 */
const [LESSER, GIVES] = [0.45, 7000];
/** Most of the water of a wet land is in its great rivers, and so much narrower are the others. */
const FEW_LEFT = 0.35;
/** A river bends, each bend about so many times as long as the water is wide, and swings out by up to so many times. */
const [BEND, SWING] = [12, 4.5];
/** How steep such chance is where it is 0, and how long all those lines are together on a square that is 1 wide. */
const [STEEP, LONG] = [0.847, 1.527];
/** From how much water on the land there are the last ones, and how much the others are of it by themselves. */
const SOAKED = 0.045;
const OWN = RIVERS.slice(0, 3).reduce((s, r) => s + (r.wide / r.apart) * LONG, 0);

/** How much more a spot at the edge of a known town is like a field, and less like a wood, than chance makes it. */
const WORKED = 0.55;
const NO_TOWNS: readonly Stood[] = [];

/** What is known about the land round the piece that is being grown: how high it lies, and which rivers and towns are there. */
export interface Here {
  readonly lay: Lay | undefined;
  readonly river: River | undefined;
  readonly towns: readonly Stood[];
  /** The patch that those towns are made of. */
  readonly town: string | undefined;
  /** The shore runs where the known places have it, so that nothing of the sea has to be drawn on the land. */
  readonly held: boolean;
  /** Whether a spot is in the sea or in a lake that has a shore of its own. */
  readonly wet?: (p: Vec) => boolean;
}

/** Water that is known and wider than this is the sea and not a river, in metres. */
const SEA_WIDE = 8000;
/** Something that is known to have been there: a line so many metres wide, or an area. */
interface Known {
  readonly patch: number;
  /** Which of the looks it has, or -1. */
  readonly like: number;
  readonly half: number;
  readonly sea: boolean;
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
  readonly #all: readonly Known[];
  readonly #inland: readonly Known[];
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
  /** Ice goes down to the water, and has no beach. */
  readonly #cold: boolean;
  #here: Here | undefined;
  readonly #nearest: Nearest;
  /** It has water that is known, and needs no other. */
  readonly #watered: boolean;
  /** The spot that was asked about last, because its hill and its water are asked for more than once. */
  #spot: Vec | undefined;
  #high = 0;
  #off = 0;
  #worn = 1;
  /** How much of the smaller rivers there is at the last spot, and half the width of the known one that is nearest. */
  #thin = 1;
  readonly #great = new Float64Array(KNOWN);
  /** How far the last spot is from the middle of each sort of river, in metres. The sign says on which side it is. */
  readonly aside = new Float64Array(RIVERS.length);
  /** How far a spot is inside each of the looks, in metres: by what is known, and by what was made up. */
  readonly #sure = new Float64Array(MANY);
  readonly #made = new Float64Array(MANY);

  constructor(setting: Setting, radius = EARTH, here?: Here) {
    this.setting = setting;
    this.#radius = radius;
    this.#nearest = new Nearest(radius);
    const { where, patches } = setting;
    this.middle = where && 'at' in where ? fromLonLat(where.at) : undefined;
    this.#like = patches.map((p) => (p.like ? LOOKS.indexOf(p.like) : -1));
    this.#seeds = patches.map((p) => seedOf(p.cover));
    this.#all = (setting.known ?? []).map((k) => this.#knownOf(k));
    this.#inland = this.#all.filter((k) => !k.sea);
    this.sea = isSea(setting);
    this.#cold = this.#like.at(-1) === ICE;
    // water that is only a small part of the land runs in rivers
    const some = patches.findIndex((p, n) => this.#like[n] === WET && p.share > 0 && p.share < 0.45);
    this.#watered = this.sea || this.#inland.some((k) => k.like === WET);
    this.#stream = this.#watered ? -1 : some;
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
    // how much of it each patch takes up has nothing to do with where on the Earth somebody looks first
    [this.#here, this.#spot] = [here, undefined];
  }

  /** What is known about where something was, as far as it is to be drawn. */
  get #known(): readonly Known[] {
    return this.#here?.held ? this.#inland : this.#all;
  }
  /** How the land really lies, where that is known. */
  get #lay(): Lay | undefined {
    return this.#here?.lay;
  }
  /** The rivers that are known to run here. */
  get #river(): River | undefined {
    return this.#watered ? undefined : this.#here?.river;
  }

  /** The patch that the known towns are made of, or -1. */
  get built(): number {
    if (!this.#here?.town) return -1;
    this.#town ??= this.setting.patches.findIndex((p) => p.cover === this.#here!.town);
    return this.#town;
  }
  #town: number | undefined;
  /** The known towns near the piece of ground that is being grown. */
  get towns(): readonly Stood[] {
    return this.built < 0 ? NO_TOWNS : this.#here!.towns;
  }
  /** Which of them a spot has to do with, and how far it is inside that. */
  near(p: Vec): Nearest {
    return this.#nearest.look(p, this.towns);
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
    const sea = like === WET && wide > SEA_WIDE;
    return { patch, like, half: wide / 2, sea, points, border: line ? undefined : area, middle, round };
  }
  #far(a: Vec, b: Vec): number {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * this.#radius;
  }

  /** Puts the ends of the patches where each of them gets its share of what those before it have left. */
  #share(): void {
    const { patches, id } = this.setting;
    const seed = seedOf(id);
    // away from a known place chance is the same everywhere, and need not be asked again for every setting
    const usual = this.middle ? undefined : chances(this.#radius);
    const wet = this.#stream >= 0 || patches.some((p) => p.lies === 'water');
    let left = Array.from({ length: SPOTS }, (_, i) => {
      const p = this.middle && this.#round(share(seed, i * 2 + 11), share(seed, i * 2 + 12));
      if (p && wet) this.#look(p);
      return { i, p, off: !wet ? 0 : p ? this.#off : this.#bank(usual!.aside(i)) };
    });
    let gone = 0;
    if (this.#stream >= 0) {
      gone = patches[this.#stream]!.share;
      left = left.filter(({ off }) => off > 0);
    }
    const many = left.length;
    patches.forEach((patch, k) => {
      if (k === patches.length - 1) this.#least.push(Number.NEGATIVE_INFINITY);
      else if (k === this.#stream) this.#least.push(Number.POSITIVE_INFINITY);
      else {
        const likes = left.map(({ i, p, off }) =>
          p ? this.#fits(patch, k, p) : this.#likes(patch, usual!.by(i, k), usual!.high(i), off),
        );
        const part = patch.share / (1 - gone);
        const want = Math.min(left.length, Math.round(part * many));
        const end = (): number =>
          want ? Float64Array.from(likes).sort()[likes.length - want]! : Number.POSITIVE_INFINITY;
        const rare = usual && part > 0 && part * SPOTS < FEW && patch.lies !== 'water';
        const least = rare ? usual.least(patch.lies ?? 'any', part) : end();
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
    const { close } = this.near(p);
    const by = this.#byChance(patch, k, p);
    if (!close) return by;
    if (k === this.built) return Number.NEGATIVE_INFINITY;
    const like = this.#like[k];
    return by + WORKED * close * close * (like === FIELD ? 1 : like === WOOD ? -1 : 0);
  }
  #byChance(patch: Patch, k: number, p: Vec): number {
    const s = this.#radius / (patch.wide * 1.7);
    const by = land(p[0] * s, p[1] * s, p[2] * s, this.#seeds[k]!, 3);
    if (!patch.lies || patch.lies === 'any') return by;
    this.#look(p);
    return this.#likes(patch, by, this.#high, this.#off);
  }
  #likes(patch: Patch, by: number, high: number, off: number): number {
    if (!patch.lies || patch.lies === 'any') return by;
    if (patch.lies === 'water') return by * 0.35 - Math.min(off, 6000) / 3000;
    return liking(patch.lies, by, high);
  }
  /** How far a spot is from the nearest bank, if it is so far from the middle of each sort of river. */
  #bank(aside: ArrayLike<number>): number {
    let off = Number.POSITIVE_INFINITY;
    for (let i = 0; i < RIVERS.length && this.#stream >= 0; i++)
      if (this.half(i)) off = Math.min(off, Math.abs(aside[i]!) - this.half(i));
    return off;
  }
  /**
   * Works out the hill and the water of a spot, once, that is so many metres `inland`. What is too small for a net with such
   * cells is left out.
   */
  #look(p: Vec, cell = 0, inland = Number.POSITIVE_INFINITY): void {
    if (p === this.#spot) return;
    this.#spot = p;
    this.#high = hill(p, this.#radius, cell);
    let off = Number.POSITIVE_INFINITY;
    for (const k of this.#known) if (k.like === WET) off = Math.min(off, -this.#deep(k, p));
    const lay = this.#lay?.part ? this.#lay : undefined;
    lay?.look(p);
    // the higher the mountains, the wider the valley, and no brook runs over them
    const deep = lay ? lay.mean + 2 * lay.rough - lay.floor : 0;
    this.#thin = lay ? 1 - ease((lay.rough - 60) / 140) * lay.part : 1;
    this.#worn = worn(off, Math.max(VALLEY, deep), BANK, deep);
    this.aside.fill(Number.POSITIVE_INFINITY);
    const river = this.#river;
    if (river) {
      river.look(p);
      river.half.forEach((half, i) => {
        const far = Math.abs(river.aside[i]!);
        // where it runs through a lake or the sea, the shore of that is its bank
        const through = half && inland > 0 && inland < far && this.#here!.wet?.(river.middle(i));
        this.#great[i] = through ? Math.min(half, far - inland) : half;
      });
    }
    if (this.#stream >= 0 || river) {
      for (let i = 0; i < RIVERS.length; i++) {
        const { apart, valley } = RIVERS[i]!;
        let known = i < KNOWN && river ? river.aside[i]! : undefined;
        if (i === 1 && Math.abs(known ?? 0) > GIVES && this.#stream >= 0 && cell * PLAIN < apart) {
          this.#great[i] = this.#usual(i) * LESSER * ease((Math.abs(known!) - GIVES) / (REACH - GIVES));
          known = undefined;
        }
        if (known === undefined && this.#stream < 0) break;
        const half = this.half(i);
        if (!half || (known === undefined && cell * PLAIN > apart)) continue;
        const aside = known ?? asideOf(i, p, this.#radius, cell);
        this.aside[i] = aside;
        const bank = Math.abs(aside) - half;
        off = Math.min(off, bank);
        const side = i ? valley : Math.max(valley, deep);
        this.#worn = Math.min(this.#worn, worn(bank, side, Math.min(BANK, 6 + half * 2), deep));
      }
    }
    this.#off = off;
  }
  /** Half the width of one sort of river here, in metres. */
  half(i: number): number {
    return i < KNOWN && this.#river ? this.#great[i]! : this.#usual(i);
  }
  /** The same for one that is made up. */
  #usual(i: number): number {
    if (this.#stream < 0) return 0;
    const few = i === 3 && this.#river ? FEW_LEFT : 1;
    return (RIVERS[i]!.wide / 2) * this.wet[i < 3 ? 0 : 1] * (i ? this.#thin : 1) * few;
  }
  /**
   * How high the ground is, in metres. A river has worn down what lies beside it, and its banks are low. So is the shore, which
   * is `inland` metres away, and where the water is at `level`.
   */
  height(p: Vec, inland = Number.POSITIVE_INFINITY, cell = 0, level = 0): number {
    if (this.sea) return 0;
    if (inland <= 0) return level;
    this.#look(p, cell, inland);
    const [low, high] = this.setting.relief;
    let [foot, up, deep] = [0, low + (high - low) * this.#high, 0];
    const lay = this.#lay;
    if (lay?.part) {
      const { part, floor, mean, rough } = lay;
      deep = mean + 2 * rough - level;
      foot = floor * part;
      up += (low + lay.over(p, cell, this.#high) - up) * part;
    }
    const all = this.#off <= 0 ? foot : foot + up * this.#worn;
    if (inland > Math.max(VALLEY, deep)) return all;
    return level + (all - level) * worn(inland, Math.max(VALLEY, deep), BANK, deep);
  }
  /** Which of the zones above some height a spot is in, in place of one of the patches, or -1. */
  #above(p: Vec, inland: number, level: number, like: number): number {
    const lay = this.#lay;
    if (!lay) return -1;
    lay.look(p);
    if (!lay.tall) return -1;
    return lay.zone(p, this.height(p, inland, 0, level), (n) => this.#gives(n, like));
  }
  #gives(zone: number, like: number): boolean {
    const over = this.#lay!.above[zone]!.over;
    return !over || (like >= 0 && over.includes(LOOKS[like]!));
  }
  /** How wide the beach is, in metres. There is none along a lake, nor where there is ice. */
  #beach(p: Vec, inland: number, lake: boolean): number {
    if (this.#cold || lake || inland > STRAND) return 0;
    const s = this.#radius / REACHES;
    return STRAND * Math.min(1, Math.max(0, 0.4 + 1.1 * land(p[0] * s, p[1] * s, p[2] * s, STRANDS, 2)));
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

  /** The sea that is known to begin in this setting, as balls that it is in, and how far a spot is inside it, in metres. */
  get seas(): readonly { middle: Vec; round: number; half: number; deep(p: Vec): number }[] {
    return this.#all
      .filter((k) => k.sea)
      .map((k) => ({ middle: k.middle, round: k.round, half: k.half, deep: (p) => this.#deep(k, p) }));
  }
  /** Which patch a spot belongs to, or that it is water, a beach, or so high that something else lies there. */
  patch(p: Vec, inland = Number.POSITIVE_INFINITY, lake = false, level = 0): number {
    const own = this.#patch(p, inland, lake);
    if (own < 0 || own === this.#stream) return own;
    const above = this.#above(p, inland, level, this.#like[own]!);
    return above < 0 ? own : ABOVE - above;
  }
  #patch(p: Vec, inland: number, lake: boolean): number {
    if (!this.sea && inland <= 0) return WATER;
    for (const k of this.#known) if (this.#deep(k, p) > 0) return k.patch;
    if (!this.sea && inland < this.#beach(p, inland, lake)) return BEACH;
    if (this.#stream >= 0 || this.#river) {
      this.#look(p, 0, inland);
      if (this.#off <= 0) return this.#stream < 0 ? WATER : this.#stream;
    }
    if (this.near(p).deep > 0) return this.built;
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
  read(
    p: Vec,
    cell: number,
    looks: Uint8Array,
    inland = Number.POSITIVE_INFINITY,
    lake = false,
    level = 0,
  ): number {
    const { patches } = this.setting;
    const sure = this.#sure.fill(Number.NEGATIVE_INFINITY);
    const made = this.#made.fill(Number.NEGATIVE_INFINITY);
    let found = -1;
    let out = Number.POSITIVE_INFINITY;
    if (this.sea) out = -inland;
    else if (inland < Number.POSITIVE_INFINITY) {
      out = inland;
      sure[WET] = -inland;
      if (inland <= 0) found = WATER;
      const beach = this.#beach(p, inland, lake);
      if (beach) sure[SAND] = Math.min(inland, beach - inland);
      if (beach > inland && inland > 0) found = BEACH;
    }
    for (const one of this.#known) {
      const deep = this.#deep(one, p);
      if (one.like >= 0) sure[one.like] = Math.max(sure[one.like]!, Math.min(deep, out));
      if (deep > 0 && found === -1) found = one.patch;
      out = Math.min(out, -deep);
    }
    if (this.#stream >= 0 || this.#river) {
      this.#look(p, cell, inland);
      if (this.#off <= 0 && found === -1) found = this.#stream < 0 ? WATER : this.#stream;
      // on a net that is wider than the river it is only told by how far its middle is, or it would blur over all of the land
      if (cell < 2 * this.half(0) * BROAD) {
        sure[WET] = Math.max(sure[WET]!, -this.#off);
        out = Math.min(out, this.#off);
      }
    }
    const { deep: town } = this.near(p);
    if (town > Number.NEGATIVE_INFINITY) {
      const like = this.#like[this.built]!;
      if (like >= 0) sure[like] = Math.max(sure[like]!, Math.min(town, out));
      if (town > 0 && found === -1) found = this.built;
      out = Math.min(out, -town);
    }
    const blurred = this.blurred(cell);
    let free = Number.POSITIVE_INFINITY;
    if (blurred === 1) free = Number.NEGATIVE_INFINITY;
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
    if (found === -1) found = MIXED;
    const part = (deep: number): number => Math.min(1, Math.max(0, 0.5 + deep / (4 * cell)));
    for (let c = 0; c < MANY; c++) {
      const by = part(made[c]!) * (1 - blurred) + this.#whole[c]! * blurred;
      looks[c] = 255 * Math.max(Math.min(by, part(out)), part(sure[c]!));
    }
    const lay = this.#lay;
    if (inland <= 0 || !lay?.tall) return found;
    // what lies up there covers what would be there otherwise
    const high = this.height(p, inland, cell, level);
    lay.above.forEach(({ like, over }, k) => {
      const share = lay.share(k, high, cell);
      if (!share) return;
      let taken = 0;
      for (let c = 0; c < MANY; c++) {
        if (over && !over.includes(LOOKS[c]!)) continue;
        taken += looks[c]!;
        looks[c]! *= 1 - share;
      }
      const c = like ? LOOKS.indexOf(like) : -1;
      if (c >= 0) looks[c] = Math.min(255, looks[c]! + share * (over ? taken : 255));
    });
    if (found < 0 || found === this.#stream || blurred === 1) return found;
    const above = this.#above(p, inland, level, this.#like[found]!);
    return above < 0 ? found : ABOVE - above;
  }
  /** Whether the pieces are too small to be told apart on such a net, from 0 to 1. */
  blurred(cell: number): number {
    return ease((cell / this.#piece - 0.35) / 1.1);
  }
  /** How far it is to the nearest bank of a river, in metres. It is less than nothing in the water. */
  bank(p: Vec, inland = Number.POSITIVE_INFINITY, cell = 0): number {
    if (this.sea) return inland < 0 ? inland : Number.NEGATIVE_INFINITY;
    this.#look(p, cell, inland);
    return Math.min(this.#off, inland);
  }
}

/** How much a spot is the sort of place where a patch is, by chance and by how high the spot lies. */
const liking = (lies: 'high' | 'low' | 'any', by: number, high: number): number =>
  lies === 'any' ? by : by * 0.6 + (lies === 'high' ? 1 : -1) * (high - 0.5);
/** How much of a hill is left so far from the bank of a river, from 0 to 1. The bank itself is low, however `deep` the valley. */
const worn = (off: number, valley: number, bank: number, deep = 0): number => {
  const low = Math.min(0.08, 14 / Math.max(deep, 1));
  return low * ease(off / bank) + (1 - low) * ease(off / valley);
};
/** How high a spot is, from the hollows to the hills. Those that are finer than such cells are left out. */
function hill(p: Vec, radius: number, cell = 0): number {
  const s = radius / HILLS;
  const times = cell ? Math.min(4, Math.max(0, Math.ceil(Math.log2(HILLS / cell)))) : 4;
  if (!times) return 0.5;
  // each has half of what the one before it has, and all of them together have 1
  const all = (2 - 0.5 ** (times - 1)) / 1.875;
  return Math.min(1, Math.max(0, 0.5 + 0.95 * all * land(p[0] * s, p[1] * s, p[2] * s, RELIEF, times)));
}
/** How far a spot is from the middle of the nearest river of one sort, in metres, with a sign for the side it is on. */
export function asideOf(sort: number, p: Vec, radius: number, cell = 0): number {
  const { apart, wide, seed } = RIVERS[sort]!;
  const s = radius / apart;
  const far = (land(p[0] * s, p[1] * s, p[2] * s, seed, 2) * apart) / STEEP;
  // near the water it is worth it to bend it, and far from it nobody could tell
  const swing = wide * SWING;
  const near = 1 - ease(Math.abs(far) / swing / 4 - 1);
  if (!near || cell > wide * BEND * 0.3) return far;
  let [x, y, z] = [p[0] * s, p[1] * s, p[2] * s];
  let [b, off] = [radius / (wide * BEND), (near * swing) / apart];
  for (let i = 0; i < 2; i++) {
    x += off * hills(p[0] * b + 3.1, p[1] * b, p[2] * b, seed + 11 + i);
    y += off * hills(p[0] * b, p[1] * b + 7.7, p[2] * b, seed + 23 + i);
    z += off * hills(p[0] * b, p[1] * b, p[2] * b + 5.3, seed + 37 + i);
    b *= 2.3;
    off *= 0.4;
  }
  return (land(x, y, z, seed, 2) * apart) / STEEP;
}
/** Whether a setting is a piece of the sea. */
export const isSea = ({ patches }: Setting): boolean => patches.at(-1)?.like === 'water';
/** Somewhere on the whole ball. */
function anywhere(a: number, b: number): Vec {
  const z = a * 2 - 1;
  const flat = Math.sqrt(1 - z * z);
  return [flat * Math.cos(b * 2 * Math.PI), flat * Math.sin(b * 2 * Math.PI), z];
}
/** What chance comes to at many spots, worked out once. Each patch goes through them in an order of its own. */
let once: { readonly by: Float64Array; readonly high: Float64Array } | undefined;
const STRIDES = [7, 11, 13, 17, 19, 23, 29, 31, 37, 41];
/** The same for how much a spot is like a patch that lies high, low or anywhere, from the least to the most. */
const most = new Map<string, Float64Array>();
/** How far such a spot is from the middle of each sort of river, on a ball of some size. */
const asides = new Map<number, Float64Array>();
function chances(radius: number): {
  by(i: number, patch: number): number;
  high(i: number): number;
  aside(i: number): Float64Array;
  /** How much a spot has to be like a patch, if so small a part of all spots are to be in it. */
  least(lies: 'high' | 'low' | 'any', part: number): number;
} {
  if (!once) {
    once = { by: new Float64Array(MORE), high: new Float64Array(MORE) };
    for (let i = 0; i < MORE; i++) {
      const p = anywhere(share(RELIEF, i * 2), share(RELIEF, i * 2 + 1));
      once.by[i] = land(p[0] * 900, p[1] * 900, p[2] * 900, 1, 3);
      once.high[i] = hill(p, EARTH);
    }
  }
  const { by, high } = once;
  return {
    by: (i, patch) => by[(i * STRIDES[patch % STRIDES.length]! + patch * 997 + 1) % SPOTS]!,
    high: (i) => high[i]!,
    aside: (i) => {
      let all = asides.get(radius);
      if (!all) {
        all = new Float64Array(SPOTS * RIVERS.length);
        for (let k = 0; k < SPOTS; k++) {
          const p = anywhere(share(BANKS, k * 2), share(BANKS, k * 2 + 1));
          for (let n = 0; n < RIVERS.length; n++) all[k * RIVERS.length + n] = asideOf(n, p, radius);
        }
        asides.set(radius, all);
      }
      return all.subarray(i * RIVERS.length, (i + 1) * RIVERS.length);
    },
    least: (lies, part) => {
      let all = most.get(lies);
      if (!all) {
        // the hill of a spot has nothing to do with the chance of another one
        all = by.map((b, i) => liking(lies, b, high[(i * 7 + 1) % MORE]!)).sort();
        most.set(lies, all);
      }
      return all[MORE - Math.max(1, Math.round(part * MORE))]!;
    },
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
