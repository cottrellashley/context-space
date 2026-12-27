import { toLonLat, type Vec } from './cells.ts';
import { land, seedOf } from './chance.ts';
import { mountains } from './mountains.ts';
import type { Heights } from './rules.ts';

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** One number for each cell of a map of the whole Earth, going over smoothly from the middle of one to the next. */
class Smooth {
  readonly #of: ArrayLike<number>;
  readonly #cell: number;
  readonly #wide: number;
  readonly #tall: number;
  constructor(cell: number, of: ArrayLike<number>) {
    [this.#cell, this.#of] = [cell, of];
    [this.#wide, this.#tall] = [Math.round(360 / cell), Math.round(180 / cell)];
    if (of.length !== this.#wide * this.#tall) throw new Error(`A map with ${of.length} cells of ${cell}`);
  }
  at(lon: number, lat: number): number {
    const wide = this.#wide;
    const x = (lon + 180) / this.#cell;
    const y = (90 - lat) / this.#cell;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = x - i - 0.5;
    const v = y - j - 0.5;
    const [a, b, c] = [0.5 * (0.5 - u) ** 2, 0.75 - u * u, 0.5 * (0.5 + u) ** 2];
    const row = (n: number): number => {
      const k = Math.min(this.#tall - 1, Math.max(0, n)) * wide;
      const o = this.#of;
      return (
        a * o[k + ((i - 1 + wide) % wide)]! + b * o[k + ((i + wide) % wide)]! + c * o[k + ((i + 1) % wide)]!
      );
    };
    return 0.5 * (0.5 - v) ** 2 * row(j - 1) + (0.75 - v * v) * row(j) + 0.5 * (0.5 + v) ** 2 * row(j + 1);
  }
}

/** The hills of a setting go from 0 to 1, and spread by so much round their mean. */
const HILLED = 0.158;
/** Where heights spread by the first there are only soft hills, and by the second only sharp crests, in metres. */
const [SOFT, SHARP] = [40, 260];
/** On a net with such cells no mountain can be told from the next, in metres. */
const COARSE = 9000;
/** The edge of the snow is ragged by so many metres, in pieces of about so many. */
const [RAG, RAGS] = [70, 900];
const RAGGED = seedOf('snow line');

/** How the land really lies: how high it is at a spot, and what is there because of that. It is asked for one spot after another. */
export class Lay {
  readonly #radius: number;
  readonly #mean: Smooth;
  readonly #rough: Smooth;
  readonly #from: number;
  readonly #comes: number;
  readonly above: NonNullable<Heights['above']>;
  readonly #lines: readonly Smooth[];
  /** How much of this counts at the date that is asked for, from 0 to 1. The rest is as the setting says. */
  part = 1;
  #spot: Vec | undefined;
  /** The height of the valleys at the last spot, how high it is on average, and how far heights spread round that, in metres. */
  floor = 0;
  mean = 0;
  rough = 0;
  /** How much the land there is a range of mountains and not of hills, from 0 to 1. */
  wild = 0;
  /** From which height on each of the zones begins there. */
  readonly begins: Float64Array;

  constructor(h: Heights, radius: number) {
    this.#radius = radius;
    [this.#mean, this.#rough] = [new Smooth(h.cell, h.mean), new Smooth(h.cell, h.rough)];
    [this.#from, this.#comes] = [h.from ?? Number.NEGATIVE_INFINITY, h.comes ?? 1];
    this.above = h.above ?? [];
    this.#lines = this.above.map((a) => new Smooth(a.cell, a.from));
    this.begins = new Float64Array(this.above.length);
  }
  /** From here on this date counts. */
  at(year: number): void {
    this.part = this.#from === Number.NEGATIVE_INFINITY ? 1 : ease((year - this.#from) / this.#comes + 1);
  }
  look(p: Vec): void {
    if (p === this.#spot) return;
    this.#spot = p;
    const [lon, lat] = toLonLat(p);
    this.mean = this.#mean.at(lon, lat);
    // what is flat on such a map still has something of a slope
    this.rough = Math.max(this.#rough.at(lon, lat), Math.min(1.5, this.mean * 0.2), 0.01);
    this.floor = Math.max(0, this.mean - this.rough);
    this.wild = ease((this.rough - SOFT) / (SHARP - SOFT));
    for (let k = 0; k < this.begins.length; k++) this.begins[k] = this.#lines[k]!.at(lon, lat);
  }
  /** How far the last spot lies above its valley, in metres. `hill` is how high it is on its hill, from 0 to 1. */
  over(p: Vec, cell: number, hill: number): number {
    let z = (hill - 0.5) / HILLED;
    if (this.wild) z += (mountains(p, this.#radius, cell) - z) * this.wild;
    const up = z + (this.mean - this.floor) / this.rough;
    return this.rough * (up > 0.5 ? up : up < -0.5 ? 0 : (up + 0.5) ** 2 / 2);
  }
  /** Whether anything near the last spot can be so high that one of the zones begins there. */
  get tall(): boolean {
    if (this.part < 0.5) return false;
    const top = this.mean + 4 * this.rough + 2 * RAG;
    for (const b of this.begins) if (top > b) return true;
    return false;
  }
  /** Which of the zones a spot is in, if it is so high, or -1. The higher ones lie on the lower ones. */
  zone(p: Vec, high: number, over: (n: number) => boolean): number {
    const s = this.#radius / RAGS;
    const ragged = high + RAG * 2 * land(p[0] * s, p[1] * s, p[2] * s, RAGGED, 2);
    for (let k = this.begins.length - 1; k >= 0; k--) if (ragged > this.begins[k]! && over(k)) return k;
    return -1;
  }
  /** How much of the ground round a point of a net is in each of the zones or above, from 0 to 1. */
  share(k: number, high: number, cell: number): number {
    // the hills that are too fine for the net are still there
    const spread = RAG * 0.5 + this.rough * Math.min(1, cell / COARSE) ** 0.7;
    return ease(0.5 + (high - this.begins[k]!) / (4 * spread));
  }
}
