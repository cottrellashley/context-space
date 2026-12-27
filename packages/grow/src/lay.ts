import { toLonLat, type Vec } from './cells.ts';
import { land, seedOf } from './chance.ts';
import { mountains } from './mountains.ts';
import type { Heights } from './rules.ts';
import { Smooth } from './smooth.ts';

const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** The hills of a setting go from 0 to 1, and spread by so much round their mean. */
const HILLED = 0.158;
/** Where heights spread by the first there are only soft hills, and by the second only sharp crests, in metres. */
const [SOFT, SHARP] = [40, 260];
/** On a net with such cells no mountain can be told from the next, in metres. */
const COARSE = 9000;
/**
 * People built their towns on the floor of a valley and not on its sides. In a town the heights spread by no more than so many
 * metres, and it takes such a part of the town's width and so many metres more until it is as steep as elsewhere.
 */
const [GENTLE, WIDER, MORE] = [28, 1.2, 1500];
/** The edge of the snow is ragged by so many metres, in pieces of about so many. */
const [RAG, RAGS] = [70, 900];
const RAGGED = seedOf('snow line');

/** A spot with gentle land round it, as far as so many metres. */
export interface Flat {
  readonly at: Vec;
  readonly round: number;
}
/** How far the land round one of them goes by it, in metres. */
export const flatTo = (round: number): number => round * (1 + WIDER) + MORE;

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
  #flats: readonly (Flat & { readonly floor: number })[] = [];
  /** How near a town is to the last spot, from 0 to 1 in it. */
  #close = 0;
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
  /** From here on it is asked about a piece of ground with these near by. */
  near(flats: readonly Flat[]): void {
    this.#flats = [];
    this.#flats = flats.map((f) => {
      this.look(f.at);
      return { ...f, floor: this.floor };
    });
    this.#spot = undefined;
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
    this.#close = 0;
    if (this.#flats.length) this.#level(p);
    for (let k = 0; k < this.begins.length; k++) this.begins[k] = this.#lines[k]!.at(lon, lat);
  }
  /** Near a town the floor of the valley is as high as in the middle of the town. */
  #level(p: Vec): void {
    let [sum, all] = [0, 0];
    for (const { at, round, floor } of this.#flats) {
      const far = Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2]) * this.#radius;
      const own = ease((flatTo(round) - far) / (flatTo(round) - round));
      // in one of them the others count for nothing, and between them each has its part
      const by = own / (1 + 1e-6 - own);
      [this.#close, sum, all] = [Math.max(this.#close, own), sum + by * floor, all + by];
    }
    if (all) this.floor += this.#close * (sum / all - this.floor);
  }
  /** How far the last spot lies above its valley, in metres. `hill` is how high it is on its hill, from 0 to 1. */
  over(p: Vec, cell: number, hill: number): number {
    let z = (hill - 0.5) / HILLED;
    if (this.wild) z += (mountains(p, this.#radius, cell) - z) * this.wild;
    const up = z + (this.mean - this.floor) / this.rough;
    const spread = this.rough + this.#close * Math.min(0, GENTLE - this.rough);
    return spread * (up > 0.5 ? up : up < -0.5 ? 0 : (up + 0.5) ** 2 / 2);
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
