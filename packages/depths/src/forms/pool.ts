import { roll } from '../levels/chance.ts';

/**
 * Molecules of water on the move, and single ions of salt among them. Every molecule keeps its shape, carries three charges,
 * and pulls and pushes each one near it (SPC/E: Berendsen, Grigera and Straatsma, Journal of Physical Chemistry 91, 6269,
 * 1987; the ions: Joung and Cheatham, Journal of Physical Chemistry B 112, 9020, 2008). The pull of the charges ends
 * smoothly at a short distance (Fennell and Gezelter, Journal of Chemical Physics 124, 234104, 2006).
 *
 * Lengths are in ångströms, times in picoseconds and masses in those of an atom of hydrogen, so that one of energy is 10
 * joules for each mole.
 */
export interface Start {
  readonly box: readonly [number, number, number];
  /** For each molecule where it is, in hundredths, and how it is turned, in hundredths as well. */
  readonly water: readonly number[];
  readonly sodium: readonly number[];
  readonly chlorine: readonly number[];
}

/** Where the oxygen and the hydrogens are from the middle of the mass of a molecule. */
export const OXYGEN = [0, 0, -0.0646] as const;
export const HYDROGEN = [0.8165, 0, 0.5127] as const;
const MASS = 18.0154;
/** How hard it is to turn it about each of its axes. Three times what it is, so that it swings more slowly. */
const HEAVY = [0.5968 * 3, 1.9408 * 3, 1.344 * 3] as const;
const [REACH, LIST] = [7, 8.1];
/** How much time goes by in one step. */
const STEP = 0.004;
const WARM = 298 * 0.831446;
const CHARGE = 138935.46;

/** The sorts of points that pull: oxygen, hydrogen, sodium, chlorine. */
const POINTS = [
  { charge: -0.8476, wide: 3.166, deep: 65 },
  { charge: 0.4238, wide: 0, deep: 0 },
  { charge: 1, wide: 2.1595, deep: 147.5, mass: 22.99 },
  { charge: -1, wide: 4.8305, deep: 5.35, mass: 35.45 },
] as const;
const FINE = 20;
const SIZE = REACH * REACH * FINE + 2;
const END = REACH * REACH * FINE;
/** Two whose middles are further apart than this no longer feel one another. */
const NEAR = (REACH + 0.3) ** 2;

/** One minus the error function (Abramowitz and Stegun 7.1.26). */
const erfc = (x: number): number => {
  const t = 1 / (1 + 0.3275911 * x);
  return (
    t *
    (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) *
    Math.exp(-x * x)
  );
};
/** The push between two points over their distance, against the square of the distance. */
function table(a: number, b: number): Float32Array {
  const [p, q] = [POINTS[a]!, POINTS[b]!];
  const damp = 0.2;
  const pull = (r: number): number =>
    erfc(damp * r) / (r * r) + ((2 * damp) / Math.sqrt(Math.PI)) * (Math.exp(-((damp * r) ** 2)) / r);
  const end = pull(REACH);
  const wide = p.wide && q.wide ? (p.wide + q.wide) / 2 : 0;
  const deep = Math.sqrt(p.deep * q.deep);
  const both = (r: number): number => (r ? 24 * deep * (2 * (wide / r) ** 12 - (wide / r) ** 6) : 0) / r;
  const out = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    // two that have come far too close are pushed apart, and not flung
    const r = Math.max(i / FINE, 0.8) ** 0.5;
    if (r >= REACH) continue;
    out[i] = (CHARGE * p.charge * q.charge * (pull(r) - end) + both(r) - both(REACH)) / r;
  }
  return out;
}

export class Pool {
  static readonly STEP = STEP;
  readonly box: readonly [number, number, number];
  /** So many molecules, and after them the ions. */
  readonly waters: number;
  readonly bodies: number;
  /** The middle of each one, and how it is turned. */
  readonly at: Float64Array;
  readonly spin: Float64Array;
  /** Each point of each one: oxygen and two hydrogens of a molecule, and the ions one by one. */
  readonly points: Float64Array;
  readonly #sort: Uint8Array;
  readonly #speed: Float64Array;
  readonly #whirl: Float64Array;
  readonly #push: Float64Array;
  #near = new Int32Array(0);
  #pairs = 0;
  readonly #listed: Float64Array;
  #left = 0;

  constructor(start: Start, seed: number) {
    this.box = start.box;
    this.waters = start.water.length / 7;
    const ions = [...start.sodium, ...start.chlorine];
    this.bodies = this.waters + ions.length / 3;
    this.at = new Float64Array(this.bodies * 3);
    this.spin = new Float64Array(this.waters * 4);
    this.#speed = new Float64Array(this.bodies * 3);
    this.#whirl = new Float64Array(this.waters * 3);
    const points = this.waters * 3 + ions.length / 3;
    this.points = new Float64Array(points * 3);
    this.#push = new Float64Array(points * 3);
    this.#sort = new Uint8Array(points);
    this.#listed = new Float64Array(this.bodies * 3);
    for (let i = 0; i < this.waters; i++) {
      const q = start.water.slice(i * 7, i * 7 + 7);
      this.at.set([q[0]! / 100, q[1]! / 100, q[2]! / 100], i * 3);
      const long = Math.hypot(q[3]!, q[4]!, q[5]!, q[6]!);
      this.spin.set([q[3]! / long, q[4]! / long, q[5]! / long, q[6]! / long], i * 4);
      this.#sort.set([0, 1, 1], i * 3);
    }
    ions.forEach((x, k) => {
      this.at[this.waters * 3 + k] = x / 100;
      if (k % 3 === 0) this.#sort[this.waters * 3 + k / 3] = k < start.sodium.length ? 2 : 3;
    });
    const bell = (i: number, salt: number): number =>
      Math.sqrt(-2 * Math.log(1 - 0.999 * roll(i, salt, seed))) *
      Math.cos(2 * Math.PI * roll(i, salt + 1, seed));
    for (let i = 0; i < this.bodies * 3; i++)
      this.#speed[i] = bell(i, 1) * Math.sqrt(WARM / this.#mass(Math.floor(i / 3)));
    for (let i = 0; i < this.waters * 3; i++) this.#whirl[i] = bell(i, 5) * Math.sqrt(WARM * HEAVY[i % 3]!);
    this.#place();
    this.#pushes();
  }
  #mass(body: number): number {
    if (body < this.waters) return MASS;
    const p = POINTS[this.#sort[this.waters * 3 + body - this.waters]!]!;
    return 'mass' in p ? p.mass : MASS;
  }
  /** What sort an ion is, by its number after the molecules. */
  ion(n: number): 'Na' | 'Cl' {
    return this.#sort[this.waters * 3 + n] === 2 ? 'Na' : 'Cl';
  }

  /** Lets some picoseconds go by. */
  run(time: number): void {
    this.#left = Math.min(this.#left + time, STEP * 3);
    for (; this.#left >= STEP; this.#left -= STEP) this.step();
  }
  step(): void {
    this.#kick();
    this.#drift();
    this.#place();
    this.#pushes();
    this.#kick();
    this.#warm();
  }

  #kick(): void {
    const [f, v, w, s, x] = [this.#push, this.#speed, this.#whirl, this.points, this.at];
    for (let i = 0; i < this.waters; i++) {
      const [a, q] = [i * 9, i * 3];
      let [fx, fy, fz, tx, ty, tz] = [0, 0, 0, 0, 0, 0];
      for (let k = a; k < a + 9; k += 3) {
        const [px, py, pz] = [f[k]!, f[k + 1]!, f[k + 2]!];
        const [rx, ry, rz] = [s[k]! - x[q]!, s[k + 1]! - x[q + 1]!, s[k + 2]! - x[q + 2]!];
        fx += px;
        fy += py;
        fz += pz;
        tx += ry * pz - rz * py;
        ty += rz * px - rx * pz;
        tz += rx * py - ry * px;
      }
      const h = (0.5 * STEP) / MASS;
      v[q] = v[q]! + fx * h;
      v[q + 1] = v[q + 1]! + fy * h;
      v[q + 2] = v[q + 2]! + fz * h;
      // the turning is reckoned along the axes of the molecule itself
      const [bx, by, bz] = turnBack(this.spin, i * 4, tx, ty, tz);
      w[q] = w[q]! + bx * 0.5 * STEP;
      w[q + 1] = w[q + 1]! + by * 0.5 * STEP;
      w[q + 2] = w[q + 2]! + bz * 0.5 * STEP;
    }
    for (let i = this.waters; i < this.bodies; i++) {
      const h = (0.5 * STEP) / this.#mass(i);
      const k = (this.waters * 3 + i - this.waters) * 3;
      for (let d = 0; d < 3; d++) v[i * 3 + d] = v[i * 3 + d]! + f[k + d]! * h;
    }
  }
  #drift(): void {
    for (let k = 0; k < this.at.length; k++) this.at[k] = this.at[k]! + this.#speed[k]! * STEP;
    // turned about one of its axes after the other, there and back (Dullweber, Leimkuhler and McLachlan 1997)
    const [q, w] = [this.spin, this.#whirl];
    for (let i = 0; i < this.waters; i++) {
      for (const [axis, share] of TURNS) {
        const a = (w[i * 3 + axis]! / HEAVY[axis]!) * STEP * share;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [j, k] = [(axis + 1) % 3, (axis + 2) % 3];
        const [u, v] = [w[i * 3 + j]!, w[i * 3 + k]!];
        w[i * 3 + j] = u * c + v * s;
        w[i * 3 + k] = v * c - u * s;
        const [C, S] = [Math.cos(a / 2), Math.sin(a / 2)];
        const o = i * 4;
        const [x, y, z, r] = [q[o]!, q[o + 1]!, q[o + 2]!, q[o + 3]!];
        const [ax, ay, az] = [axis === 0 ? S : 0, axis === 1 ? S : 0, axis === 2 ? S : 0];
        q[o] = r * ax + x * C + y * az - z * ay;
        q[o + 1] = r * ay - x * az + y * C + z * ax;
        q[o + 2] = r * az + x * ay - y * ax + z * C;
        q[o + 3] = r * C - x * ax - y * ay - z * az;
      }
    }
  }
  #place(): void {
    const [q, s, x] = [this.spin, this.points, this.at];
    for (let i = 0; i < this.waters; i++) {
      const o = i * 4;
      const long = 1 / Math.hypot(q[o]!, q[o + 1]!, q[o + 2]!, q[o + 3]!);
      const [a, b, c, d] = [q[o]! * long, q[o + 1]! * long, q[o + 2]! * long, q[o + 3]! * long];
      q[o] = a;
      q[o + 1] = b;
      q[o + 2] = c;
      q[o + 3] = d;
      const [ux, uy, uz] = [1 - 2 * (b * b + c * c), 2 * (a * b + c * d), 2 * (a * c - b * d)];
      const [wx, wy, wz] = [2 * (a * c + b * d), 2 * (b * c - a * d), 1 - 2 * (a * a + b * b)];
      const [p, k] = [i * 3, i * 9];
      const [X, Y, Z] = [x[p]!, x[p + 1]!, x[p + 2]!];
      const [zo, xh, zh] = [OXYGEN[2], HYDROGEN[0], HYDROGEN[2]];
      s[k] = X + wx * zo;
      s[k + 1] = Y + wy * zo;
      s[k + 2] = Z + wz * zo;
      s[k + 3] = X + ux * xh + wx * zh;
      s[k + 4] = Y + uy * xh + wy * zh;
      s[k + 5] = Z + uz * xh + wz * zh;
      s[k + 6] = X - ux * xh + wx * zh;
      s[k + 7] = Y - uy * xh + wy * zh;
      s[k + 8] = Z - uz * xh + wz * zh;
    }
    for (let k = this.waters * 3; k < this.at.length; k++) s[k - this.waters * 3 + this.waters * 9] = x[k]!;
  }
  /** Who is near whom is looked up again only when one of them has gone some way. */
  #list(): void {
    const x = this.at;
    const l = this.#listed;
    const A = this.box[0];
    const B = this.box[1];
    const C = this.box[2];
    let far = 0;
    for (let k = 0; k < x.length; k += 3) {
      const d = (x[k]! - l[k]!) ** 2 + (x[k + 1]! - l[k + 1]!) ** 2 + (x[k + 2]! - l[k + 2]!) ** 2;
      if (d > far) far = d;
    }
    if (this.#pairs && far < ((LIST - REACH) / 2) ** 2) return;
    l.set(x);
    const most = this.bodies * 60;
    if (this.#near.length < most * 2) this.#near = new Int32Array(most * 2);
    let n = 0;
    for (let i = 0; i < this.bodies; i++)
      for (let j = i + 1; j < this.bodies; j++) {
        let dx = x[i * 3]! - x[j * 3]!;
        let dy = x[i * 3 + 1]! - x[j * 3 + 1]!;
        let dz = x[i * 3 + 2]! - x[j * 3 + 2]!;
        dx -= A * Math.round(dx / A);
        dy -= B * Math.round(dy / B);
        dz -= C * Math.round(dz / C);
        if (dx * dx + dy * dy + dz * dz < LIST * LIST && n < most) {
          this.#near[n * 2] = i;
          this.#near[n * 2 + 1] = j;
          n++;
        }
      }
    this.#pairs = n;
  }
  #pushes(): void {
    this.#list();
    const f = this.#push;
    const s = this.points;
    const near = this.#near;
    const x = this.at;
    const sort = this.#sort;
    const W = this.waters;
    const A = this.box[0];
    const B = this.box[1];
    const C = this.box[2];
    f.fill(0);
    for (let n = 0; n < this.#pairs; n++) {
      const i = near[n * 2]!;
      const j = near[n * 2 + 1]!;
      const p = i * 3;
      const q = j * 3;
      // the same copy of the box for all points of the two
      const X = A * Math.round((x[p]! - x[q]!) / A);
      const Y = B * Math.round((x[p + 1]! - x[q + 1]!) / B);
      const Z = C * Math.round((x[p + 2]! - x[q + 2]!) / C);
      const ox = x[p]! - x[q]! - X;
      const oy = x[p + 1]! - x[q + 1]! - Y;
      const oz = x[p + 2]! - x[q + 2]! - Z;
      if (ox * ox + oy * oy + oz * oz > NEAR) continue;
      const a0 = i < W ? i * 9 : W * 9 + (i - W) * 3;
      const a1 = i < W ? a0 + 9 : a0 + 3;
      const b0 = j < W ? j * 9 : W * 9 + (j - W) * 3;
      const b1 = j < W ? b0 + 9 : b0 + 3;
      for (let a = a0; a < a1; a += 3) {
        const ax = s[a]! - X;
        const ay = s[a + 1]! - Y;
        const az = s[a + 2]! - Z;
        const row = sort[a / 3]! * 4;
        let fx = 0;
        let fy = 0;
        let fz = 0;
        for (let b = b0; b < b1; b += 3) {
          const dx = ax - s[b]!;
          const dy = ay - s[b + 1]!;
          const dz = az - s[b + 2]!;
          const r = (dx * dx + dy * dy + dz * dz) * FINE;
          if (r >= END) continue;
          const k = (r | 0) + (row + sort[b / 3]!) * SIZE;
          const t = TABLE[k]!;
          const g = t + (TABLE[k + 1]! - t) * (r - (r | 0));
          fx += g * dx;
          fy += g * dy;
          fz += g * dz;
          f[b] = f[b]! - g * dx;
          f[b + 1] = f[b + 1]! - g * dy;
          f[b + 2] = f[b + 2]! - g * dz;
        }
        f[a] = f[a]! + fx;
        f[a + 1] = f[a + 1]! + fy;
        f[a + 2] = f[a + 2]! + fz;
      }
    }
  }
  /** How warm it is, in kelvin. */
  warmth(): number {
    let e = 0;
    for (let k = 0; k < this.#speed.length; k++) e += this.#speed[k]! ** 2 * this.#mass(Math.floor(k / 3));
    for (let k = 0; k < this.#whirl.length; k++) e += this.#whirl[k]! ** 2 / HEAVY[k % 3]!;
    return e / (this.#speed.length + this.#whirl.length) / 0.831446;
  }
  /** Keeps it as warm as a room, as the water round it would. */
  #warm(): void {
    const k = Math.sqrt(1 + (STEP / 0.3) * (298 / Math.max(80, this.warmth()) - 1));
    for (let i = 0; i < this.#speed.length; i++) this.#speed[i] = this.#speed[i]! * k;
    for (let i = 0; i < this.#whirl.length; i++) this.#whirl[i] = this.#whirl[i]! * k;
  }
}
const TURNS = [
  [0, 0.5],
  [1, 0.5],
  [2, 1],
  [1, 0.5],
  [0, 0.5],
] as const;
/** One after the other, for each sort of point with each. */
const TABLE = new Float32Array(16 * SIZE);
for (let k = 0; k < 16; k++) TABLE.set(table(Math.floor(k / 4), k % 4), k * SIZE);

/** A way in the room, as the molecule itself has it. */
function turnBack(
  q: Float64Array,
  o: number,
  x: number,
  y: number,
  z: number,
): readonly [number, number, number] {
  const [a, b, c, d] = [-q[o]!, -q[o + 1]!, -q[o + 2]!, q[o + 3]!];
  const [tx, ty, tz] = [2 * (b * z - c * y), 2 * (c * x - a * z), 2 * (a * y - b * x)];
  return [x + d * tx + b * tz - c * ty, y + d * ty + c * tx - a * tz, z + d * tz + a * ty - b * tx];
}
