import type { Mesh } from './mesh.ts';

/** A number for every point of space. */
export type Ground = (x: number, y: number, z: number) => number;

/**
 * Hills and hollows that look random and are the same every time, about one unit across and between -1 and 1. They are smooth,
 * so a level that rises through them has a shore at every height. Made as Perlin made them (2002).
 */
export function hills(seed: number): Ground {
  const slope = (i: number, j: number, k: number, x: number, y: number, z: number): number => {
    let h = Math.imul(i, 0x27d4eb2d) ^ Math.imul(j, 0x165667b1) ^ Math.imul(k, 0x9e3779b1) ^ seed;
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
    // one of the twelve directions from the middle of a cube to its edges
    const way = (h >>> 0) % 12;
    const a = way < 8 ? x : y;
    const b = way < 4 ? y : z;
    return (way & 1 ? -a : a) + (way & 2 ? -b : b);
  };
  const soft = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  return (x, y, z) => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const [a, b, c] = [x - i, y - j, z - k];
    const [u, v, w] = [soft(a), soft(b), soft(c)];
    const row = (dj: number, dk: number): number => {
      const p = slope(i, j + dj, k + dk, a, b - dj, c - dk);
      return p + (slope(i + 1, j + dj, k + dk, a - 1, b - dj, c - dk) - p) * u;
    };
    const near = row(0, 0) + (row(1, 0) - row(0, 0)) * v;
    const far = row(0, 1) + (row(1, 1) - row(0, 1)) * v;
    return near + (far - near) * w;
  };
}

/** Hills with smaller hills on them, and smaller ones on those: `rounds` times, each twice as many and `less` as high. */
export function rough(seed: number, across: number, rounds: number, less = 0.5): Ground {
  const layers = Array.from({ length: rounds }, (_, i) => ({
    ground: hills(seed + i * 101),
    size: 2 ** i / across,
    high: less ** i,
  }));
  return (x, y, z) => {
    let sum = 0;
    // each layer is set off from the others, because hills are always level at whole numbers
    for (const { ground, size, high } of layers) {
      sum += high * ground(x * size + 0.37, y * size + 0.71, z * size + 0.13);
    }
    return sum;
  };
}

/** The value of something at every point of a mesh. */
export function over(mesh: Mesh, ground: Ground): Float32Array {
  const values = new Float32Array(mesh.size);
  for (let i = 0; i < mesh.size; i++) {
    values[i] = ground(mesh.points[i * 3]!, mesh.points[i * 3 + 1]!, mesh.points[i * 3 + 2]!);
  }
  return values;
}

/**
 * The same values as shares: 0 at the lowest point and 1 at the highest, spread so that a level of 0.7 always has seven tenths
 * of the globe below it. The shapes stay as they were.
 */
export function ranked(values: Float32Array): Float32Array {
  const order = Float32Array.from(values).sort();
  const last = order.length - 1;
  return values.map((value) => {
    let low = 0;
    let high = last;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (order[middle]! < value) low = middle + 1;
      else high = middle;
    }
    return low / last;
  });
}
