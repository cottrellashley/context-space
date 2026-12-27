import { add, cross, dot, type Mat, STILL, times, turned, unit, type Vec } from './space.ts';

/** Numbers for each corner: 3 place, 3 facing, 3 outline, 2 cut, 3 edges. */
export const STRIDE = 14;

/** Corners in rows, each joined to the next one in its row and to those in the row after it. */
export interface Sheet {
  /** Which of the corners is its first. */
  readonly first: number;
  /** How many squares it has each way. It has one corner more than that. */
  readonly rows: number;
  readonly cols: number;
}

/**
 * A surface. Each corner is there once, with its place, the way the surface faces there, the way its outline is pushed
 * out, two measures that the engraver's lines are cut along, and how far it is from each drawn edge of its triangle.
 * Which corners belong together is told by its sheets, and how coarsely it can be drawn when it is small follows from
 * them: see `gradesOf`.
 */
export interface Shape {
  readonly key: string;
  /** A surface that has changed says so with another number, and one that has not is not sent again. */
  readonly version: number;
  readonly corners: Float32Array;
  readonly sheets: readonly Sheet[];
  /** The corners that are in no sheet. Each three of them are a triangle. */
  readonly loose: Uint32Array;
}

/** Whether there is anything of it at all. */
export const empty = (shape: Shape): boolean => !shape.corners.length;

export class Maker {
  #corners = new Float32Array(64 * STRIDE);
  #count = 0;
  readonly #sheets: Sheet[] = [];
  readonly #loose: number[] = [];
  /** Whether the corners that are put down belong to a sheet. */
  #laying = false;

  /** Puts down one corner. Outside a sheet each three of them are a triangle. */
  corner(p: Vec, n: Vec, out: Vec, cut: readonly [number, number], edge?: Vec): void {
    const at = this.#count * STRIDE;
    const c = this.#room(1);
    c[at] = p[0];
    c[at + 1] = p[1];
    c[at + 2] = p[2];
    c[at + 3] = n[0];
    c[at + 4] = n[1];
    c[at + 5] = n[2];
    c[at + 6] = out[0];
    c[at + 7] = out[1];
    c[at + 8] = out[2];
    c[at + 9] = cut[0];
    c[at + 10] = cut[1];
    c[at + 11] = edge ? edge[0] : 9;
    c[at + 12] = edge ? edge[1] : 9;
    c[at + 13] = edge ? edge[2] : 9;
    if (!this.#laying) this.#loose.push(this.#count);
    this.#count++;
  }

  /** Makes room for so many more corners. */
  #room(more: number): Float32Array {
    const size = (this.#count + more) * STRIDE;
    if (size > this.#corners.length) {
      const longer = new Float32Array(Math.max(size, this.#corners.length * 2));
      longer.set(this.corners);
      this.#corners = longer;
    }
    return this.#corners;
  }

  /** The numbers of all corners so far. They may be changed until the shape is made. */
  get corners(): Float32Array {
    return this.#corners.subarray(0, this.#count * STRIDE);
  }

  shape(key: string, version = 0): Shape {
    return {
      ...{ key, version, corners: this.corners.slice() },
      ...{ sheets: [...this.#sheets], loose: Uint32Array.from(this.#loose) },
    };
  }

  /** Everything that a shape is made of, once more. */
  join(shape: Shape): this {
    const first = this.#count;
    const more = shape.corners.length / STRIDE;
    this.#room(more).set(shape.corners, first * STRIDE);
    this.#count += more;
    for (const s of shape.sheets) this.#sheets.push({ ...s, first: s.first + first });
    for (const i of shape.loose) this.#loose.push(i + first);
    return this;
  }

  /**
   * A sheet of `rows` by `cols` squares. Its front is the side from where the rows go up and the columns to the right.
   * `corner` is asked for each of its corners, row by row, and puts down one. On a sheet that closes on itself the last
   * column lies on the first.
   */
  sheet(rows: number, cols: number, corner: (row: number, col: number) => void): this {
    const first = this.#count;
    this.#laying = true;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) corner(i, j);
    this.#laying = false;
    this.#sheets.push({ first, rows, cols });
    return this;
  }

  /** A sheet of places, `rows` by `cols`, that closes on itself across the columns. Facings are worked out. */
  skin(
    at: (row: number, col: number) => Vec,
    rows: number,
    cols: number,
    cut: (row: number, col: number) => readonly [number, number],
  ): this {
    // whole crowds are made of these while somebody waits, so it goes without lists
    const ring = cols * 3;
    const P = new Float64Array((rows + 1) * ring);
    for (let i = 0, k = 0; i <= rows; i++)
      for (let j = 0; j < cols; j++) {
        const p = at(i, j);
        P[k++] = p[0];
        P[k++] = p[1];
        P[k++] = p[2];
      }
    const first = this.#count;
    const c = this.#room((rows + 1) * (cols + 1));
    let to = first * STRIDE;
    for (let i = 0; i <= rows; i++) {
      const own = i * ring;
      const next = Math.min(rows, i + 1) * ring;
      const last = Math.max(0, i - 1) * ring;
      for (let j = 0; j <= cols; j++) {
        const p = own + (j % cols) * 3;
        const [a, b] = [p + next - own, p + last - own];
        const [d, e] = [own + ((j + 1) % cols) * 3, own + ((j + cols - 1) % cols) * 3];
        const [ax, ay, az] = [P[a]! - P[b]!, P[a + 1]! - P[b + 1]!, P[a + 2]! - P[b + 2]!];
        const [bx, by, bz] = [P[d]! - P[e]!, P[d + 1]! - P[e + 1]!, P[d + 2]! - P[e + 2]!];
        let [x, y, z] = [by * az - bz * ay, bz * ax - bx * az, bx * ay - by * ax];
        if (!(x * x + y * y + z * z > 1e-14)) {
          // at a pole the ring has no width, so it faces the way the row beside it leads
          const beside = (i === 0 ? 1 : rows - 1) * ring;
          [x, y, z] = [0, 0, 0];
          for (let k = beside; k < beside + ring; k += 3) {
            x += P[k]!;
            y += P[k + 1]!;
            z += P[k + 2]!;
          }
          [x, y, z] = [P[p]! - x / cols, P[p + 1]! - y / cols, P[p + 2]! - z / cols];
        }
        const one = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
        const lines = cut(i, j);
        c[to] = P[p]!;
        c[to + 1] = P[p + 1]!;
        c[to + 2] = P[p + 2]!;
        c[to + 3] = c[to + 6] = x * one;
        c[to + 4] = c[to + 7] = y * one;
        c[to + 5] = c[to + 8] = z * one;
        c[to + 9] = lines[0];
        c[to + 10] = lines[1];
        c[to + 11] = c[to + 12] = c[to + 13] = 9;
        to += STRIDE;
      }
    }
    this.#count += (rows + 1) * (cols + 1);
    this.#sheets.push({ first, rows, cols });
    return this;
  }

  /** A flat face with drawn edges. Its corners go round against the clock as seen from outside. */
  face(corners: readonly Vec[], middle: Vec, lines: readonly [Vec, Vec]): this {
    const n = unit(cross(add(corners[1]!, corners[0]!, -1), add(corners[2]!, corners[0]!, -1)));
    const cut = (p: Vec): readonly [number, number] => [dot(p, lines[0]), dot(p, lines[1])];
    const out = (p: Vec): Vec => unit(add(p, middle, -1));
    for (let i = 1; i < corners.length - 1; i++) {
      const three = [corners[0]!, corners[i]!, corners[i + 1]!];
      // an edge that only cuts the face into triangles is not one to draw
      const first = i === 1 ? 0 : 9;
      const last = i === corners.length - 2 ? 0 : 9;
      const e: Vec[] = [
        [1, last, first],
        [0, last + (last ? 0 : 1), first],
        [0, last, first + (first ? 0 : 1)],
      ];
      three.forEach((p, k) => {
        this.corner(p, n, out(p), cut(p), e[k]!);
      });
    }
    return this;
  }

  /** A block: its middle, how far it reaches each way, and how much smaller its top is. */
  block(at: Vec, half: Vec, top = 1, m: Mat = STILL): this {
    const c = (x: number, y: number, z: number): Vec =>
      add(at, turned(m, [x * half[0] * (y > 0 ? top : 1), y * half[1], z * half[2] * (y > 0 ? top : 1)]));
    const up: readonly [Vec, Vec] = [
      [0, 1, 0],
      [0.7, 0, 0.7],
    ];
    const flat: readonly [Vec, Vec] = [
      [0.7, 0, 0.7],
      [0.7, 0, -0.7],
    ];
    this.face([c(-1, -1, 1), c(1, -1, 1), c(1, 1, 1), c(-1, 1, 1)], at, up);
    this.face([c(1, -1, -1), c(-1, -1, -1), c(-1, 1, -1), c(1, 1, -1)], at, up);
    this.face([c(1, -1, 1), c(1, -1, -1), c(1, 1, -1), c(1, 1, 1)], at, up);
    this.face([c(-1, -1, -1), c(-1, -1, 1), c(-1, 1, 1), c(-1, 1, -1)], at, up);
    if (top > 0.02) this.face([c(-1, 1, 1), c(1, 1, 1), c(1, 1, -1), c(-1, 1, -1)], at, flat);
    return this;
  }

  /**
   * A body along a line of places. Each has a height and a width, so that a fish is tall and a flatfish is not. The
   * lines are cut round it, as rings on a barrel.
   */
  tube(
    line: readonly { readonly at: Vec; readonly tall: number; readonly wide: number }[],
    side: Vec = [0, 0, 1],
    cols = 16,
  ): this {
    const n = line.length - 1;
    let run = 0;
    const frame = line.map((p, i) => {
      if (i) run += Math.hypot(...add(p.at, line[i - 1]!.at, -1));
      const t = unit(add(line[Math.min(n, i + 1)]!.at, line[Math.max(0, i - 1)]!.at, -1));
      const s = unit(add(side, t, -dot(side, t)));
      return { p, s, u: cross(s, t), run };
    });
    return this.skin(
      (i, j) => {
        const { p, s, u } = frame[i]!;
        const a = (j / cols) * Math.PI * 2;
        return add(add(p.at, u, Math.cos(a) * p.tall), s, Math.sin(a) * p.wide);
      },
      n,
      cols,
      (i, j) => [frame[i]!.run, (j / cols) * 0.8],
    );
  }
}

/** A ball of radius 1 with so many rows and columns. Its lines go round its axis. */
export const round = (key: string, rows: number, cols: number, turn = 3.7): Shape =>
  new Maker()
    .skin(
      (i, j) => {
        const a = (i / rows) * Math.PI;
        const b = (j / cols) * Math.PI * 2;
        return [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
      },
      rows,
      cols,
      (i, j) => [(i / rows) * Math.PI, (j / cols) * turn],
    )
    .shape(key);
export const ball: Shape = round('ball', 28, 40, Math.PI * 1.2);

/** The same with fewer corners, for what is small and many. */
export const bead: Shape = round('bead', 10, 14);

/** The solid that is left when all that lies beyond each plane is cut away. */
export function hewn(maker: Maker, planes: readonly { readonly n: Vec; readonly d: number }[]): Maker {
  for (const { n, d } of planes) {
    const u = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
    const v = cross(n, u);
    const middle = times(n, d);
    let face: Vec[] = [
      [-4, -4],
      [4, -4],
      [4, 4],
      [-4, 4],
    ].map(([a, b]) => add(add(middle, u, a!), v, b!));
    for (const q of planes) {
      if (q.n === n) continue;
      const kept: Vec[] = [];
      face.forEach((a, i) => {
        const b = face[(i + 1) % face.length]!;
        const da = q.d - dot(a, q.n);
        const db = q.d - dot(b, q.n);
        if (da >= 0) kept.push(a);
        if (da * db < 0) kept.push(add(a, add(b, a, -1), da / (da - db)));
      });
      face = kept;
      if (face.length < 3) break;
    }
    if (face.length < 3) continue;
    // corners that fell on one another
    const clean = face.filter((p, i) => Math.hypot(...add(p, face[(i + 1) % face.length]!, -1)) > 1e-4);
    if (clean.length > 2) maker.face(clean, [0, 0, 0], [u, v]);
  }
  return maker;
}
