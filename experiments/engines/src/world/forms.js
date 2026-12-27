// The forms that things can have, on the graphics chip: any number of them, though never all at once. Each comes in four grades of
// detail. A form is brought when something that has it comes near, its coarsest grade first, and makes way when nothing near has it
// any more. What a thing looks like is data: neither this file nor the drawing knows any form by name.
//
//   at    where a point is, in metres, y up, its front along +z
//   nor   its normal, and as a fourth number when it is built: 0 with the first stone, 1 with the last
//   lies  where it lies on a wall (along, up, how long the wall is, how high), for brick and windows
//   made  what it is made of: -1 plain, -2 leaves, -3 copper, then a colour; or the sort of a wall, how high a story is, its own number
//   ix    three points to a face
import * as THREE from 'three/webgpu';
import { RANGES } from './shade.js';

export const GRADES = 4, LISTS = 1 + RANGES, SORTS = 256;
export const LIES = [1024, -16], MADE = [16, -4]; // how those two are put into 16 bits: times the first, plus the second
/** Plain arrays in the form that the chip holds. */
export function packed({ at, no, on, of, ix, order }) {
  const n = at.length / 3, nor = new Int8Array(n * 4), lies = new Uint16Array(n * 4), made = new Uint16Array(n * 4), code = (v, [k, o]) => Math.max(0, Math.min(65535, Math.round(((v - o) / k) * 65535)));
  for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) nor[i * 4 + j] = Math.round(no[i * 3 + j] * 127); nor[i * 4 + 3] = order ? Math.round(Math.max(0, Math.min(1, order[i])) * 127) : 0; }
  for (let i = 0; i < n * 4; i++) { lies[i] = on ? code(on[i], LIES) : 1024; made[i] = code(of[i], MADE); }
  return { at: at instanceof Float32Array ? at : new Float32Array(at), nor, lies, made, ix: ix instanceof Uint32Array ? ix : new Uint32Array(ix) };
}
/** Which parts of a long row are free. */
class Row {
  constructor(n) { this.free = [[0, n]]; this.used = 0; }
  take(n) { const i = this.free.findIndex(([, l]) => l >= n); if (i < 0) return -1; const f = this.free[i], at = f[0]; f[0] += n; f[1] -= n; if (!f[1]) this.free.splice(i, 1); this.used += n; return at; }
  give(at, n) { this.used -= n; this.free.push([at, n]); this.free.sort((a, b) => a[0] - b[0]); for (let i = this.free.length - 1; i > 0; i--) { const [p, q] = [this.free[i - 1], this.free[i]]; if (p[0] + p[1] === q[0]) { p[1] += q[1]; this.free.splice(i, 1); } } }
}
export class Forms {
  constructor(chip, { points = 640_000, corners = 1_600_000 } = {}) {
    this.chip = chip; const B = chip.renderer.backend, put = (a, item, small) => { const b = new THREE.BufferAttribute(a, item, small); B.createAttribute(b); chip.held += a.byteLength; return b; };
    this.at = put(new Float32Array(points * 3), 3, false); this.nor = put(new Int8Array(points * 4), 4, true); this.lies = put(new Uint16Array(points * 4), 4, true); this.made = put(new Uint16Array(points * 4), 4, true);
    this.ix = new THREE.BufferAttribute(new Uint32Array(corners), 1); B.createIndexAttribute(this.ix); chip.held += corners * 4; this.points = new Row(points); this.corners = new Row(corners);
    this.kinds = chip.buffer(SORTS * 8, Float32Array); this.draws = new THREE.IndirectStorageBufferAttribute(new Uint32Array(SORTS * GRADES * LISTS * 5), 5); B.createIndirectStorageAttribute(this.draws); this.all = new Map(); this.numbers = [...Array(SORTS).keys()].reverse(); this.stamp = 0;
  }
  /** Gives a form its number. `what` is 0 for most things, 1 for a tree, 2 for a ship and 3 for something that is built bit by bit. `from` says from how many pixels on each of the three finer grades is used, `spin` how fast it turns on itself and about which of its axes. */
  open(name, { y, r, what = 0, from = [90, 16, 5.5], number = null, spin = [0, 2] }) {
    let f = this.all.get(name); if (f) return f; if (number === null) { if (!this.numbers.length) return null; number = this.numbers.pop(); } else this.numbers = this.numbers.filter((n) => n !== number);
    f = { name, number, y, r, what, from, grades: Array(GRADES).fill(null), used: 0 }; this.all.set(name, f); this.chip.write(this.kinds, number * 32, new Float32Array([y, r, what, spin[0], ...from, spin[1]])); this.stamp++; return f;
  }
  /** The finest grade that is here. */
  best(f) { const g = f.grades.findIndex(Boolean); return g < 0 ? GRADES : g; }
  /** Puts one grade of a form on the chip. For a grade that is not here the next finer one stands in, or else the next coarser. */
  put(f, g, { at, nor, lies, made, ix }) {
    if (f.grades[g]) return true; const n = at.length / 3, p = this.points.take(n); if (p < 0) return false; const c = this.corners.take(ix.length); if (c < 0) { this.points.give(p, n); return false; }
    const C = this.chip; C.write(this.at, p * 12, at); C.write(this.nor, p * 4, nor); C.write(this.lies, p * 8, lies); C.write(this.made, p * 8, made); C.write(this.ix, c * 4, ix); f.grades[g] = { p, n, c, corners: ix.length }; this.tell(f); return true;
  }
  /** Says for each grade what is to be drawn. */
  tell(f) {
    const of = f.grades.map((s, g) => s ?? f.grades.slice(0, g).findLast(Boolean) ?? f.grades.slice(g).find(Boolean));
    for (let g = 0; g < GRADES; g++) { const s = of[g]; for (let l = 0; l < LISTS; l++) { const o = (l * SORTS * GRADES + f.number * GRADES + g) * 20; this.chip.write(this.draws, o, new Uint32Array([s?.corners ?? 0])); this.chip.write(this.draws, o + 8, new Uint32Array([s?.c ?? 0, s?.p ?? 0])); } }
  }
  /** Frees the finer grades of a form from `g` on, or the whole of it. */
  drop(f, g = GRADES) { for (let i = 0; i < g; i++) { const s = f.grades[i]; if (!s) continue; this.points.give(s.p, s.n); this.corners.give(s.c, s.corners); f.grades[i] = null; } this.tell(f); if (g === GRADES) { this.all.delete(f.name); this.numbers.push(f.number); this.stamp++; } }
}
