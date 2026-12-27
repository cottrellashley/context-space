import { EARTH, frameAt, fromLonLat, type LonLat, toLonLat, type Vec } from './cells.ts';
import { land, mix, seedOf, share } from './chance.ts';
import { COVERS, type Patch, type Setting, type Shape } from './rules.ts';

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** From one hill to the next, in metres, and how far a river has worn down the land beside it. */
const [HILLS, VALLEY] = [9000, 1800];
/** So many spots are looked at to find out where each patch has to end, so that it takes up its share. */
const SPOTS = 2400;

interface Line {
  readonly patch: number;
  readonly half: number;
  readonly points: readonly Vec[];
}
interface Area {
  readonly patch: number;
  readonly border: readonly LonLat[];
  readonly box: readonly [west: number, south: number, east: number, north: number];
}

/**
 * The ground of one setting: how high it is and what covers it, at every point. It is made by chance, but always the same,
 * and each cover takes up the share that the setting says.
 */
export class Ground {
  readonly setting: Setting;
  readonly seed: number;
  readonly middle: Vec | undefined;
  readonly #radius: number;
  readonly #lines: Line[] = [];
  readonly #areas: Area[] = [];
  /** How much a spot has to be like each patch before it is one. */
  readonly #least: number[] = [];
  /** How much of the whole setting is wood, field, town and water. */
  readonly #whole = [0, 0, 0, 0];
  /** The widest piece that any patch has. */
  readonly widest: number;
  /** The spot that was asked about last, because its hill and its water are asked for more than once. */
  #spot: Vec | undefined;
  #high = 0;
  #off = 0;

  constructor(setting: Setting, radius = EARTH) {
    this.setting = setting;
    this.seed = seedOf(setting.id);
    this.#radius = radius;
    this.middle = setting.where && fromLonLat(setting.where.at);
    this.widest = Math.max(...setting.patches.map((p) => p.wide));
    let left = 1;
    setting.patches.forEach((p, n) => {
      const part = n === setting.patches.length - 1 ? left : Math.min(left, p.share);
      left -= part;
      const like = p.like ? COVERS.indexOf(p.like) : -1;
      if (like >= 0) this.#whole[like]! += part;
    });
    for (const k of setting.known ?? []) this.#know(k);
    this.#share();
  }

  #know({ cover, line, wide = 0, area }: Shape): void {
    const found = this.setting.patches.findIndex((p) => p.cover === cover);
    const patch = found < 0 && cover === 'water' ? WATER : found;
    if (patch < 0 && patch !== WATER) throw new Error(`${this.setting.id} has no patch of ${cover}`);
    if (line) this.#lines.push({ patch, half: wide / 2, points: line.map(fromLonLat) });
    if (area) {
      const [x, y] = [area.map((p) => p[0]), area.map((p) => p[1])];
      const box = [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)] as const;
      this.#areas.push({ patch, border: area, box });
    }
  }

  /** Puts the ends of the patches where each of them gets its share of what those before it have left. */
  #share(): void {
    const { where, patches } = this.setting;
    const frame = this.middle && frameAt(this.middle);
    let left: Vec[] = [];
    for (let i = 0; i < SPOTS; i++) {
      const [a, b] = [share(this.seed, i * 2 + 11), share(this.seed, i * 2 + 12)];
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
      const likes = left.map((p) => this.#like(patch, k, p));
      const many = Math.min(left.length, Math.round(patch.share * SPOTS));
      const least = many ? [...likes].sort((a, b) => b - a)[many - 1]! : Number.POSITIVE_INFINITY;
      this.#least.push(least);
      left = left.filter((_, i) => likes[i]! < least);
    });
  }

  /** How much a spot is the sort of place where there is such a patch. */
  #like(patch: Patch, k: number, p: Vec): number {
    const s = this.#radius / (patch.wide * 1.7);
    const by = land(p[0] * s, p[1] * s, p[2] * s, mix(this.seed, k, 71), 3);
    if (!patch.lies || patch.lies === 'any') return by;
    this.#look(p);
    if (patch.lies === 'water') return by * 0.35 - this.#off / 3000;
    return by * 0.6 + (patch.lies === 'high' ? 1 : -1) * (this.#high - 0.5);
  }
  /** Works out the hill and the water of a spot, once. */
  #look(p: Vec): void {
    if (p === this.#spot) return;
    this.#spot = p;
    const s = this.#radius / HILLS;
    this.#high = Math.min(1, Math.max(0, 0.5 + 0.95 * land(p[0] * s, p[1] * s, p[2] * s, this.seed, 4)));
    this.#off = Number.POSITIVE_INFINITY;
    for (const l of this.#lines) {
      if (l.patch === WATER || this.setting.patches[l.patch]!.like === 'water') {
        this.#off = Math.min(this.#off, this.#beside(l, p) - l.half);
      }
    }
  }

  /** How high the ground is, in metres. A river has worn down what lies beside it. */
  height(p: Vec): number {
    this.#look(p);
    const [low, high] = this.setting.relief;
    return this.#off <= 0 ? 0 : (low + (high - low) * this.#high) * (0.08 + 0.92 * ease(this.#off / VALLEY));
  }
  /** How far it is from a point to the middle of a line, in metres along the ground. */
  #beside({ points }: Line, p: Vec): number {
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
    return Math.sqrt(Math.max(0, least)) * this.#radius;
  }

  /** Which patch a spot belongs to. It is `WATER` where there is a known river that no patch is made of. */
  patch(p: Vec): number {
    for (const l of this.#lines) if (this.#beside(l, p) < l.half) return l.patch;
    if (this.#areas.length) {
      const at = toLonLat(p);
      for (const a of this.#areas) if (inside(a, at)) return a.patch;
    }
    const { patches } = this.setting;
    for (let k = 0; k < patches.length; k++) {
      if (this.#least[k] === Number.NEGATIVE_INFINITY) return k;
      if (this.#like(patches[k]!, k, p) >= this.#least[k]!) return k;
    }
    return patches.length - 1;
  }
  /**
   * What the ground is like round a spot, as shares of wood, field, town and water. Where the pieces are too small to be told
   * apart, each has the share that it has of the whole.
   */
  shares(patch: number, cell: number, out: Uint8Array, k: number): void {
    const { patches } = this.setting;
    const like = patch === WATER ? 'water' : patches[patch]!.like;
    const blurred = patch === WATER ? 0 : ease((cell / patches[patch]!.wide - 0.4) / 1.2);
    for (let i = 0; i < 4; i++) {
      const here = +(like === COVERS[i]);
      out[k + i] = 255 * (here + (this.#whole[i]! - here) * blurred);
    }
  }
}
/** A known river that none of the patches is made of. */
export const WATER = -2;

function inside({ border, box }: Area, [x, y]: LonLat): boolean {
  if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) return false;
  let is = false;
  for (let i = 0, k = border.length - 1; i < border.length; k = i++) {
    const [[ax, ay], [bx, by]] = [border[i]!, border[k]!];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) is = !is;
  }
  return is;
}
