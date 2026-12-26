import type { Sheet, Trace } from '../draw/pen.ts';
import { Behind } from './behind.ts';
import type { Globe } from './globe.ts';
import type { Rings } from './rings.ts';

const HALF = Math.PI / 2;
const TURN = Math.PI * 2;
/**
 * A browser takes four times as long over a path of twice as many corners, so rings are handed to the pen a few hundred
 * corners at a time.
 */
const MOST = 320;

/**
 * Rings as they are seen on the globe or the map: each is walked along, the stretches in sight are kept, the exact points
 * where it leaves and comes back are put in, and the end of one stretch is joined to the start of the next along the edge of
 * what can be seen.
 *
 * What can be seen is always a band of longitudes to both sides of the middle: half the globe while it is round, all of it
 * but a cut at the back when it is flat. So one way of doing it holds for the horizon, for the cut, and for all between.
 *
 * Everything is kept in lists that are used again, so that a picture leaves nothing behind to be cleared away.
 */
export class Cut {
  readonly globe: Globe;
  /** x and y on the page of every point that is in sight, one stretch after the other. */
  #xy = new Float32Array(4096);
  #points = 0;
  /** Where each stretch begins and ends in that list. */
  #from = new Int32Array(64);
  #to = new Int32Array(64);
  /** Where on the edge it comes in and goes out, how far it is along the edge to the next one, and which that is. */
  #in = new Float64Array(64);
  #out = new Float64Array(64);
  #gap = new Float64Array(64);
  #next = new Int32Array(64);
  /** 1 for a ring that is wholly in sight and has no ends. */
  #whole = new Uint8Array(64);
  #stretches = 0;
  /** The first stretch of every closed outline. */
  #loops = new Int32Array(64);
  #loopCount = 0;
  /** How often the whole band is inside, once for each ring that runs round everything that can be seen. */
  #all = 0;
  /** The corners of the ring in hand, as the eye has them. */
  #eye = new Float64Array(3072);
  readonly #behind = new Behind();

  constructor(globe: Globe) {
    this.globe = globe;
  }

  clear(): this {
    this.#points = 0;
    this.#stretches = 0;
    this.#loopCount = 0;
    this.#all = 0;
    return this;
  }

  get empty(): boolean {
    return this.#stretches === 0 && this.#all === 0;
  }

  /** Count everything that can be seen as inside. The rings that run round lakes then take from it. */
  fill(): this {
    this.#all++;
    return this;
  }

  /** Add rings, all of them or a few, each turned by `rows` into the directions of the eye. */
  add(rings: Rings, rows: Float64Array = this.globe.eye, first = 0, last = rings.count): this {
    for (let ring = first; ring < last; ring++) this.#ring(rings, ring, rows);
    return this;
  }

  // ------------------------------------------------------------------------------------------------- handing it to the pen

  /** All of it as one path: right for rings that have lakes in them. */
  readonly path: Trace = (to) => {
    this.#band(to);
    for (let i = 0; i < this.#loopCount; i++) this.#loop(to, this.#loops[i]!);
  };

  /** The same a part at a time, for rings that are all land or all lake. */
  each(draw: (part: Trace) => void): void {
    if (this.#all !== 0) {
      // something is taken out of the whole band, and that has to happen within one path
      draw(this.path);
      return;
    }
    this.#a = 0;
    while (this.#a < this.#loopCount) {
      let corners = 0;
      this.#b = this.#a;
      while (this.#b < this.#loopCount && corners < MOST) corners += this.#size(this.#loops[this.#b++]!);
      draw(this.#loopsPart);
      this.#a = this.#b;
    }
  }

  /** Only what is really there, as open lines, without what was put in along the edge. */
  lines(draw: (part: Trace) => void): void {
    this.#a = 0;
    while (this.#a < this.#stretches) {
      let corners = 0;
      this.#b = this.#a;
      while (this.#b < this.#stretches && corners < MOST) {
        corners += this.#to[this.#b]! - this.#from[this.#b]!;
        this.#b++;
      }
      draw(this.#linesPart);
      this.#a = this.#b;
    }
  }

  /** The part that is being handed over. The pen is done with it before the next one comes. */
  #a = 0;
  #b = 0;
  readonly #loopsPart: Trace = (to) => {
    for (let i = this.#a; i < this.#b; i++) this.#loop(to, this.#loops[i]!);
  };
  readonly #linesPart: Trace = (to) => {
    for (let i = this.#a; i < this.#b; i++) {
      this.#stretch(to, i, true);
      if (this.#whole[i]) to.closePath();
    }
  };

  #band(to: Sheet): void {
    const { globe } = this;
    for (let i = 0; i < Math.abs(this.#all); i++) {
      const down = this.#all < 0;
      const k = globe.round;
      globe.lay(Math.sin(globe.reach), 0, Math.cos(globe.reach));
      to.moveTo(k >= 1 ? globe.size : globe.x, 0);
      globe.rim(to, HALF, down ? -TURN : TURN);
      to.closePath();
    }
  }

  #size(loop: number): number {
    let size = 0;
    let i = loop;
    do {
      size += this.#to[i]! - this.#from[i]!;
      i = this.#next[i]!;
    } while (i !== loop);
    return size;
  }

  #loop(to: Sheet, first: number): void {
    let i = first;
    do {
      this.#stretch(to, i, i === first);
      if (this.#gap[i] !== 0) this.globe.rim(to, this.#out[i]!, this.#gap[i]!);
      i = this.#next[i]!;
    } while (i !== first);
    to.closePath();
  }

  #stretch(to: Sheet, i: number, lift: boolean): void {
    const xy = this.#xy;
    const end = this.#to[i]! * 2;
    let p = this.#from[i]! * 2;
    if (lift) {
      to.moveTo(xy[p]!, xy[p + 1]!);
      p += 2;
    }
    for (; p < end; p += 2) to.lineTo(xy[p]!, xy[p + 1]!);
  }

  // -------------------------------------------------------------------------------------------------------- one ring

  #ring(rings: Rings, ring: number, m: Float64Array): void {
    const { globe } = this;
    const { points, starts, caps } = rings;
    const first = starts[ring]!;
    const n = starts[ring + 1]! - first;
    if (n < 3) return;
    const side = rings.sides[ring]!;
    const cos = Math.cos(globe.reach);
    const sin = Math.sin(globe.reach);

    // the cap it lies in says of most rings that they are wholly in sight, or wholly out of it
    const c = ring * 4;
    const far = caps[c + 3]!;
    let whole = false;
    if (far < HALF) {
      const a = caps[c]!;
      const b = caps[c + 1]!;
      const d = caps[c + 2]!;
      const x = m[0]! * a + m[1]! * b + m[2]! * d;
      const z = m[6]! * a + m[7]! * b + m[8]! * d;
      const right = x * cos - z * sin;
      const left = -x * cos - z * sin;
      const margin = Math.sin(far) + 1e-6;
      if (right > margin && left > margin) return;
      whole = right < -margin || left < -margin;
    }

    if (this.#eye.length < n * 3 + 3) this.#eye = new Float64Array(n * 6);
    const eye = this.#eye;
    for (let i = 0, p = first * 3, q = 0; i < n; i++, p += 3, q += 3) {
      const a = points[p]!;
      const b = points[p + 1]!;
      const d = points[p + 2]!;
      eye[q] = m[0]! * a + m[1]! * b + m[2]! * d;
      eye[q + 1] = m[3]! * a + m[4]! * b + m[5]! * d;
      eye[q + 2] = m[6]! * a + m[7]! * b + m[8]! * d;
    }
    const start = whole ? n : this.#crossing(n, cos, sin);
    if (start === n) this.#closed(n, far, side);
    else this.#walk(n, start, cos, sin, far, side);
  }

  /** The first side of a ring that is not wholly in sight. */
  #crossing(n: number, cos: number, sin: number): number {
    const eye = this.#eye;
    for (let i = 0; i < n; i++) {
      const p = i * 3;
      const q = i + 1 < n ? p + 3 : 0;
      const xa = eye[p]! * cos;
      const za = eye[p + 2]! * sin;
      const xb = eye[q]! * cos;
      const zb = eye[q + 2]! * sin;
      if (this.#behind.hides(xa - za, -xa - za, xb - zb, -xb - zb)) return i;
    }
    return n;
  }

  #closed(n: number, far: number, side: number): void {
    const { globe } = this;
    const eye = this.#eye;
    const at = this.#open();
    this.#room(n);
    for (let i = 0; i < n; i++) this.#put(eye[i * 3]!, eye[i * 3 + 1]!, eye[i * 3 + 2]!);
    this.#shut(at);
    this.#whole[at] = 1;
    this.#next[at] = at;
    this.#gap[at] = 0;
    this.#begin(at);
    // A ring that runs all round a flat map, along its edges, has what it encloses on the outside. Only one that reaches
    // from pole to pole can do that.
    if (globe.round < 1 && far > 1.3) {
      const xy = this.#xy;
      let twice = 0;
      let p = this.#to[at]! * 2 - 2;
      for (let q = this.#from[at]! * 2; q < this.#to[at]! * 2; p = q, q += 2) {
        twice += xy[p + 1]! * xy[q]! - xy[p]! * xy[q + 1]!;
      }
      if (twice * side < 0) this.#all += side;
    }
  }

  /** Round the ring once, from a side that is partly out of sight, and past it again to finish what is still open. */
  #walk(n: number, start: number, cos: number, sin: number, far: number, side: number): void {
    const eye = this.#eye;
    const behind = this.#behind;
    this.#room(n + 8);
    const before = this.#stretches;
    let open = -1;
    for (let step = 0; step <= n; step++) {
      const i = start + step < n ? start + step : start + step - n;
      const p = i * 3;
      const q = i + 1 < n ? p + 3 : 0;
      const ax = eye[p]!;
      const ay = eye[p + 1]!;
      const az = eye[p + 2]!;
      const bx = eye[q]!;
      const by = eye[q + 1]!;
      const bz = eye[q + 2]!;
      const crosses = behind.hides(
        ax * cos - az * sin,
        -ax * cos - az * sin,
        bx * cos - bz * sin,
        -bx * cos - bz * sin,
      );
      if (crosses && open >= 0 && behind.leaves > 0) {
        const u = behind.leaves;
        this.#out[open] = this.#edge(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u);
        this.#shut(open);
        open = -1;
      }
      if (step === n) break;
      if (crosses && behind.returns < 1) {
        const u = behind.returns;
        open = this.#open();
        this.#in[open] = this.#edge(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u);
      }
      if (open >= 0) this.#put(bx, by, bz);
    }
    this.#join(before, far, side);
  }

  /**
   * Join the stretches of one ring. Land lies on its left, so where the ring goes out of sight the land goes on along the edge
   * counterclockwise, to the first place where the ring comes back. Round a lake it is the other way about.
   */
  #join(before: number, far: number, side: number): void {
    for (let i = before; i < this.#stretches; i++) {
      let best = i;
      let least = Number.POSITIVE_INFINITY;
      for (let j = before; j < this.#stretches; j++) {
        const away = (this.#in[j]! - this.#out[i]!) * side;
        const gap = away - Math.floor(away / TURN) * TURN;
        if (gap < least) {
          best = j;
          least = gap;
        }
      }
      // A ring that only touches the edge leaves and comes back at one point, and the last figure of a sum must not send the
      // join all the way round instead. The most of the edge that can lie inside a ring is from its near side over a pole and
      // back, which is twice as far as the ring is wide.
      if (least > far * 4 + 1e-3) least = 0;
      this.#gap[i] = least * side;
      this.#next[i] = best;
    }
    for (let i = before; i < this.#stretches; i++) {
      if (this.#whole[i] === 2) continue;
      this.#begin(i);
      for (let j = i; this.#whole[j] !== 2; j = this.#next[j]!) this.#whole[j] = 2;
    }
    for (let i = before; i < this.#stretches; i++) this.#whole[i] = 0;
  }

  // ------------------------------------------------------------------------------------------------------- the lists

  /** Put in the point where a ring crosses the edge, and say where on the edge that is. */
  #edge(x: number, y: number, z: number): number {
    const lat = Math.atan2(y, Math.hypot(x, z));
    const { globe } = this;
    const { round: k, size } = globe;
    const right = x > 0;
    const c = Math.cos(k >= 1 ? lat : k * lat);
    const flat = k < 1e-3;
    const wide = flat ? size * globe.reach : (size * Math.sin(k * globe.reach)) / k;
    const at = this.#points++ * 2;
    this.#xy[at] = right ? wide * c : -wide * c;
    this.#xy[at + 1] = flat ? -size * lat : (-size * Math.sin(k * lat)) / k;
    return right ? lat + HALF : 3 * HALF - lat;
  }

  #put(x: number, y: number, z: number): void {
    const { globe } = this;
    const at = this.#points++ * 2;
    if (globe.round >= 1) {
      this.#xy[at] = globe.size * x;
      this.#xy[at + 1] = -globe.size * y;
      return;
    }
    globe.lay(x, y, z);
    this.#xy[at] = globe.x;
    this.#xy[at + 1] = globe.y;
  }

  /** Room for so many more points. A stretch can add two at each crossing. */
  #room(more: number): void {
    const need = (this.#points + more * 3 + 8) * 2;
    if (need <= this.#xy.length) return;
    const larger = new Float32Array(Math.max(need, this.#xy.length * 2));
    larger.set(this.#xy);
    this.#xy = larger;
  }

  #open(): number {
    const i = this.#stretches++;
    if (i === this.#from.length) {
      const grown = <T extends Int32Array | Float64Array | Uint8Array>(list: T): T => {
        const larger = new (list.constructor as new (n: number) => T)(list.length * 2);
        larger.set(list as never);
        return larger;
      };
      this.#from = grown(this.#from);
      this.#to = grown(this.#to);
      this.#in = grown(this.#in);
      this.#out = grown(this.#out);
      this.#gap = grown(this.#gap);
      this.#next = grown(this.#next);
      this.#whole = grown(this.#whole);
    }
    this.#from[i] = this.#points;
    this.#whole[i] = 0;
    return i;
  }

  #shut(i: number): void {
    this.#to[i] = this.#points;
  }

  #begin(i: number): void {
    if (this.#loopCount === this.#loops.length) {
      const larger = new Int32Array(this.#loops.length * 2);
      larger.set(this.#loops);
      this.#loops = larger;
    }
    this.#loops[this.#loopCount++] = i;
  }
}
