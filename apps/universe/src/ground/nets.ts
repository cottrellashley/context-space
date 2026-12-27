import type { Tile } from '@hkp/grow';
import type { Vec } from '@hkp/solid';
import type { Chip } from '../gl.ts';

const EARTH = 6.371e6;
/**
 * Numbers for each point of the ground: 3 place, 3 normal, 4 cover, how far the bank is, how soft the borders are, 4 for what is
 * bare, and for the rivers 4 for how far the middle is and 4 for half the width.
 */
const PARTS = [3, 3, 4, 3, 4, 4, 4] as const;
const POINT = 25;
/** Points along one side of a tile, with one more all round that hangs down, so that no gap opens between two tiles. */
const NET = 35;
/** By how much that hangs down, against how wide the tile is. */
const SKIRT = 0.02;
/** Distances are sent no larger than this, in metres. */
const MOST = 1e6;

/** The ground of a tile on the chip. */
export interface Net {
  readonly vao: WebGLVertexArrayObject;
  readonly points: WebGLBuffer;
}

/** The room that the ground of a tile takes up, in its own ways: east, up and south of its middle. */
export function boxOf({ ground: { at }, wide }: Tile): { readonly middle: Vec; readonly half: Vec } {
  const low = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const top = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  for (let k = 0; k < at.length; k += 3) {
    const [x, y] = [at[k]!, at[k + 1]!];
    const h = at[k + 2]! - (x * x + y * y) / 2 / EARTH;
    if (x < low[0]!) low[0] = x;
    if (x > top[0]!) top[0] = x;
    if (h < low[1]!) low[1] = h;
    if (h > top[1]!) top[1] = h;
    if (-y < low[2]!) low[2] = -y;
    if (-y > top[2]!) top[2] = -y;
  }
  low[1]! -= wide * SKIRT;
  return {
    middle: low.map((v, i) => (v + top[i]!) / 2) as unknown as Vec,
    half: low.map((v, i) => (top[i]! - v) / 2) as unknown as Vec,
  };
}

/** The numbers for every point of the net of a tile. */
export function pointsOf({ ground, wide }: Tile): Float32Array<ArrayBuffer> {
  const { n, at, cover, soft, bank, shore, bare, aside, half } = ground;
  const g = new Float32Array(NET * NET * POINT);
  const last = n - 1;
  const within = (v: number): number => Math.max(-MOST, Math.min(MOST, v));
  let o = 0;
  for (let i = 0; i < NET; i++) {
    const a = Math.min(last, Math.max(0, i - 1));
    const row = a * n;
    const next = Math.min(last, a + 1) * n;
    const before = Math.max(0, a - 1) * n;
    for (let j = 0; j < NET; j++, o += POINT) {
      const b = Math.min(last, Math.max(0, j - 1));
      const k = row + b;
      const p = k * 3;
      const x = at[p]!;
      const y = at[p + 1]!;
      // how the ground goes on from the point before to the next, both ways
      const r = (row + Math.min(last, b + 1)) * 3;
      const l = (row + Math.max(0, b - 1)) * 3;
      const t = (next + b) * 3;
      const d = (before + b) * 3;
      const ux = at[r]! - at[l]!;
      const uy = at[r + 1]! - at[l + 1]!;
      const uh = at[r + 2]! - at[l + 2]!;
      const vx = at[t]! - at[d]!;
      const vy = at[t + 1]! - at[d + 1]!;
      const vh = at[t + 2]! - at[d + 2]!;
      const mx = uy * vh - uh * vy;
      const my = uh * vx - ux * vh;
      const mh = ux * vy - uy * vx;
      const long = (Math.sqrt(mx * mx + my * my + mh * mh) || 1) * (mh < 0 ? -1 : 1);
      const rim = i === 0 || j === 0 || i === NET - 1 || j === NET - 1;
      g[o] = x;
      g[o + 1] = at[p + 2]! - (x * x + y * y) / 2 / EARTH - (rim ? wide * SKIRT : 0);
      g[o + 2] = -y;
      g[o + 3] = mx / long;
      g[o + 4] = mh / long;
      g[o + 5] = -my / long;
      const c = k * 4;
      for (let q = 0; q < 4; q++) {
        g[o + 6 + q] = cover[c + q]! / 255;
        g[o + 13 + q] = bare[c + q]! / 255;
        g[o + 17 + q] = within(aside[c + q]!);
        g[o + 21 + q] = half[c + q]!;
      }
      g[o + 10] = within(bank[k]!);
      g[o + 11] = soft[k]! / 255;
      g[o + 12] = within(shore[k]!);
    }
  }
  return g;
}

/** The grounds of the tiles on the chip. All of them are joined in the same way. */
export class Nets {
  readonly #chip: Chip;
  readonly #order: WebGLBuffer;
  readonly #count: number;

  constructor(chip: Chip) {
    this.#chip = chip;
    const { gl } = chip;
    const g: number[] = [];
    for (let i = 0; i < NET - 1; i++)
      for (let j = 0; j < NET - 1; j++) {
        const [a, b] = [i * NET + j, i * NET + j + 1];
        g.push(a, b, a + NET, b, b + NET, a + NET);
      }
    this.#order = gl.createBuffer()!;
    this.#count = g.length;
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.#order);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g), gl.STATIC_DRAW);
  }
  lay(tile: Tile): Net {
    const { gl } = this.#chip;
    const [vao, points] = [gl.createVertexArray()!, gl.createBuffer()!];
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, pointsOf(tile), gl.STATIC_DRAW);
    let from = 0;
    PARTS.forEach((size, i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, POINT * 4, from);
      from += size * 4;
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.#order);
    gl.bindVertexArray(null);
    return { vao, points };
  }
  draw({ vao }: Net): void {
    const { gl } = this.#chip;
    gl.bindVertexArray(vao);
    gl.drawElements(gl.TRIANGLES, this.#count, gl.UNSIGNED_SHORT, 0);
  }
  drop({ vao, points }: Net): void {
    const { gl } = this.#chip;
    gl.deleteVertexArray(vao);
    gl.deleteBuffer(points);
  }
}
