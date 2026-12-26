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
/** A whole ring with no more corners than this is drawn round. */
const PEBBLE = 7;
/** How far from a corner it begins to be rounded, as a share of the side that leads to it. */
const ROUNDED = Number((globalThis as any).ROUNDED ?? 0.36);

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
  /** For each of them, which way is out, away from what the ring goes round. Worked out when it is first asked for. */
  #ways = new Float32Array(4096);
  #pointed = 0;
  /** How far along its ring each of them is, for lines that are broken. */
  #along = new Float32Array(2048);
  /** How far out the outlines are drawn, and how much further on the side that is turned from the light. */
  #out = 0;
  #swell = 0;
  /**
   * How long the sides of an outline have to be before its corners are drawn round, in the units of the page. A coast is known only
   * so far, and seen from very close the straight lines between its corners would look like a plan of a building. 0 leaves every
   * corner as it is, and a drawing asks for a few pixels, because what is shorter than that cannot be seen.
   */
  soft = 0;
  /** Where each stretch begins and ends in that list. */
  #from = new Int32Array(64);
  #to = new Int32Array(64);
  /** Where on the edge it comes in and goes out, how far it is along the edge to the next one, and which that is. */
  #comes = new Float64Array(64);
  #goes = new Float64Array(64);
  #gap = new Float64Array(64);
  #next = new Int32Array(64);
  /** 1 for a stretch that another one goes on to already. */
  #taken = new Uint8Array(64);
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
    this.#pointed = 0;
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

  /**
   * Add rings, all of them or a few, each turned by `rows` into the directions of the eye. `much` is how far each has grown out
   * of its own middle, from 0 to 1, and for a line with two ends how much of it has been drawn, from the first of them on.
   */
  add(rings: Rings, rows: Float64Array = this.globe.eye, first = 0, last = rings.count, much = 1): this {
    if (much > 0) for (let ring = first; ring < last; ring++) this.#ring(rings, ring, rows, much);
    return this;
  }

  // ------------------------------------------------------------------------------------------------- handing it to the pen

  /** All of it as one path: right for rings that have lakes in them. */
  readonly path: Trace = (to) => {
    this.#band(to);
    for (let i = 0; i < this.#loopCount; i++) this.#loop(to, this.#loops[i]!);
  };

  /**
   * The same a part at a time, for rings that are all land or all lake. With `out` every outline is drawn that much further
   * out, in the units of the page, which closes the cracks between pieces that lie side by side. Drawn in ink under the land it
   * leaves a line along the coast, and is much quicker than a stroke. `swell` makes that line heavier to the lower right, as an
   * engraver does on the side that is turned from the light. Nothing is pushed over the edge of the globe, so while it is round
   * there is no need to draw within its outline, which would be slow.
   */
  each(draw: (part: Trace) => void, out = 0, swell = 0): void {
    this.#out = out;
    this.#swell = swell;
    if (out !== 0 || swell !== 0) this.#point();
    // where something is taken out of the whole band, that has to happen within one path
    if (this.#all !== 0) draw(this.path);
    this.#a = this.#all !== 0 ? this.#loopCount : 0;
    while (this.#a < this.#loopCount) {
      let corners = 0;
      this.#b = this.#a;
      while (this.#b < this.#loopCount && corners < MOST) corners += this.#size(this.#loops[this.#b++]!);
      draw(this.#loopsPart);
      this.#a = this.#b;
    }
    this.#out = 0;
    this.#swell = 0;
  }

  /** The same in one path, for rings that lie in one another. */
  whole(draw: (part: Trace) => void, out = 0, swell = 0): void {
    this.#out = out;
    this.#swell = swell;
    if (out !== 0 || swell !== 0) this.#point();
    draw(this.path);
    this.#out = 0;
    this.#swell = 0;
  }

  /**
   * Broken lines along what is really there, for a coast that nobody is sure of. `period` is from one line to the next as an
   * angle on the globe, and `gap` the share of it that is left open. `from` moves all of them along by an angle. The rings need
   * to have been measured along.
   */
  dashes(period: number, gap: number, from = 0): Trace {
    this.#period = period;
    this.#gapShare = gap;
    this.#moved = from;
    return this.#dashes;
  }
  #period = 1;
  #gapShare = 0;
  #moved = 0;
  readonly #dashes: Trace = (to) => {
    const period = this.#period;
    const open = (this.#gapShare / 2) * period;
    const xy = this.#xy;
    for (let i = 0; i < this.#stretches; i++) {
      const first = this.#from[i]!;
      const last = this.#to[i]! - (this.#whole[i] === 1 ? 0 : 1);
      let down = false;
      for (let p = first; p < last; p++) {
        const q = p + 1 < this.#to[i]! ? p + 1 : first;
        const end = this.#along[q]! - this.#moved;
        // the first corner of a ring is also the last, and is written down as the last
        const before = this.#along[p]! - this.#moved;
        const start = before > end ? -this.#moved : before;
        const long = end - start || 1;
        const x = xy[p * 2]!;
        const y = xy[p * 2 + 1]!;
        const dx = xy[q * 2]! - x;
        const dy = xy[q * 2 + 1]! - y;
        for (let n = Math.floor(start / period); n * period < end; n++) {
          const a = Math.max(start, n * period + open);
          const b = Math.min(end, (n + 1) * period - open);
          if (b <= a) continue;
          if (!down || a > start) to.moveTo(x + (dx * (a - start)) / long, y + (dy * (a - start)) / long);
          to.lineTo(x + (dx * (b - start)) / long, y + (dy * (b - start)) / long);
          down = b === end;
        }
      }
    }
  };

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
      if (this.#whole[i]) to.lineTo(this.#startX, this.#startY);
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
    if (this.#whole[first] === 1 && this.#to[first]! - this.#from[first]! <= PEBBLE) {
      this.#pebble(to, first);
      return;
    }
    let i = first;
    do {
      this.#stretch(to, i, i === first);
      if (this.#gap[i] !== 0) this.globe.rim(to, this.#goes[i]!, this.#gap[i]!);
      i = this.#next[i]!;
    } while (i !== first);
    to.lineTo(this.#startX, this.#startY);
  }

  /** A ring of a few corners, drawn round. It is an island so small that its corners are not its own but ours. */
  #pebble(to: Sheet, i: number): void {
    const first = this.#from[i]!;
    const n = this.#to[i]! - first;
    this.#place(first + n - 1);
    let x = this.#x;
    let y = this.#y;
    for (let k = 0; k <= n; k++) {
      this.#place(first + (k % n));
      const mx = (x + this.#x) / 2;
      const my = (y + this.#y) / 2;
      if (k === 0) to.moveTo(mx, my);
      else to.quadraticCurveTo(x, y, mx, my);
      x = this.#x;
      y = this.#y;
    }
  }

  /** Where a point of an outline is drawn: as far out as was asked for, but never over the edge of the globe. */
  #x = 0;
  #y = 0;
  #place(point: number): void {
    const p = point * 2;
    let x = this.#xy[p]!;
    let y = this.#xy[p + 1]!;
    if (this.#out !== 0 || this.#swell !== 0) {
      const wx = this.#ways[p]!;
      const wy = this.#ways[p + 1]!;
      const far = this.#out + this.#swell * Math.max(0, wx * 0.72 + wy * 0.69);
      x += wx * far;
      y += wy * far;
      const { round, size } = this.globe;
      const from = x * x + y * y;
      if (round >= 1 && from > size * size) {
        const back = size / Math.sqrt(from);
        x *= back;
        y *= back;
      }
    }
    this.#x = x;
    this.#y = y;
  }

  /**
   * Where the outline in hand began. It is closed with a line to there. `closePath` would do the same, but each time a browser is
   * asked for that it measures the whole path again, and with hundreds of rings in one path that took longer than all the rest.
   */
  #startX = 0;
  #startY = 0;
  #start(to: Sheet, x: number, y: number): void {
    this.#startX = x;
    this.#startY = y;
    to.moveTo(x, y);
  }

  #stretch(to: Sheet, i: number, lift: boolean): void {
    const first = this.#from[i]!;
    const end = this.#to[i]!;
    if (this.soft > 0) {
      this.#rounded(to, first, end, this.#whole[i] === 1, lift);
      return;
    }
    const plain = this.#out === 0 && this.#swell === 0;
    const xy = this.#xy;
    for (let p = first; p < end; p++) {
      if (plain) {
        this.#x = xy[p * 2]!;
        this.#y = xy[p * 2 + 1]!;
      } else this.#place(p);
      if (lift && p === first) this.#start(to, this.#x, this.#y);
      else to.lineTo(this.#x, this.#y);
    }
  }

  /** The same with its corners rounded off, where the sides are long enough for that to be seen. */
  #rounded(to: Sheet, first: number, end: number, whole: boolean, lift: boolean): void {
    const far = this.soft * this.soft;
    this.#place(whole ? end - 1 : first);
    let ax = this.#x;
    let ay = this.#y;
    this.#place(first);
    let x = this.#x;
    let y = this.#y;
    if (lift) {
      if (whole) this.#start(to, x + (ax - x) * ROUNDED, y + (ay - y) * ROUNDED);
      else this.#start(to, x, y);
    } else to.lineTo(x, y);
    for (let p = first; p < end; p++) {
      const next = p + 1 < end ? p + 1 : whole ? first : p;
      this.#place(next);
      const bx = this.#x;
      const by = this.#y;
      const before = (x - ax) ** 2 + (y - ay) ** 2;
      const after = (bx - x) ** 2 + (by - y) ** 2;
      if ((!whole && (p === first || p === end - 1)) || (before < far && after < far)) to.lineTo(x, y);
      else {
        to.lineTo(x + (ax - x) * ROUNDED, y + (ay - y) * ROUNDED);
        to.quadraticCurveTo(x, y, x + (bx - x) * ROUNDED, y + (by - y) * ROUNDED);
      }
      ax = x;
      ay = y;
      x = bx;
      y = by;
    }
  }

  /** Work out for every point which way is out. Everything a ring goes round is on its left, so it is to the right. */
  #point(): void {
    if (this.#pointed === this.#stretches) return;
    const xy = this.#xy;
    if (this.#ways.length < xy.length) this.#ways = new Float32Array(xy.length);
    const ways = this.#ways;
    for (let i = 0; i < this.#stretches; i++) {
      const first = this.#from[i]! * 2;
      const last = this.#to[i]! * 2 - 2;
      const whole = this.#whole[i] === 1;
      for (let p = first; p <= last; p += 2) {
        const a = p > first ? p - 2 : whole ? last : p;
        const b = p < last ? p + 2 : whole ? first : p;
        const dx = xy[b]! - xy[a]!;
        const dy = xy[b + 1]! - xy[a + 1]!;
        const length = Math.sqrt(dx * dx + dy * dy) || 1;
        ways[p] = -dy / length;
        ways[p + 1] = dx / length;
      }
    }
    this.#pointed = this.#stretches;
  }

  // -------------------------------------------------------------------------------------------------------- one ring

  #ring(rings: Rings, ring: number, m: Float64Array, much: number): void {
    const { globe } = this;
    const { points, starts, caps } = rings;
    const first = starts[ring]!;
    const n = starts[ring + 1]! - first;
    if (n < (rings.open ? 2 : 3)) return;
    const side = rings.sides[ring]!;
    const cos = Math.cos(globe.reach);
    const sin = Math.sin(globe.reach);

    // the cap it lies in says of most rings that they are wholly in sight, or wholly out of it
    const c = ring * 4;
    const far = caps[c + 3]!;
    const a = caps[c]!;
    const b = caps[c + 1]!;
    const d = caps[c + 2]!;
    const x = m[0]! * a + m[1]! * b + m[2]! * d;
    const y = m[3]! * a + m[4]! * b + m[5]! * d;
    const z = m[6]! * a + m[7]! * b + m[8]! * d;
    let whole = false;
    if (far < HALF) {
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
    this.#measured = rings.along;
    this.#first = first;
    if (rings.open) {
      this.#trail(n, much, cos, sin);
      return;
    }
    if (much < 1) this.#shrink(n, x, y, z, much);
    const start = whole ? n : this.#crossing(n, cos, sin);
    if (start === n) this.#closed(n, far, side);
    else this.#walk(n, start, cos, sin, far, side);
  }

  /** How far along the ring in hand its corners are, if that is known, and which corner of all it starts at. */
  #measured: Float32Array | undefined;
  #first = 0;

  /** Bring every corner of the ring in hand closer to its middle. */
  #shrink(n: number, x: number, y: number, z: number, much: number): void {
    const eye = this.#eye;
    for (let q = 0; q < n * 3; q += 3) {
      const near = eye[q]! * x + eye[q + 1]! * y + eye[q + 2]! * z;
      const up = near * (1 - much);
      const length = Math.sqrt(near * near + much * much * Math.max(0, 1 - near * near)) || 1;
      eye[q] = (eye[q]! * much + x * up) / length;
      eye[q + 1] = (eye[q + 1]! * much + y * up) / length;
      eye[q + 2] = (eye[q + 2]! * much + z * up) / length;
    }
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
    for (let i = 0; i < n; i++) this.#put(eye[i * 3]!, eye[i * 3 + 1]!, eye[i * 3 + 2]!, this.#far(i));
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

  /** Along a line with two ends, for as much of its length as has been drawn. */
  #trail(n: number, much: number, cos: number, sin: number): void {
    const eye = this.#eye;
    const behind = this.#behind;
    this.#room(n + 8);
    const stop = (this.#measured ? this.#far(n - 1) : n - 1) * much;
    let open = -1;
    if (eye[0]! * cos <= eye[2]! * sin || -eye[0]! * cos <= eye[2]! * sin) {
      open = this.#open();
      this.#put(eye[0]!, eye[1]!, eye[2]!, 0);
    }
    for (let i = 1; i < n; i++) {
      const p = i * 3;
      const ax = eye[p - 3]!;
      const ay = eye[p - 2]!;
      const az = eye[p - 1]!;
      let bx = eye[p]!;
      let by = eye[p + 1]!;
      let bz = eye[p + 2]!;
      const from = this.#measured ? this.#far(i - 1) : i - 1;
      const to = this.#measured ? this.#far(i) : i;
      if (from >= stop) break;
      if (to > stop) {
        const u = (stop - from) / (to - from);
        bx = ax + (bx - ax) * u;
        by = ay + (by - ay) * u;
        bz = az + (bz - az) * u;
      }
      if (
        behind.hides(ax * cos - az * sin, -ax * cos - az * sin, bx * cos - bz * sin, -bx * cos - bz * sin)
      ) {
        if (open >= 0 && behind.leaves > 0) {
          const u = behind.leaves;
          this.#edge(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u);
          this.#shut(open);
          open = -1;
        }
        if (behind.returns < 1) {
          const u = behind.returns;
          open = this.#open();
          this.#edge(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u);
        }
      }
      if (open >= 0) this.#put(bx, by, bz, Math.min(to, stop));
    }
    if (open >= 0) this.#shut(open);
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
        this.#along[this.#points] = this.#between(i, n, u);
        this.#goes[open] = this.#edge(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u);
        this.#shut(open);
        open = -1;
      }
      if (step === n) break;
      if (crosses && behind.returns < 1) {
        const u = behind.returns;
        open = this.#open();
        this.#along[this.#points] = this.#between(i, n, u);
        this.#comes[open] = this.#edge(ax + (bx - ax) * u, ay + (by - ay) * u, az + (bz - az) * u);
      }
      if (open >= 0) this.#put(bx, by, bz, this.#far(i + 1 < n ? i + 1 : 0));
    }
    this.#join(before, far, side);
  }

  /**
   * Join the stretches of one ring. Land lies on its left, so where the ring goes out of sight the land goes on along the edge
   * counterclockwise, to the first place where the ring comes back. Round a lake it is the other way about.
   *
   * A coast with fewer corners than it should have can cross itself, and then two ends may want to go on to the same place. Every
   * place is given away only once, so that each outline closes, and the end that comes too late goes back along the edge to one
   * that is still free if that is nearer.
   */
  #join(before: number, far: number, side: number): void {
    const taken = this.#taken;
    for (let i = before; i < this.#stretches; i++) taken[i] = 0;
    for (let i = before; i < this.#stretches; i++) {
      let best = i;
      let least = Number.POSITIVE_INFINITY;
      let nearest = Number.POSITIVE_INFINITY;
      for (let j = before; j < this.#stretches; j++) {
        const away = (this.#comes[j]! - this.#goes[i]!) * side;
        const gap = away - Math.floor(away / TURN) * TURN;
        if (gap < nearest) nearest = gap;
        if (gap < least && taken[j] === 0) {
          best = j;
          least = gap;
        }
      }
      if (least > nearest && least > Math.PI) least -= TURN;
      // A ring that only touches the edge leaves and comes back at one point, and the last figure of a sum must not send the
      // join all the way round instead. The most of the edge that can lie inside a ring is from its near side over a pole and
      // back, which is twice as far as the ring is wide.
      if (least > far * 4 + 1e-3) least = 0;
      taken[best] = 1;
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

  /** How far along the ring in hand a corner is. */
  #far(i: number): number {
    return this.#measured ? this.#measured[this.#first + i]! : 0;
  }

  /** The same for a point on the way from one corner to the next. */
  #between(i: number, n: number, u: number): number {
    const from = i === 0 ? 0 : this.#far(i);
    return from + (this.#far(i + 1 < n ? i + 1 : 0) - from) * u;
  }

  #put(x: number, y: number, z: number, along: number): void {
    const { globe } = this;
    this.#along[this.#points] = along;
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
    const along = new Float32Array(larger.length / 2);
    along.set(this.#along);
    this.#along = along;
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
      this.#comes = grown(this.#comes);
      this.#goes = grown(this.#goes);
      this.#gap = grown(this.#gap);
      this.#next = grown(this.#next);
      this.#taken = grown(this.#taken);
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
