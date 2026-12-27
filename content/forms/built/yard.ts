/**
 * Tools for making a thing out of its own parts, such as a building out of its stones. A part is a piece of geometry with
 * a life: when it was set, when it came down, and where it lay afterwards. Metres; x and y are level and z is up.
 */

export type P3 = readonly [number, number, number];

/** What a part can be made of. The place in this list is the number that the shader reads. */
export const OF = ['stone', 'mudbrick', 'wood', 'plaster', 'tile', 'metal', 'earth', 'cloth'] as const;
export type Of = (typeof OF)[number];

/** What a part looks like when its asset has no surface of its own. */
export interface Plain {
  /** Red, green and blue from 0 to 255, as on a screen. */
  colour: readonly [number, number, number];
  of: Of;
}

export interface Life {
  /** The year in which it was set. Years before our era are counted down through 0, so 444 BC is -443. */
  set: number;
  /** The year in which it came down, or was taken. */
  gone?: number;
  /** The year in which it was put back. */
  back?: number;
  /** Where it lay after it came down, the way it was turned, and until when. */
  lay?: { at: P3; roll: P3; until: number };
}

/** How many numbers the shader reads for each stone. */
export const ROW = 16;
const NEVER = 1e9;

export class Yard {
  /** Place, normal, kind and the number of the stone: 8 numbers for each corner. */
  readonly corners: number[] = [];
  readonly threes: number[] = [];
  readonly rows: number[] = [];
  private stone = -1;
  private middle: P3 = [0, 0, 0];
  readonly grade: Grade;

  /**
   * How finely the stones are cut. The same building is made more than once, so that far away it takes less work: 0 has
   * every edge, 1 leaves out the taken-off edges, and 2 is only the bare shape, for shadows and for far away.
   */
  constructor(grade: Grade = 0) {
    this.grade = grade;
  }

  get stones(): number {
    return this.stone + 1;
  }

  /** Begin a stone. What is drawn after this belongs to it. `middle` is what it turns about when it falls. */
  begin(middle: P3, life: Life, plain?: Plain): void {
    this.stone++;
    this.middle = middle;
    const seed = Math.abs(Math.sin(this.stone * 91.345 + 47.853) * 43758.5453) % 1;
    const l = life.lay;
    this.rows.push(...middle, seed);
    this.rows.push(life.set, life.gone ?? NEVER, life.back ?? NEVER, l ? l.until : -NEVER);
    const c = plain?.colour.map((v) => Math.max(0, Math.min(255, Math.round(v))));
    this.rows.push(...(l ? l.at : [0, 0, 0]), c ? c[0]! * 65536 + c[1]! * 256 + c[2]! : -1);
    this.rows.push(...(l ? l.roll : [0, 0, 0]), plain ? OF.indexOf(plain.of) : 0);
  }

  corner(at: P3, normal: P3, kind = 0): number {
    const n = Math.hypot(...normal) || 1;
    const m = this.middle;
    this.corners.push(
      at[0] - m[0],
      at[1] - m[1],
      at[2] - m[2],
      normal[0] / n,
      normal[1] / n,
      normal[2] / n,
      kind,
      this.stone,
    );
    return this.corners.length / 8 - 1;
  }

  face(a: number, b: number, c: number, d?: number): void {
    this.threes.push(a, b, c);
    if (d !== undefined) this.threes.push(a, c, d);
  }

  /** A flat sheet with four corners, turning left as seen from outside, cut into `u` by `v`. */
  sheet(a: P3, b: P3, c: P3, d: P3, kind = 0, u = 1, v = 1): void {
    const n = cross(sub(b, a), sub(d, a));
    if (Math.hypot(...n) < 1e-9) return;
    const first = this.corners.length / 8;
    for (let j = 0; j <= v; j++)
      for (let i = 0; i <= u; i++) {
        const low = mix(a, b, i / u);
        const high = mix(d, c, i / u);
        this.corner(mix(low, high, j / v), n, kind);
      }
    for (let j = 0; j < v; j++)
      for (let i = 0; i < u; i++) {
        const k = first + j * (u + 1) + i;
        this.face(k, k + 1, k + u + 2, k + u + 1);
      }
  }

  /**
   * A block with its edges taken off a little, as a chisel leaves them. Long blocks get more corners, so that the shader
   * can wear them down.
   */
  block(low: P3, high: P3, kind = 0, edge = 0.008, cut = 0.45): void {
    const [a, b] = [low, high];
    if (this.grade > 0) cut = this.grade > 1 ? 1e9 : cut * 2;
    const e = this.grade > 0 ? 0 : Math.min(edge, (b[0] - a[0]) / 3, (b[1] - a[1]) / 3, (b[2] - a[2]) / 3);
    const n = [0, 1, 2].map((i) => Math.max(1, Math.min(6, Math.round((b[i]! - a[i]!) / cut)))) as [
      number,
      number,
      number,
    ];
    const at = (axis: number, far: boolean, u: number, v: number): P3 => {
      const p: [number, number, number] = [0, 0, 0];
      const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
      p[axis] = far ? b[axis]! : a[axis]!;
      p[i] = u ? b[i]! - e : a[i]! + e;
      p[j] = v ? b[j]! - e : a[j]! + e;
      return p;
    };
    for (let axis = 0; axis < 3; axis++) {
      const [i, j] = [(axis + 1) % 3, (axis + 2) % 3];
      this.sheet(
        at(axis, true, 0, 0),
        at(axis, true, 1, 0),
        at(axis, true, 1, 1),
        at(axis, true, 0, 1),
        kind,
        n[i],
        n[j],
      );
      this.sheet(
        at(axis, false, 0, 0),
        at(axis, false, 0, 1),
        at(axis, false, 1, 1),
        at(axis, false, 1, 0),
        kind,
        n[j],
        n[i],
      );
      if (this.grade > 0) continue;
      // the taken-off edges that run along the third axis
      for (const fi of [0, 1])
        for (const fj of [0, 1]) {
          const p = (which: number, end: number): P3 => {
            const q: [number, number, number] = [0, 0, 0];
            q[axis] = end ? b[axis]! - e : a[axis]! + e;
            q[i] = which === 0 ? (fi ? b[i]! : a[i]!) : fi ? b[i]! - e : a[i]! + e;
            q[j] = which === 0 ? (fj ? b[j]! - e : a[j]! + e) : fj ? b[j]! : a[j]!;
            return q;
          };
          if (fi === fj) this.sheet(p(0, 0), p(0, 1), p(1, 1), p(1, 0), kind, n[axis], 1);
          else this.sheet(p(1, 0), p(1, 1), p(0, 1), p(0, 0), kind, n[axis], 1);
        }
    }
  }

  /** An outline drawn out along a line. The outline turns left as seen from the end that it is drawn towards. */
  drawn(
    outline: readonly (readonly [number, number])[],
    from: P3,
    to: P3,
    right: P3,
    up: P3,
    kinds: number | readonly number[] = 0,
    ends = true,
    cut = 0.6,
  ): void {
    const long = Math.hypot(...sub(to, from));
    const steps = this.grade > 1 ? 1 : Math.max(1, Math.round(long / cut / (this.grade + 1)));
    const put = (o: P3, p: readonly [number, number]): P3 => [
      o[0] + right[0] * p[0] + up[0] * p[1],
      o[1] + right[1] * p[0] + up[1] * p[1],
      o[2] + right[2] * p[0] + up[2] * p[1],
    ];
    const n = outline.length;
    const kind = (i: number) => (typeof kinds === 'number' ? kinds : (kinds[i] ?? 0));
    for (let i = 0; i < n; i++) {
      const [p, q] = [outline[i]!, outline[(i + 1) % n]!];
      this.sheet(put(from, p), put(from, q), put(to, q), put(to, p), kind(i), 1, steps);
    }
    if (!ends) return;
    const middle: [number, number] = [0, 0];
    for (const p of outline) {
      middle[0] += p[0] / n;
      middle[1] += p[1] / n;
    }
    const along = sub(to, from);
    const one = this.corner(put(to, middle), along);
    const other = this.corner(put(from, middle), scale(along, -1));
    const [r1, r2] = [this.corners.length / 8, this.corners.length / 8 + n];
    for (const p of outline) this.corner(put(to, p), along);
    for (const p of outline) this.corner(put(from, p), scale(along, -1));
    for (let i = 0; i < n; i++) {
      this.face(one, r1 + i, r1 + ((i + 1) % n));
      this.face(other, r2 + ((i + 1) % n), r2 + i);
    }
  }

  /** A shape turned on a wheel: `profile` is radius and height, from below to above. */
  turned(at: P3, profile: readonly (readonly [number, number])[], around = 48, kind = 0): void {
    if (this.grade > 1 && profile.every(([r]) => r < 0.08)) return; // pegs and other small things
    if (this.grade > 0) around = Math.min(around, this.grade > 1 ? 12 : 24);
    for (let k = 0; k + 1 < profile.length; k++) {
      const [r0, z0] = profile[k]!;
      const [r1, z1] = profile[k + 1]!;
      const first = this.corners.length / 8;
      for (let i = 0; i <= around; i++) {
        const a = (i / around) * 2 * Math.PI;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const n: P3 = [c * (z1 - z0), s * (z1 - z0), r0 - r1];
        this.corner([at[0] + c * r0, at[1] + s * r0, at[2] + z0], n, kind);
        this.corner([at[0] + c * r1, at[1] + s * r1, at[2] + z1], n, kind);
      }
      for (let i = 0; i < around; i++) {
        const j = first + i * 2;
        this.face(j, j + 2, j + 3, j + 1);
      }
    }
  }

  /**
   * A drum of a fluted column. `rings` are radius and height. Each flute is a shallow hollow between two sharp edges.
   */
  fluted(
    at: P3,
    rings: readonly (readonly [number, number])[],
    flutes: number,
    deep: number,
    caps = true,
    points = 6,
  ): void {
    if (this.grade > 0) points = this.grade > 1 ? 1 : 2;
    if (this.grade > 1) rings = [rings[0]!, rings.at(-1)!];
    const wide = (2 * Math.PI) / flutes;
    const spot = (r: number, a0: number, u: number): [number, number] => {
      const [p, q] = [a0, a0 + wide];
      const x = Math.cos(p) + (Math.cos(q) - Math.cos(p)) * u;
      const y = Math.sin(p) + (Math.sin(q) - Math.sin(p)) * u;
      const m = a0 + wide / 2;
      const d = deep * 4 * u * (1 - u);
      return [(x - Math.cos(m) * d) * r, (y - Math.sin(m) * d) * r];
    };
    for (let f = 0; f < flutes; f++) {
      const a0 = f * wide;
      const first = this.corners.length / 8;
      for (const [k, [r, z]] of rings.entries())
        for (let i = 0; i <= points; i++) {
          const u = i / points;
          const [x, y] = spot(r, a0, u);
          const [x0, y0] = spot(r, a0, Math.max(0, u - 0.02));
          const [x1, y1] = spot(r, a0, Math.min(1, u + 0.02));
          const [p, q] = [rings[Math.max(0, k - 1)]!, rings[Math.min(rings.length - 1, k + 1)]!];
          const lean = (p[0] - q[0]) / Math.max(q[1] - p[1], 1e-6);
          const [tx, ty] = [x1 - x0, y1 - y0];
          const l = Math.hypot(tx, ty);
          this.corner([at[0] + x, at[1] + y, at[2] + z], [ty / l, -tx / l, Math.max(-1, Math.min(1, lean))]);
        }
      for (let k = 0; k + 1 < rings.length; k++)
        for (let i = 0; i < points; i++) {
          const j = first + k * (points + 1) + i;
          this.face(j, j + 1, j + points + 2, j + points + 1);
        }
    }
    if (!caps) return;
    for (const [end, up] of [
      [rings[0]!, -1],
      [rings.at(-1)!, 1],
    ] as const) {
      const middle = this.corner([at[0], at[1], at[2] + end[1]], [0, 0, up]);
      const first = this.corners.length / 8;
      const n = flutes * 3;
      for (let i = 0; i < n; i++) {
        const [x, y] = spot(end[0], Math.floor(i / 3) * wide, (i % 3) / 3);
        this.corner([at[0] + x, at[1] + y, at[2] + end[1]], [0, 0, up]);
      }
      for (let i = 0; i < n; i++) {
        if (up > 0) this.face(middle, first + i, first + ((i + 1) % n));
        else this.face(middle, first + ((i + 1) % n), first + i);
      }
    }
  }
}

export const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: P3, s: number): P3 => [a[0] * s, a[1] * s, a[2] * s];
export const mix = (a: P3, b: P3, t: number): P3 => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** A whole thing in one grade of fineness, ready for the graphics chip. */
export interface Built {
  corners: Float32Array<ArrayBuffer>;
  threes: Uint32Array<ArrayBuffer>;
  rows: Float32Array<ArrayBuffer>;
  parts: number;
}

export type Grade = 0 | 1 | 2;

export const finished = (yard: Yard): Built => ({
  corners: new Float32Array(yard.corners),
  threes: new Uint32Array(yard.threes),
  rows: new Float32Array(yard.rows),
  parts: yard.stones,
});
