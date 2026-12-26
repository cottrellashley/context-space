import { add, cross, dot, type Mat, STILL, times, turned, unit, type Vec } from './space.ts';

/**
 * A surface, as triangles. Each corner has its place, the way the surface faces there, the way its outline is pushed
 * out, two measures that the engraver's lines are cut along, and how far it is from each drawn edge of its triangle.
 */
export interface Shape {
  readonly key: string;
  /** A surface that has changed says so with another number, and one that has not is not sent again. */
  readonly version: number;
  readonly data: Float32Array;
}

/** Numbers for each corner: 3 place, 3 facing, 3 outline, 2 cut, 3 edges. */
export const STRIDE = 14;

export class Maker {
  readonly #n: number[] = [];

  corner(p: Vec, n: Vec, out: Vec, cut: readonly [number, number], edge: Vec = [9, 9, 9]): void {
    this.#n.push(...p, ...n, ...out, cut[0], cut[1], ...edge);
  }

  shape(key: string, version = 0): Shape {
    return { key, version, data: new Float32Array(this.#n) };
  }

  /** A sheet of places, `rows` by `cols`, that closes on itself across the columns. Facings are worked out. */
  skin(
    at: (row: number, col: number) => Vec,
    rows: number,
    cols: number,
    cut: (row: number, col: number) => readonly [number, number],
  ): this {
    const P: Vec[][] = [];
    for (let i = 0; i <= rows; i++) {
      P.push(Array.from({ length: cols }, (_, j) => at(i, j)));
    }
    const N = P.map((row, i) =>
      row.map((p, j) => {
        const along = add(P[Math.min(rows, i + 1)]![j]!, P[Math.max(0, i - 1)]![j]!, -1);
        const round = add(row[(j + 1) % cols]!, row[(j + cols - 1) % cols]!, -1);
        const n = cross(round, along);
        if (dot(n, n) > 1e-14) return unit(n);
        // at a pole the ring has no width, so it faces the way the row beside it leads
        const next = P[i === 0 ? 1 : rows - 1]!;
        const middle = times(
          next.reduce<Vec>((s, q) => add(s, q), [0, 0, 0]),
          1 / cols,
        );
        return unit(add(p, middle, -1));
      }),
    );
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const k = (j + 1) % cols;
        const c = [
          [i, j, j],
          [i + 1, k, j + 1],
          [i + 1, j, j],
          [i, j, j],
          [i, k, j + 1],
          [i + 1, k, j + 1],
        ] as const;
        for (const [a, b, turn] of c) this.corner(P[a]![b]!, N[a]![b]!, N[a]![b]!, cut(a, turn));
      }
    }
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

/** A ball of radius 1. Its lines go round its axis. */
export const ball: Shape = new Maker()
  .skin(
    (i, j) => {
      const a = (i / 28) * Math.PI;
      const b = (j / 40) * Math.PI * 2;
      return [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
    },
    28,
    40,
    (i, j) => [(i / 28) * Math.PI, (j / 40) * Math.PI * 2 * 0.6],
  )
  .shape('ball');

/** The same with fewer corners, for what is small and many. */
export const bead: Shape = new Maker()
  .skin(
    (i, j) => {
      const a = (i / 10) * Math.PI;
      const b = (j / 14) * Math.PI * 2;
      return [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
    },
    10,
    14,
    (i, j) => [(i / 10) * Math.PI, (j / 14) * 3.7],
  )
  .shape('bead');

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
