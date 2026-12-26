import type { Sheet, Trace } from '../draw/pen.ts';
import { clamp } from '../math/scalar.ts';
import { Behind } from './behind.ts';
import type { Globe } from './globe.ts';

const HALF = Math.PI / 2;
/** So many lines are handed to the pen as one path. A browser is slow with a path of thousands of corners. */
const TOGETHER = 10;
/** The fewest lines from pole to pole. As the globe comes nearer this is doubled, and doubled again. */
const FEWEST = 6;
/** From one point of a line to the next, in pixels, and never further than this as an angle. */
const STRIDE = 8;
const WIDEST = 0.26;

export interface Rules {
  /** How far apart the lines should be in the middle of the globe, in the units of the drawing. */
  readonly gap: number;
  /** How many pixels there are to a unit. */
  readonly px: number;
  /**
   * How much of the gap is ink where a line has got to, from 0 to 1. It is told where that is as the eye has it (z is 1 in the
   * middle of the globe and 0 at its edge), and then the latitude and the longitude.
   */
  tone(x: number, y: number, z: number, lat: number, lon: number): number;
  /** How far a line is pushed off its parallel, as an angle. For a globe that has not set. */
  readonly push?: ((lat: number, lon: number) => number) | undefined;
  /** Only the lines between these two latitudes. */
  readonly between?: readonly [south: number, north: number] | undefined;
}

/**
 * Tone made of the globe's own parallels, as on an engraved plate. A line swells where it is dark and thins to nothing where it
 * is light, so each is a strip with two edges. The parallels lie still while the globe turns, bow as its axis leans, and run
 * straight on the flat map.
 *
 * As the globe comes nearer new lines come in between the old ones, thin at first, while the old ones give way, so that the
 * tone stays as it was.
 */
export class Ruling {
  /** The strips that wait to be handed over: their corners, and where each one begins. */
  #xy = new Float32Array(8192);
  #end = 0;
  readonly #begins = new Int32Array(TOGETHER * 8);
  #strips = 0;
  /** The far edge of the strip in hand. It is added backwards once the strip has come to its end. */
  #back = new Float32Array(1024);
  #length = 0;

  // the line in hand: north as the eye has it, and the two directions across from it, of which the first faces the eye
  #nx = 0;
  #ny = 0;
  #nz = 1;
  #fx = 0;
  #fy = 0;
  #fz = 0;
  #ex = 0;
  #ey = 0;
  /** The longitude that faces the eye, for what is tied to the ground. */
  #facing = 0;
  #lat = 0;
  /** Half the width of a line that would fill its gap. */
  #half = 0;

  // The point in hand, the one before it, and one between the two where the line goes out of sight. For each, where it is as
  // the eye has it, which way north goes from there, and half the width of the line.
  #here = new Float64Array(7);
  #last = new Float64Array(7);
  readonly #edge = new Float64Array(7);
  // where the point in hand is on the page, and which way north goes there
  #x = 0;
  #y = 0;
  #dx = 0;
  #dy = 0;

  readonly #behind = new Behind();
  readonly #part: Trace = (to) => this.#trace(to);

  draw(globe: Globe, rules: Rules, fill: (part: Trace) => void): void {
    const wanted = Math.log2((Math.PI * globe.size) / (rules.gap * FEWEST));
    const rounds = Math.max(0, Math.floor(wanted));
    const more = clamp(wanted - rounds);
    const lines = FEWEST * 2 ** (rounds + 1);
    const step = Math.PI / lines;
    this.#face(globe);
    const south = rules.between ? rules.between[0] : -HALF;
    const north = rules.between ? rules.between[1] : HALF;
    const last = Math.min(lines - 1, Math.floor((north + HALF) / step));
    let together = 0;
    for (let i = Math.max(1, Math.ceil((south + HALF) / step)); i <= last; i++) {
      // every other one has only just come in
      const share = i % 2 ? more / 2 : 1 - more / 2;
      if (share < 0.02) continue;
      this.#lat = i * step - HALF;
      this.#half = step * share;
      this.#line(globe, rules);
      if (++together === TOGETHER || this.#strips > this.#begins.length - 8) {
        this.#hand(fill);
        together = 0;
      }
    }
    this.#hand(fill);
  }

  #hand(fill: (part: Trace) => void): void {
    if (this.#strips > 0) fill(this.#part);
    this.#end = 0;
    this.#strips = 0;
  }

  #face(globe: Globe): void {
    const m = globe.eye;
    const nx = m[2]!;
    const ny = m[5]!;
    const nz = m[8]!;
    // looked at from straight above a pole every direction faces the eye, and down the page will do
    const length = Math.sqrt(Math.max(0, 1 - nz * nz));
    const above = length < 1e-6;
    const fx = above ? 0 : (-nz * nx) / length;
    const fy = above ? (nz > 0 ? -1 : 1) : (-nz * ny) / length;
    const fz = above ? 0 : length;
    this.#nx = nx;
    this.#ny = ny;
    this.#nz = nz;
    this.#fx = fx;
    this.#fy = fy;
    this.#fz = fz;
    this.#ex = ny * fz - nz * fy;
    this.#ey = nz * fx - nx * fz;
    this.#facing = Math.atan2(m[1]! * fx + m[4]! * fy + m[7]! * fz, m[0]! * fx + m[3]! * fy + m[6]! * fz);
  }

  /** One parallel, from the far left to the far right. */
  #line(globe: Globe, rules: Rules): void {
    let far = Math.PI;
    if (globe.round >= 1) {
      const edge = -(Math.sin(this.#lat) * this.#nz) / (Math.cos(this.#lat) * this.#fz || 1e-9);
      if (edge >= 1) return;
      if (edge > -1) far = Math.acos(edge);
    }
    const around = far * Math.cos(this.#lat) * globe.size * rules.px;
    if (around < 0.6) return;
    const n = Math.min(500, Math.ceil(Math.max((2 * far) / WIDEST, (2 * around) / STRIDE)));
    const turn = (2 * far) / n;
    // the sine and the cosine are carried from point to point, which is quicker than asking for them
    const ct = Math.cos(turn);
    const st = Math.sin(turn);
    let cos = Math.cos(far);
    let sin = -Math.sin(far);
    this.#length = 0;
    const behind = this.#behind;
    const c = Math.cos(globe.reach);
    const s = Math.sin(globe.reach);
    for (let i = 0; i <= n; i++) {
      const a = this.#here;
      const b = this.#last;
      this.#last = a;
      this.#here = b;
      this.#point(rules, cos, sin, i * turn - far);
      let hidden = false;
      // on a round globe the line was made just as long as it can be seen
      if (globe.round < 1) {
        const right = b[0]! * c - b[2]! * s;
        const left = -b[0]! * c - b[2]! * s;
        hidden = right > 0 && left > 0;
        if (i > 0 && behind.hides(a[0]! * c - a[2]! * s, -a[0]! * c - a[2]! * s, right, left)) {
          // it goes behind, or comes back, or both: put in the exact points where it does
          if (behind.leaves > 0) {
            this.#add(globe, this.#between(behind.leaves));
            this.#finish();
          }
          if (behind.returns < 1) this.#add(globe, this.#between(behind.returns));
        }
      }
      if (!hidden) {
        // a line begins and ends in a point, where its tone comes to nothing
        const none = b[6] === 0;
        if (none && this.#length > 1) {
          this.#add(globe, b);
          this.#finish();
        }
        if (none) this.#length = 0;
        this.#add(globe, b);
      }
      const next = cos * ct - sin * st;
      sin = sin * ct + cos * st;
      cos = next;
    }
    this.#finish();
  }

  /**
   * A point part of the way from the last one to this one, straight across. The back of a flat map is cut along a line so thin
   * that a point which went the long way round by the parallel could land on the wrong side of it.
   */
  #between(u: number): Float64Array {
    for (let i = 0; i < 7; i++) this.#edge[i] = this.#last[i]! + (this.#here[i]! - this.#last[i]!) * u;
    return this.#edge;
  }

  /** Work out the point of the line that is at an angle from the middle. */
  #point(rules: Rules, cos: number, sin: number, angle: number): void {
    const to = this.#here;
    const lat = rules.push ? this.#lat + rules.push(this.#lat, this.#facing + angle) : this.#lat;
    const a = Math.sin(lat);
    const b = Math.cos(lat);
    const gx = cos * this.#fx + sin * this.#ex;
    const gy = cos * this.#fy + sin * this.#ey;
    const gz = cos * this.#fz;
    const x = a * this.#nx + b * gx;
    const y = a * this.#ny + b * gy;
    const z = a * this.#nz + b * gz;
    to[0] = x;
    to[1] = y;
    to[2] = z;
    to[3] = b * this.#nx - a * gx;
    to[4] = b * this.#ny - a * gy;
    to[5] = b * this.#nz - a * gz;
    const tone = rules.tone(x, y, z, this.#lat, this.#facing + angle);
    to[6] = tone > 0 ? this.#half * Math.min(1, tone) : 0;
  }

  /** Lay a point on the page, and the way north from it. */
  #lay(globe: Globe, p: Float64Array): void {
    const { round: k, size } = globe;
    const x = p[0]!;
    const y = p[1]!;
    const z = p[2]!;
    if (k >= 1) {
      this.#x = size * x;
      this.#y = -size * y;
      this.#dx = size * p[3]!;
      this.#dy = -size * p[4]!;
      return;
    }
    globe.lay(x, y, z);
    this.#x = globe.x;
    this.#y = globe.y;
    if (p[6] === 0) return;
    const up = p[4]! / Math.sqrt(Math.max(1e-6, 1 - y * y));
    const across = (z * p[3]! - x * p[5]!) / Math.max(1e-6, x * x + z * z);
    const lon = k * Math.atan2(x, z);
    const high = k * Math.asin(clamp(y, -1, 1));
    const dx = size * (Math.cos(high) * Math.cos(lon) * across - Math.sin(high) * Math.sin(lon) * up);
    const dy = -size * Math.cos(high) * up;
    // beside a pole the map is stretched without end, and a line is not
    const less = Math.min(1, (size * 1.6) / Math.max(1e-9, Math.sqrt(dx * dx + dy * dy)));
    this.#dx = dx * less;
    this.#dy = dy * less;
  }

  /** Add a point to both edges of the strip. */
  #add(globe: Globe, p: Float64Array): void {
    this.#lay(globe, p);
    const wide = p[6]!;
    const i = this.#length++ * 2;
    if (i + 2 > this.#back.length) this.#back = longer(this.#back);
    if (this.#end + i + 2 > this.#xy.length) this.#xy = longer(this.#xy);
    this.#xy[this.#end + i] = this.#x + this.#dx * wide;
    this.#xy[this.#end + i + 1] = this.#y + this.#dy * wide;
    this.#back[i] = this.#x - this.#dx * wide;
    this.#back[i + 1] = this.#y - this.#dy * wide;
  }

  /** The strip has come to its end. Go back along the other edge. */
  #finish(): void {
    const n = this.#length;
    this.#length = 0;
    if (n < 2) return;
    this.#begins[this.#strips++] = this.#end;
    let at = this.#end + n * 2;
    while (at + n * 2 > this.#xy.length) this.#xy = longer(this.#xy);
    for (let i = n * 2 - 2; i >= 0; i -= 2) {
      this.#xy[at++] = this.#back[i]!;
      this.#xy[at++] = this.#back[i + 1]!;
    }
    this.#end = at;
  }

  #trace(to: Sheet): void {
    const xy = this.#xy;
    for (let i = 0; i < this.#strips; i++) {
      const end = i + 1 < this.#strips ? this.#begins[i + 1]! : this.#end;
      let p = this.#begins[i]!;
      to.moveTo(xy[p]!, xy[p + 1]!);
      for (p += 2; p < end; p += 2) to.lineTo(xy[p]!, xy[p + 1]!);
      to.closePath();
    }
  }
}

function longer(list: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  const made = new Float32Array(list.length * 2);
  made.set(list);
  return made;
}
