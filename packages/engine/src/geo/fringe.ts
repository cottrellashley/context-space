import type { Sheet, Trace } from '../draw/pen.ts';
import type { Globe } from './globe.ts';
import type { Rings } from './rings.ts';

/**
 * Short strokes that stand on an outline and point away from what it goes round, thick at the foot and running out to a point. It is
 * how a map engraver draws the broken edge of ice.
 *
 * There is one stroke to a corner, so the outline should have its corners at even distances. The strokes are worked out on the
 * globe and laid on the page like everything else, so they lean and shorten with the ground they stand on.
 */
export class Fringe {
  #globe: Globe | undefined;
  #rings: Rings | undefined;
  #rows: Float64Array = new Float64Array(9);
  #long: (corner: number) => number = () => 0;
  #wide = 0;

  /**
   * `long` says how long the stroke at a corner is, as an angle on the globe, and gives nothing where there is none. `wide` is
   * how thick a stroke is at its foot, as an angle too.
   */
  trace(
    globe: Globe,
    rings: Rings,
    rows: Float64Array,
    long: (corner: number) => number,
    wide: number,
  ): Trace {
    this.#globe = globe;
    this.#rings = rings;
    this.#rows = rows;
    this.#long = long;
    this.#wide = wide / 2;
    return this.#trace;
  }

  readonly #trace: Trace = (to) => {
    const { count, starts } = this.#rings!;
    for (let ring = 0; ring < count; ring++) {
      const first = starts[ring]!;
      const end = starts[ring + 1]!;
      for (let i = first; i < end; i++) {
        const long = this.#long(i);
        if (long > 0) this.#stroke(to, i, i > first ? i - 1 : end - 1, i + 1 < end ? i + 1 : first, long);
      }
    }
  };

  #stroke(to: Sheet, i: number, before: number, after: number, long: number): void {
    const m = this.#rows;
    const globe = this.#globe!;
    const { points } = this.#rings!;
    const a = points[i * 3]!;
    const b = points[i * 3 + 1]!;
    const c = points[i * 3 + 2]!;
    const x = m[0]! * a + m[1]! * b + m[2]! * c;
    const y = m[3]! * a + m[4]! * b + m[5]! * c;
    const z = m[6]! * a + m[7]! * b + m[8]! * c;
    const hidden = globe.round >= 1 ? z < 0.02 : Math.abs(Math.atan2(x, z)) > globe.reach - 0.03;
    if (hidden) return;
    // along the outline, and from that and the way up, which way is out
    const da = points[after * 3]! - points[before * 3]!;
    const db = points[after * 3 + 1]! - points[before * 3 + 1]!;
    const dc = points[after * 3 + 2]! - points[before * 3 + 2]!;
    let u = m[0]! * da + m[1]! * db + m[2]! * dc;
    let v = m[3]! * da + m[4]! * db + m[5]! * dc;
    let w = m[6]! * da + m[7]! * db + m[8]! * dc;
    const length = Math.sqrt(u * u + v * v + w * w) || 1;
    u /= length;
    v /= length;
    w /= length;
    const p = v * z - w * y;
    const q = w * x - u * z;
    const r = u * y - v * x;
    const wide = this.#wide;
    globe.lay(x - u * wide, y - v * wide, z - w * wide);
    to.moveTo(globe.x, globe.y);
    globe.lay(x + p * long, y + q * long, z + r * long);
    to.lineTo(globe.x, globe.y);
    // it is filled, and what is filled is closed by itself
    globe.lay(x + u * wide, y + v * wide, z + w * wide);
    to.lineTo(globe.x, globe.y);
  }
}
