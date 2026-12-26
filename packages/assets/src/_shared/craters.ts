import { clamp, type Globe, mix, type Pen, partLog, type Sheet, TAU, type Trace } from '@hkp/engine';
import { lit, SUN } from './light.ts';

/** So many craters are handed to the pen at once. It takes much longer over one long path than over a few short ones. */
const MOST = 24;
/** The corners of a rim, and how each of them stands to the light. */
const CORNERS = 40;
const COS = Float64Array.from({ length: CORNERS }, (_, i) => Math.cos((i / CORNERS) * TAU));
const SIN = Float64Array.from({ length: CORNERS }, (_, i) => Math.sin((i / CORNERS) * TAU));
/** From one stroke of a wall to the next, in pixels. */
const APART = 2.7;

/** A number from -1 to 1 that is always the same for the same place of the same crater. */
const uneven = (i: number, k: number): number =>
  Math.sin(i * 12.9 + k * 2.1) * 0.6 + Math.sin(i * 7.3 + k * 5.2) * 0.4;

/**
 * Craters on a globe, drawn as the maps of the Moon used to be: a fine rim, strokes that run down the wall which lies in the shade,
 * and strokes that run down the slope outside on the other side. On the blackboard it is the walls in the light that are drawn.
 */
export class Craters {
  /** x, y and z of the middle of each, and how far its rim is from there, as an angle. */
  readonly list: ArrayLike<number>;
  readonly count: number;
  // the crater in hand: its middle on the page, the arm that points to the light or from it, and the one across
  #x = 0;
  #y = 0;
  #ax = 0;
  #ay = 0;
  #bx = 0;
  #by = 0;

  constructor(list: ArrayLike<number>) {
    this.list = list;
    this.count = list.length / 4;
  }

  /** `rows` turns them into the directions of the eye, and `much` says how far each of them has come, from 0 to 1. */
  draw(pen: Pen, globe: Globe, rows: Float64Array, much?: (i: number) => number, ink?: string): void {
    for (let first = 0; first < this.count; first += MOST) {
      const some: Trace = (to) => {
        const end = Math.min(this.count, first + MOST);
        for (let i = first; i < end; i++) this.#one(to, pen, globe, rows, i, much ? much(i) : 1);
      };
      pen.fill(some, ink);
    }
  }

  #one(to: Sheet, pen: Pen, globe: Globe, m: Float64Array, i: number, much: number): void {
    const { list } = this;
    const whole = list[i * 4 + 3]!;
    const height = globe.size * pen.px;
    if (much <= 0.02 || whole * height < 0.8) return;
    const a = list[i * 4]!;
    const b = list[i * 4 + 1]!;
    const c = list[i * 4 + 2]!;
    const x = m[0]! * a + m[1]! * b + m[2]! * c;
    const y = m[3]! * a + m[4]! * b + m[5]! * c;
    const z = m[6]! * a + m[7]! * b + m[8]! * c;
    const sine = Math.sin(whole);
    // close to the edge of what can be seen it opens up from a point, so that none of it comes over the edge
    const inside =
      globe.round >= 1
        ? z / sine - 1
        : ((globe.reach - Math.abs(Math.atan2(x, z))) * Math.sqrt(Math.max(0, 1 - y * y))) / sine - 1;
    const reach = whole * much * clamp(inside);
    const wide = reach * height;
    if (wide < 0.8) return;
    this.#lay(globe, x, y, z, reach, pen.inks.board);

    // The lower the light stands the longer the shadow, until there is no light to throw one.
    const high = lit(x, y, z);
    const low = 1 - clamp(high);
    const day = clamp((high + 0.2) / 0.28);
    if (day <= 0) return;
    const rim = (mix(0.3, 0.62, partLog(wide, 1, 20)) * clamp((wide - 0.8) / 1.2) * day) / wide;
    // the smallest are a crescent and no more, and in the larger ones it is parted into strokes
    const strokes = partLog(wide, 2.6, 6);
    const dark = mix(mix(0.22, 0.5, low), mix(0.05, 0.1, low), strokes) * day;
    this.#rim(to, i, rim, dark, wide);
    if (strokes > 0) this.#walls(to, i, wide, mix(0.24, 0.62, low) * strokes, day);
  }

  /** Where the crater lies on the page. */
  #lay(globe: Globe, x: number, y: number, z: number, reach: number, board: boolean): void {
    // the way to the light along the ground, and the way across it
    const high = lit(x, y, z);
    let tx = SUN[0] - high * x;
    let ty = SUN[1] - high * y;
    let tz = SUN[2] - high * z;
    const long = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1;
    tx /= long;
    ty /= long;
    tz /= long;
    const s = Math.sin(reach) * (board ? -1 : 1);
    const near = Math.cos(reach);
    globe.lay(x * near + tx * s, y * near + ty * s, z * near + tz * s);
    const px = globe.x;
    const py = globe.y;
    globe.lay(x * near - tx * s, y * near - ty * s, z * near - tz * s);
    this.#x = (px + globe.x) / 2;
    this.#y = (py + globe.y) / 2;
    this.#ax = px - this.#x;
    this.#ay = py - this.#y;
    globe.lay(
      x * near + (y * tz - z * ty) * s,
      y * near + (z * tx - x * tz) * s,
      z * near + (x * ty - y * tx) * s,
    );
    this.#bx = globe.x - this.#x;
    this.#by = globe.y - this.#y;
  }

  #put(to: Sheet, cos: number, sin: number, far: number, lift: boolean): void {
    const x = this.#x + (this.#ax * cos + this.#bx * sin) * far;
    const y = this.#y + (this.#ay * cos + this.#by * sin) * far;
    if (lift) to.moveTo(x, y);
    else to.lineTo(x, y);
  }

  /** The rim, as a band that is wider where the wall under it lies in the shade. */
  #rim(to: Sheet, i: number, line: number, dark: number, wide: number): void {
    const step = wide < 4 ? 4 : wide < 12 ? 2 : 1;
    const bent = 0.05 * partLog(wide, 3, 10);
    for (let k = 0; k < CORNERS; k += step) {
      this.#put(to, COS[k]!, SIN[k]!, 1 + bent * uneven(i, k), k === 0);
    }
    to.closePath();
    for (let k = CORNERS - step; k >= 0; k -= step) {
      const c = COS[k]!;
      const deep = line * (0.75 + 0.25 * c) + (c > 0 ? dark * c * (0.5 + 0.5 * c) : 0);
      this.#put(to, c, SIN[k]!, 1 + bent * uneven(i, k) - deep, k === CORNERS - step);
    }
    to.closePath();
  }

  /** The strokes: down the wall inside on the one side, and down the slope outside on the other. */
  #walls(to: Sheet, i: number, wide: number, deep: number, day: number): void {
    // twice as many each time it is twice as large, and the new ones grow out of the rim between the others
    const many = Math.max(3, Math.log2((wide * TAU) / APART / 1.4));
    const step = Math.floor(many);
    const n = 2 ** (step + 1);
    const young = many - step;
    const thick = 0.62 / wide;
    for (let k = 0; k < n; k++) {
      const grown = k % 2 === 0 ? 1 : young;
      if (grown < 0.08) continue;
      const way = ((k + 0.3 * uneven(i, k * 3)) / n) * TAU;
      const c = Math.cos(way);
      const s = Math.sin(way);
      const rough = 0.82 + 0.18 * uneven(i + 5, k);
      if (c > -0.15)
        this.#stroke(to, c, s, 1, 1 - deep * (0.25 + 0.75 * c) * rough * grown, thick * (0.55 + c) * day);
      else this.#stroke(to, c, s, 1, 1 + 0.42 * deep * -c * rough * grown, thick * (0.35 - 0.75 * c) * day);
    }
  }

  /** A stroke that is thick at its foot and comes to a point. */
  #stroke(to: Sheet, cos: number, sin: number, from: number, end: number, half: number): void {
    // a step to the side is a small turn about the middle
    this.#put(to, cos - sin * half, sin + cos * half, from, true);
    this.#put(to, cos, sin, end, false);
    this.#put(to, cos + sin * half, sin - cos * half, from, false);
    to.closePath();
  }
}
