import {
  add,
  COPY,
  cross,
  dot,
  Maker,
  type Many,
  type Mat,
  type Shape,
  times,
  unit,
  type Vec,
} from '@hkp/solid';

/** The turning that brings `from` to `to`, by the shortest way. */
export function towards(to: Vec, from: Vec = [0, 0, 1]): readonly [number, number, number, number] {
  const [a, b] = [unit(from), unit(to)];
  const d = dot(a, b);
  if (d < -0.9999) return Math.abs(a[0]) > 0.9 ? [0, 1, 0, 0] : [1, 0, 0, 0];
  const c = cross(a, b);
  const w = 1 + d;
  const l = Math.hypot(...c, w);
  return [c[0] / l, c[1] / l, c[2] / l, w / l];
}
/** The turning that a frame of three upright lines has: where x, y and z go. */
export function frame(x: Vec, y: Vec, z: Vec): readonly [number, number, number, number] {
  const t = x[0] + y[1] + z[2];
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
  }
  if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
  }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}

export interface Copy {
  readonly at: Vec;
  readonly size: number;
  readonly spin?: readonly [number, number, number, number];
}
export function many(key: string, copies: readonly Copy[], version = 0): Many {
  const data = new Float32Array(copies.length * COPY);
  copies.forEach((c, i) => {
    data.set([...c.at, c.size, ...(c.spin ?? [0, 0, 0, 1])], i * COPY);
  });
  return { key, version, data, count: copies.length };
}

/** A ball with few corners, for what is always small. */
export const pip: Shape = new Maker()
  .skin(
    (i, j) => {
      const a = (i / 7) * Math.PI;
      const b = (j / 10) * Math.PI * 2;
      return [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
    },
    7,
    10,
    (i, j) => [(i / 7) * Math.PI, (j / 10) * 3.7],
  )
  .shape('pip');

/** A long cell with round ends, along z. */
export function capsule(key: string, wide: number, long: number, rows = 18, cols = 22): Shape {
  const straight = Math.max(0, long - wide);
  return new Maker()
    .skin(
      (i, j) => {
        const u = i / rows;
        const b = (j / cols) * Math.PI * 2;
        // the ends are round and the rest is straight
        const end = u < 0.32 ? u / 0.32 : u > 0.68 ? (1 - u) / 0.32 : 1;
        const a = (end * Math.PI) / 2;
        const r = wide * Math.sin(a) ** 0.8;
        const z =
          u < 0.32
            ? -straight - wide * Math.cos(a)
            : u > 0.68
              ? straight + wide * Math.cos(a)
              : -straight + (2 * straight * (u - 0.32)) / 0.36;
        return [Math.cos(b) * r, Math.sin(b) * r, z];
      },
      rows,
      cols,
      (i, j) => [((i / rows) * long * 1.4) / wide, (j / cols) * 2.4],
    )
    .shape(key);
}
export const tubeOf = (key: string, line: readonly Vec[], thick: number, cols = 8): Shape =>
  new Maker()
    .tube(
      line.map((at) => ({ at, tall: thick, wide: thick })),
      [0.13, 0.21, 0.97],
      cols,
    )
    .shape(key);

/** A smooth way from one place to another that leaves and comes in as it is told. */
export function bend(a: Vec, along: Vec, b: Vec, into: Vec, n: number): Vec[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const u = i / n;
    const [u2, u3] = [u * u, u * u * u];
    return add(
      add(times(a, 2 * u3 - 3 * u2 + 1), along, u3 - 2 * u2 + u),
      add(times(b, 3 * u2 - 2 * u3), into, u3 - u2),
    );
  });
}
export const inverse = (m: Mat, v: Vec): Vec => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
];
