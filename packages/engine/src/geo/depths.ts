import type { Ago } from '../time/ago.ts';
import type { Mesh } from './mesh.ts';
import { DEGREE } from './vector.ts';

/** Letters are given from # on, and the backslash is left out. */
const FIRST = 35;
const LEFT_OUT = 92;

interface Grid {
  readonly west: number;
  readonly south: number;
  readonly wide: number;
  readonly tall: number;
  readonly step: readonly [east: number, north: number];
  readonly rows: readonly string[];
}

/** Where a point of a mesh lies in a grid: the corner to the south west of it, and how far on from there. */
interface Spot {
  readonly point: number;
  readonly grid: number;
  readonly at: number;
  readonly u: number;
  readonly v: number;
}

/**
 * Something that has a depth everywhere in some parts of the globe, at each of some moments: how far inside an ice sheet a place
 * is, or how high the ground lies. Between two moments, and between the points of its grids, it takes values between.
 */
export class Depths {
  readonly at: readonly Ago[];
  /** What it is where nothing is said. */
  readonly least: number;
  readonly #grids: readonly Grid[];
  readonly #each: number;
  readonly #spots = new Map<Mesh, readonly Spot[]>();
  readonly #laid = new Map<Mesh, Map<number, Float32Array>>();

  constructor(at: readonly Ago[], grids: readonly Grid[], least: number, each: number) {
    this.at = at;
    this.least = least;
    this.#grids = grids;
    this.#each = each;
  }

  /** Its value at every point of a mesh, at one of its moments. Worked out once and kept. */
  over(mesh: Mesh, moment: number): Float32Array {
    let laid = this.#laid.get(mesh);
    if (!laid) {
      laid = new Map();
      this.#laid.set(mesh, laid);
    }
    let values = laid.get(moment);
    if (!values) {
      values = new Float32Array(mesh.size).fill(this.least);
      for (const { point, grid, at, u, v } of this.#within(mesh)) {
        const { wide, rows } = this.#grids[grid]!;
        const row = rows[moment]!;
        const south = this.#read(row, at) * (1 - u) + this.#read(row, at + 1) * u;
        const north = this.#read(row, at + wide) * (1 - u) + this.#read(row, at + wide + 1) * u;
        const value = south * (1 - v) + north * v;
        if (value > values[point]!) values[point] = value;
      }
      laid.set(moment, values);
    }
    return values;
  }

  #read(row: string, at: number): number {
    const code = row.charCodeAt(at);
    return this.least + this.#each * (code - FIRST - (code > LEFT_OUT ? 1 : 0));
  }

  /** The points of a mesh that lie in one of the grids. */
  #within(mesh: Mesh): readonly Spot[] {
    let spots = this.#spots.get(mesh);
    if (!spots) {
      const found: Spot[] = [];
      for (let point = 0; point < mesh.size; point++) {
        const x = mesh.points[point * 3]!;
        const y = mesh.points[point * 3 + 1]!;
        const lat = Math.asin(mesh.points[point * 3 + 2]!) / DEGREE;
        const lon = Math.atan2(y, x) / DEGREE;
        this.#grids.forEach(({ west, south, wide, tall, step }, grid) => {
          const across = (lon - west - Math.floor((lon - west) / 360) * 360) / step[0];
          const up = (lat - south) / step[1];
          const i = Math.floor(across);
          const j = Math.floor(up);
          if (i < 0 || j < 0 || i + 1 >= wide || j + 1 >= tall) return;
          found.push({ point, grid, at: j * wide + i, u: across - i, v: up - j });
        });
      }
      spots = found;
      this.#spots.set(mesh, spots);
    }
    return spots;
  }
}

export function readDepths(raw: unknown): Depths {
  const file = raw as
    | {
        readonly format: string;
        readonly at: readonly Ago[];
        readonly from: number;
        readonly each: number;
        readonly grids: readonly Grid[];
      }
    | undefined;
  if (file?.format !== 'depths@1') {
    throw new Error(`This is ${file?.format ?? 'no known format'}, and not depths@1.`);
  }
  return new Depths(file.at, file.grids, file.from, file.each);
}
