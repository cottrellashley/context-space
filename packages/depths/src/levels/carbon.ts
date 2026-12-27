import { add, cross, dot, unit, type Vec } from '@hkp/solid';

/**
 * The six electrons of a carbon atom, as quantum mechanics has them. Lengths are in Bohr radii. How fast each of the waves
 * falls off is from Clementi and Raimondi, Journal of Chemical Physics 38, 2686 (1963).
 */
export const BOHR = 0.529177210544;
const [INNER, S, P] = [5.6727, 1.6083, 1.5679];

const first = (r: number): number => 2 * INNER ** 1.5 * Math.exp(-INNER * r);
const second = (z: number, r: number): number => Math.sqrt((2 * z) ** 5 / 24) * r * Math.exp(-z * r);
/** How much the second wave has of the first. It is taken out, because two electrons can not have the same. */
const SHARED = ((2 * INNER ** 1.5 * Math.sqrt((2 * S) ** 5 / 24)) / (INNER + S) ** 4) * 6;
const outer = (r: number): number => (second(S, r) - SHARED * first(r)) / Math.sqrt(1 - SHARED * SHARED);

/** How many of the electrons there are to be found so far out, for each unit of the distance. */
const shell = (r: number): number => r * r * (2 * first(r) ** 2 + outer(r) ** 2 + 3 * second(P, r) ** 2);

/** How many of the electrons lie within a distance: in steps that grow with it, from 0.0001 to 12 Bohr radii. */
const STEPS = 900;
const [NEAR, FAR] = [1e-4, 12];
const radius = (i: number): number => NEAR * (FAR / NEAR) ** (i / STEPS);
const within = new Float64Array(STEPS + 1);
for (let i = 1; i <= STEPS; i++) {
  const [a, b] = [radius(i - 1), radius(i)];
  within[i] = within[i - 1]! + ((shell(a) + 4 * shell((a + b) / 2) + shell(b)) * (b - a)) / 6;
}
/** How many of the six are within a distance on average. */
export function inside(r: number): number {
  const i = (Math.log(r / NEAR) / Math.log(FAR / NEAR)) * STEPS;
  if (i <= 0) return (shell(NEAR) * r ** 3) / (3 * NEAR ** 2);
  if (i >= STEPS) return within[STEPS]!;
  const k = Math.floor(i);
  return within[k]! + (within[k + 1]! - within[k]!) * (i - k);
}
function distance(share: number, most: number): number {
  const want = share * inside(most);
  if (want <= within[1]!) return NEAR * Math.cbrt(share);
  let [a, b] = [0, STEPS];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (within[m]! < want) a = m;
    else b = m;
  }
  const u = (want - within[a]!) / (within[b]! - within[a]! || 1);
  return radius(a) + (radius(b) - radius(a)) * u;
}

/** Any direction, as likely as `much` says, which is never more than `most`. */
function aimed(random: () => number, most: number, much: (d: Vec) => number): Vec {
  for (let i = 0; ; i++) {
    const y = random() * 2 - 1;
    const r = Math.sqrt(1 - y * y);
    const a = random() * 2 * Math.PI;
    const d: Vec = [Math.cos(a) * r, y, Math.sin(a) * r];
    if (i > 60 || random() * most <= much(d)) return d;
  }
}

/** The three sorts of electrons that the atom has: two close in, three that hold its neighbours, and one across them. */
export const [CORE, BOUND, UPRIGHT] = [0, 1, 2] as const;
/** Places where an electron may be found, three numbers for each, and which sort it is. */
export interface Places {
  readonly at: Float32Array;
  readonly sort: Uint8Array;
}
/**
 * Places where one of the electrons may be found, as likely as it is to be found there, no further than `most` from the
 * nucleus. The atom is bound to three others that lie in one plane, so three of its electrons reach out to those, and one is
 * above and below the plane.
 */
export function places(bonds: readonly Vec[], most: number, many: number, random: () => number): Places {
  const at = new Float32Array(many * 3);
  const sort = new Uint8Array(many);
  const up = unit(cross(add(bonds[1]!, bonds[0]!, -1), add(bonds[2]!, bonds[0]!, -1)));
  for (let i = 0; i < many; i++) {
    const r = distance(random(), most);
    const [a, b, c] = [2 * first(r) ** 2, outer(r), second(P, r)];
    let pick = random() * (a + b * b + 3 * c * c);
    let d: Vec;
    pick -= a;
    if (pick <= 0) d = aimed(random, 1, () => 1);
    else if (pick <= c * c) {
      sort[i] = UPRIGHT;
      d = aimed(random, 1, (v) => dot(v, up) ** 2);
    } else {
      sort[i] = BOUND;
      const to = bonds[Math.floor(random() * bonds.length)]!;
      const k = Math.sqrt(6) * c;
      d = aimed(random, (Math.abs(b) + Math.abs(k)) ** 2, (v) => (b + k * dot(v, to)) ** 2);
    }
    at.set([d[0] * r, d[1] * r, d[2] * r], i * 3);
  }
  return { at, sort };
}
