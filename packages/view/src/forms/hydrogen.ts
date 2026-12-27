/**
 * The electron of a hydrogen atom, as quantum mechanics has it. Everything here is in atomic units: a length of 1 is the
 * Bohr radius, and a time of 1 is ħ over the Hartree energy. The solutions are the usual ones of Schrödinger's equation.
 */
export interface State {
  readonly n: number;
  readonly l: number;
  readonly m: number;
}
/** How much heavier the electron would have to be if the nucleus stood still. Lengths grow by this and energies shrink. */
const HEAVY = 1 + 1 / 1836.152673426;
/** Metres, seconds and electronvolts, by CODATA 2022. */
export const BOHR = 5.29177210544e-11 * HEAVY;
export const TICK = 2.4188843265864e-17 * HEAVY;
export const HARTREE = 27.211386245981 / HEAVY;
/** A photon of one electronvolt has a wave this long, in metres. */
const WAVE = 1.239841984e-6;

export const energy = (n: number): number => -0.5 / (n * n);
/** The light that is taken in or given off between two states, in metres. */
export const waveOf = (a: State, b: State): number =>
  WAVE / (Math.abs(energy(a.n) - energy(b.n)) * HARTREE || Number.MIN_VALUE);
/** Whether one wave of light can take it from one to the other. */
export const lit = (a: State, b: State): boolean =>
  a.n !== b.n && Math.abs(a.l - b.l) === 1 && Math.abs(a.m - b.m) <= 1;
export const nameOf = ({ n, l }: State): string => `${n}${'spdfg'[l]}`;

const factorial = (n: number): number => (n < 2 ? 1 : n * factorial(n - 1));
type Line = readonly number[];
const at = (line: Line, x: number): number => line.reduceRight((s, c) => s * x + c, 0);
const slope = (line: Line): Line => line.slice(1).map((c, i) => c * (i + 1));

/** What is needed to work out a state at a place: how it falls off with distance, and its shape round about. */
interface Wave extends State {
  /** A line in the distance, which goes with exp(-r / n), and its slope. */
  readonly far: Line;
  readonly fall: Line;
  /** The shape as a sum over z^a (r²)^b, which goes with (x + iy)^|m|. */
  readonly round: readonly (readonly [c: number, a: number, b: number])[];
}
const kept = new Map<string, Wave>();
function waveFor({ n, l, m }: State): Wave {
  const key = `${n},${l},${m}`;
  const known = kept.get(key);
  if (known) return known;
  // the radial part over r^l, with Laguerre's line written out
  const k = n - l - 1;
  const size = Math.sqrt(((2 / n) ** 3 * factorial(k)) / (2 * n * factorial(n + l))) * (2 / n) ** l;
  const far = Array.from(
    { length: k + 1 },
    (_, i) =>
      (size * (-1) ** i * factorial(n + l) * (2 / n) ** i) /
      (factorial(k - i) * factorial(2 * l + 1 + i) * factorial(i)),
  );
  const steep = slope(far);
  const fall = far.map((c, i) => (steep[i] ?? 0) - c / n);
  // the solid harmonic: the derivative of Legendre's line, made whole with powers of r
  const u = Math.abs(m);
  const norm = Math.sqrt(((2 * l + 1) * factorial(l - u)) / (4 * Math.PI * factorial(l + u)));
  const round: [number, number, number][] = [];
  for (let i = 0; 2 * i <= l - u; i++) {
    const c =
      ((-1) ** i * factorial(2 * l - 2 * i)) /
      (2 ** l * factorial(i) * factorial(l - i) * factorial(l - 2 * i - u));
    round.push([norm * c, l - u - 2 * i, i]);
  }
  const wave = { n, l, m, far, fall, round };
  kept.set(key, wave);
  return wave;
}

/** How much of each state there is, and how far on in its turning. The squares of the amounts come to 1. */
export type Mix = readonly { readonly state: State; readonly much: number }[];
/** The wave at a place, and the way in which the chance of finding the electron there is flowing. */
export interface Here {
  /** The chance for each unit of volume. */
  dense: number;
  /** The most that it could be there, if all the states agreed. */
  most: number;
  vx: number;
  vy: number;
  vz: number;
}
/** Works out the wave at `x, y, z` and the time `t`. It writes into `out`, because it is asked for thousands of places. */
export function look(mix: Mix, t: number, x: number, y: number, z: number, out: Here): void {
  const rr = x * x + y * y + z * z;
  const r = Math.sqrt(rr) + 1e-9;
  let [re, im, most] = [0, 0, 0];
  let [xr, xi, yr, yi, zr, zi] = [0, 0, 0, 0, 0, 0];
  for (const { state, much } of mix) {
    const w = waveFor(state);
    const e = Math.exp(-r / w.n) * much;
    const f = at(w.far, r) * e;
    // the slope of the far part, over r, so that it can be taken along x, y and z
    const g = (at(w.fall, r) * e) / r;
    let [p, pz, pr] = [0, 0, 0];
    for (const [c, a, b] of w.round) {
      const [za, rb] = [z ** a, rr ** b];
      p += c * za * rb;
      if (a) pz += c * a * z ** (a - 1) * rb;
      if (b) pr += 2 * c * b * za * rr ** (b - 1);
    }
    // (x + iy) to the power of |m|, and to one less
    const u = Math.abs(w.m);
    let [cr, ci, dr, di] = [1, 0, 0, 0];
    for (let i = 0; i < u; i++) {
      [dr, di] = [cr, ci];
      [cr, ci] = [cr * x - ci * y, cr * y + ci * x];
    }
    if (w.m < 0) {
      ci = -ci;
      di = -di;
    }
    const s = w.m < 0 ? -1 : 1;
    const turn = -energy(w.n) * t;
    const [ct, st] = [Math.cos(turn), Math.sin(turn)];
    const whole = f * p;
    const [ar, ai] = [whole * cr, whole * ci];
    re += ar * ct - ai * st;
    im += ar * st + ai * ct;
    most += whole * whole * (cr * cr + ci * ci);
    // the slope of f and p together goes with each of x, y and z, and the power of x + iy has its own
    const along = g * p + f * pr;
    const own = f * p * u;
    const put = (r_: number, i_: number): readonly [number, number] => [r_ * ct - i_ * st, r_ * st + i_ * ct];
    let [a, b] = put(along * x * cr + own * dr, along * x * ci + own * di);
    xr += a;
    xi += b;
    [a, b] = put(along * y * cr - own * s * di, along * y * ci + own * s * dr);
    yr += a;
    yi += b;
    [a, b] = put((along * z + f * pz) * cr, (along * z + f * pz) * ci);
    zr += a;
    zi += b;
  }
  const dense = re * re + im * im;
  out.dense = dense;
  out.most = most * mix.length;
  const k = 1 / (dense + 1e-12 * most + 1e-30);
  out.vx = (re * xi - im * xr) * k;
  out.vy = (re * yi - im * yr) * k;
  out.vz = (re * zi - im * zr) * k;
}

/** How far out all but a little of it is, in Bohr radii. */
export const reach = (n: number): number => 1.9 * n * n + 2.6 * n - 1;

/** A line that gives the place below which so much of it lies. */
interface Share {
  readonly x: Float64Array;
  readonly under: Float64Array;
}
function share(from: number, to: number, steps: number, much: (x: number) => number): Share {
  const [x, under] = [new Float64Array(steps + 1), new Float64Array(steps + 1)];
  let was = 0;
  for (let i = 0; i <= steps; i++) {
    x[i] = from + ((to - from) * i) / steps;
    const now = much(x[i]!);
    if (i) under[i] = under[i - 1]! + (was + now) / 2;
    was = now;
  }
  const all = under[steps]!;
  for (let i = 0; i <= steps; i++) under[i]! /= all;
  return { x, under };
}
function find({ x, under }: Share, u: number): number {
  let [a, b] = [0, x.length - 1];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (under[m]! < u) a = m;
    else b = m;
  }
  const d = under[b]! - under[a]!;
  return x[a]! + (x[b]! - x[a]!) * (d > 0 ? (u - under[a]!) / d : 0.5);
}
const shares = new Map<string, { readonly far: Share; readonly up: Share }>();
function sharesOf(state: State): { readonly far: Share; readonly up: Share } {
  const key = `${state.n},${state.l},${Math.abs(state.m)}`;
  const known = shares.get(key);
  if (known) return known;
  const w = waveFor(state);
  const u = Math.abs(w.m);
  const made = {
    far: share(0, reach(w.n) * 1.7, 900, (r) => (at(w.far, r) * Math.exp(-r / w.n) * r ** (w.l + 1)) ** 2),
    up: share(-1, 1, 400, (c) => w.round.reduce((s, [k, a]) => s + k * c ** a, 0) ** 2 * (1 - c * c) ** u),
  };
  shares.set(key, made);
  return made;
}

const here: Here = { dense: 0, most: 0, vx: 0, vy: 0, vz: 0 };
/** A place where the electron may be found, as likely as it is to be found there. */
export function place(mix: Mix, t: number, random: () => number): readonly [number, number, number] {
  for (let tries = 0; ; tries++) {
    let pick = random();
    const one =
      mix.find(({ much }) => {
        pick -= much * much;
        return pick <= 0;
      }) ?? mix[0]!;
    const { far, up } = sharesOf(one.state);
    const [r, c, a] = [find(far, random()), find(up, random()), random() * 2 * Math.PI];
    const s = Math.sqrt(1 - c * c);
    const p = [r * s * Math.cos(a), r * s * Math.sin(a), r * c] as const;
    if (mix.length === 1 || tries > 40) return p;
    look(mix, t, ...p, here);
    if (random() * here.most <= here.dense) return p;
  }
}
