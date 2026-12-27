import { EARTH, frameAt, fromLonLat, type LonLat, toLonLat, type Vec } from './cells.ts';
import { land, seedOf, share } from './chance.ts';
import { COVERS, type Patch, type Setting, type Shape } from './rules.ts';

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** From one hill to the next, in metres, how far a river has worn down the land beside it, and how wide its banks are. */
const [HILLS, VALLEY, BANK] = [9000, 1800, 200];
/** The hills are the same in every setting, so that they stay where they are when the woods on them go. */
const RELIEF = seedOf('hills');
/** So many spots are looked at to find out where each patch has to end, so that it takes up its share. */
const SPOTS = 2400;
/** A known river that none of the patches is made of. */
export const WATER = -2;

/** Something that is known to have been there: a line so many metres wide, or an area. */
interface Known {
  readonly patch: number;
  /** Which of the four covers it looks like, or -1. */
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
  /** For each patch, which of the four covers it looks like, and a number that comes from what it is called. */
  readonly #like: readonly number[];
  readonly #seeds: readonly number[];
  /** How much of the whole setting is wood, field, town and water, and how wide a piece of it is on average. */
  readonly #whole = [0, 0, 0, 0];
  readonly #piece: number;
  /** The spot that was asked about last, because its hill and its water are asked for more than once. */
  #spot: Vec | undefined;
  #high = 0;
  #off = 0;
  /** How far a spot is inside each of the four covers, in metres: by what is known, and by what was made up. */
  readonly #sure = new Float64Array(4);
  readonly #made = new Float64Array(4);

  constructor(setting: Setting, radius = EARTH) {
    this.setting = setting;
    this.#radius = radius;
    this.middle = setting.where && fromLonLat(setting.where.at);
    const { patches } = setting;
    this.#like = patches.map((p) => (p.like ? COVERS.indexOf(p.like) : -1));
    this.#seeds = patches.map((p) => seedOf(p.cover));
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
    this.#known = (setting.known ?? []).map((k) => this.#knownOf(k));
    this.#share();
  }

  #knownOf({ cover, line, wide = 0, area }: Shape): Known {
    const found = this.setting.patches.findIndex((p) => p.cover === cover);
    const patch = found < 0 && cover === 'water' ? WATER : found;
    if (patch < 0 && patch !== WATER) throw new Error(`${this.setting.id} has no patch of ${cover}`);
    const like = patch === WATER ? COVERS.indexOf('water') : this.#like[patch]!;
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
    const { where, patches, id } = this.setting;
    const frame = this.middle && frameAt(this.middle);
    const seed = seedOf(id);
    let left: Vec[] = [];
    for (let i = 0; i < SPOTS; i++) {
      const [a, b] = [share(seed, i * 2 + 11), share(seed, i * 2 + 12)];
      if (frame && where) {
        const [r, turn] = [Math.sqrt(a) * (where.within / this.#radius), b * 2 * Math.PI];
        const [x, y] = [r * Math.cos(turn), r * Math.sin(turn)];
        const p = frame.at.map((v, k) => v + frame.east[k]! * x + frame.north[k]! * y) as unknown as Vec;
        const long = Math.hypot(...p);
        left.push([p[0] / long, p[1] / long, p[2] / long]);
      } else {
        const z = a * 2 - 1;
        const flat = Math.sqrt(1 - z * z);
        left.push([flat * Math.cos(b * 2 * Math.PI), flat * Math.sin(b * 2 * Math.PI), z]);
      }
    }
    patches.forEach((patch, k) => {
      if (k === patches.length - 1) {
        this.#least.push(Number.NEGATIVE_INFINITY);
        return;
      }
      const likes = left.map((p) => this.#fits(patch, k, p));
      const many = Math.min(left.length, Math.round(patch.share * SPOTS));
      const least = many ? [...likes].sort((a, b) => b - a)[many - 1]! : Number.POSITIVE_INFINITY;
      this.#least.push(least);
      left = left.filter((_, i) => likes[i]! < least);
    });
  }

  /** How much a spot is the sort of place where there is such a patch. */
  #fits(patch: Patch, k: number, p: Vec): number {
    const s = this.#radius / (patch.wide * 1.7);
    const by = land(p[0] * s, p[1] * s, p[2] * s, this.#seeds[k]!, 3);
    if (!patch.lies || patch.lies === 'any') return by;
    this.#look(p);
    if (patch.lies === 'water') return by * 0.35 - Math.min(this.#off, 6000) / 3000;
    return by * 0.6 + (patch.lies === 'high' ? 1 : -1) * (this.#high - 0.5);
  }
  /** Works out the hill and the water of a spot, once. */
  #look(p: Vec): void {
    if (p === this.#spot) return;
    this.#spot = p;
    const s = this.#radius / HILLS;
    this.#high = Math.min(1, Math.max(0, 0.5 + 0.95 * land(p[0] * s, p[1] * s, p[2] * s, RELIEF, 4)));
    this.#off = Number.POSITIVE_INFINITY;
    const water = COVERS.indexOf('water');
    for (const k of this.#known) if (k.like === water) this.#off = Math.min(this.#off, -this.#deep(k, p));
  }
  /** How high the ground is, in metres. A river has worn down what lies beside it, and its banks are low. */
  height(p: Vec): number {
    this.#look(p);
    if (this.#off <= 0) return 0;
    const [low, high] = this.setting.relief;
    const worn = 0.08 * ease(this.#off / BANK) + 0.92 * ease(this.#off / VALLEY);
    return (low + (high - low) * this.#high) * worn;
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
    const { patches } = this.setting;
    for (let k = 0; k < patches.length - 1; k++) {
      if (this.#fits(patches[k]!, k, p) >= this.#least[k]!) return k;
    }
    return patches.length - 1;
  }

  /**
   * The same for a point of a net whose points are `cell` metres apart. It also writes down how much of the ground there is
   * wood, field, town and water, from 0 to 255. A border runs where that is a half, and between the points of the net it runs
   * as smoothly as it should. Where the pieces are too small to be told apart, each cover has its share of the whole instead.
   */
  read(p: Vec, cell: number, cover: Uint8Array, k: number): number {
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
    let free = Number.POSITIVE_INFINITY;
    for (let n = 0; n < patches.length && free > -4 * cell; n++) {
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
    for (let c = 0; c < 4; c++) {
      const by = part(made[c]!) * (1 - blurred) + this.#whole[c]! * blurred;
      cover[k + c] = 255 * Math.max(Math.min(by, part(out)), part(sure[c]!));
    }
    return found;
  }
  /** Whether the pieces are too small to be told apart on such a net, from 0 to 1. */
  blurred(cell: number): number {
    return ease((cell / this.#piece - 0.35) / 1.1);
  }
  /** How far it is to the nearest bank of a water that is known, in metres. It is less than nothing in the water. */
  bank(p: Vec): number {
    this.#look(p);
    return this.#off;
  }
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
