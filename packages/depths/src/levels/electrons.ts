import { add, cross, dot, times, unit, type Vec } from '@hkp/solid';

/**
 * The electrons of an atom, as quantum mechanics has them. Lengths are in Bohr radii. Each shell is one wave that falls off
 * with the distance, and how fast it does so is from Clementi and Raimondi, Journal of Chemical Physics 38, 2686 (1963), and
 * 47, 1300 (1967).
 */
export const BOHR = 0.529177210544;

/** Which wave, how strongly it feels the nucleus, and how many electrons have it. */
type Shell = readonly [n: number, l: 0 | 1 | 2, pull: number, count: number];
/** An atom that is bound as a salt has given its outer electrons away, or taken one. */
const SHELLS = {
  H: [[1, 0, 1, 1]],
  C: [
    [1, 0, 5.6727, 2],
    [2, 0, 3.2166, 2],
    [2, 1, 3.1358, 2],
  ],
  N: [
    [1, 0, 6.6651, 2],
    [2, 0, 3.8474, 2],
    [2, 1, 3.834, 3],
  ],
  O: [
    [1, 0, 7.6579, 2],
    [2, 0, 4.4916, 2],
    [2, 1, 4.4532, 4],
  ],
  Na: [
    [1, 0, 10.6259, 2],
    [2, 0, 6.5714, 2],
    [2, 1, 6.8018, 6],
  ],
  Mg: [
    [1, 0, 11.6089, 2],
    [2, 0, 7.392, 2],
    [2, 1, 7.8258, 6],
  ],
  Al: [
    [1, 0, 12.591, 2],
    [2, 0, 8.2136, 2],
    [2, 1, 8.9634, 6],
    [3, 0, 4.1172, 2],
    [3, 1, 4.0656, 1],
  ],
  Si: [
    [1, 0, 13.5745, 2],
    [2, 0, 9.02, 2],
    [2, 1, 9.945, 6],
    [3, 0, 4.9032, 2],
    [3, 1, 4.2852, 2],
  ],
  P: [
    [1, 0, 14.5578, 2],
    [2, 0, 9.825, 2],
    [2, 1, 10.9612, 6],
    [3, 0, 5.6418, 2],
    [3, 1, 4.8864, 3],
  ],
  S: [
    [1, 0, 15.5409, 2],
    [2, 0, 10.6288, 2],
    [2, 1, 11.977, 6],
    [3, 0, 6.3669, 2],
    [3, 1, 5.4819, 4],
  ],
  Cl: [
    [1, 0, 16.5239, 2],
    [2, 0, 11.4304, 2],
    [2, 1, 12.9932, 6],
    [3, 0, 7.0683, 2],
    [3, 1, 6.1161, 6],
  ],
  K: [
    [1, 0, 18.4895, 2],
    [2, 0, 13.0062, 2],
    [2, 1, 15.0268, 6],
    [3, 0, 8.6802, 2],
    [3, 1, 7.7258, 6],
  ],
  Ca: [
    [1, 0, 19.473, 2],
    [2, 0, 13.7764, 2],
    [2, 1, 16.0414, 6],
    [3, 0, 9.6015, 2],
    [3, 1, 8.6583, 6],
  ],
  Fe: [
    [1, 0, 25.381, 2],
    [2, 0, 18.5995, 2],
    [2, 1, 22.0889, 6],
    [3, 0, 13.6757, 2],
    [3, 1, 12.7777, 6],
    [3, 2, 11.18, 5],
  ],
} as const satisfies Record<string, readonly Shell[]>;
export type Kind = keyof typeof SHELLS;

const factorial = (n: number): number => (n < 2 ? 1 : n * factorial(n - 1));
const norm = (n: number, z: number): number => (2 * z) ** (n + 0.5) / Math.sqrt(factorial(2 * n));
/** The wave of each shell against the distance. What it has of one further in is taken out, as no two can be the same. */
function wavesOf(shells: readonly Shell[]): ((r: number) => number)[] {
  const parts = shells.map(([n, , pull]) => ({ n, z: pull / n, k: norm(n, pull / n) }));
  const shared = (a: (typeof parts)[number], b: (typeof parts)[number]): number =>
    (a.k * b.k * factorial(a.n + b.n)) / (a.z + b.z) ** (a.n + b.n + 1);
  const made: number[][] = [];
  shells.forEach(([, l], i) => {
    const own: number[] = parts.map((_, k) => (k === i ? 1 : 0));
    made.forEach((other, j) => {
      if (shells[j]![1] !== l) return;
      let same = 0;
      other.forEach((c, k) => {
        if (c) same += c * shared(parts[i]!, parts[k]!);
      });
      other.forEach((c, k) => {
        own[k] = own[k]! - same * c;
      });
    });
    let whole = 0;
    own.forEach((a, k) => {
      own.forEach((b, m) => {
        if (a && b) whole += a * b * shared(parts[k]!, parts[m]!);
      });
    });
    made.push(own.map((c) => c / Math.sqrt(whole)));
  });
  return made.map((own) => {
    const terms = own.flatMap((c, k) => (c ? [{ ...parts[k]!, c: c * parts[k]!.k }] : []));
    return (r) => terms.reduce((sum, t) => sum + t.c * r ** (t.n - 1) * Math.exp(-t.z * r), 0);
  });
}

/** The sorts of electrons: closest in, in the shells between, those that hold a neighbour, and those that hold none. */
export const [CORE, BOUND, UPRIGHT, BETWEEN] = [0, 1, 2, 3] as const;
/** Places where an electron may be found, three numbers for each, and which sort it is. */
export interface Places {
  readonly at: Float32Array;
  readonly sort: Uint8Array;
}
export interface Electrons {
  readonly count: number;
  /** How many of them are within a distance on average. */
  inside(r: number): number;
  /** Places where one may be found, as likely as it is to be found there, no further than `most` from the nucleus. */
  places(most: number, many: number, random: () => number): Places;
}

/** The table of how many lie within a distance goes in steps that grow with it. */
const [STEPS, NEAR, FAR] = [900, 1e-5, 14];
const radius = (i: number): number => NEAR * (FAR / NEAR) ** (i / STEPS);
const RADII = Float64Array.from({ length: STEPS + 1 }, (_, i) => radius(i));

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

/** The electrons of an atom that is bound to others in these directions. Without any it is the same all round. */
export function electronsOf(kind: Kind, bonds: readonly Vec[] = []): Electrons {
  const shells: readonly Shell[] = SHELLS[kind];
  const waves = wavesOf(shells);
  const last = Math.max(...shells.map(([n]) => n));
  const s = shells.findIndex(([n, l]) => n === last && l === 0);
  const p = shells.findIndex(([n, l]) => n === last && l === 1);
  const free = bonds.length > 1 && p >= 0 ? shells[s]![3] + shells[p]![3] : 0;
  const flat = bonds.length === 3 && kind === 'C';
  // three neighbours lie in one plane and leave one electron across it. Otherwise there are four ways out, to the corners of a pyramid
  const up: Vec = flat
    ? unit(cross(add(bonds[1]!, bonds[0]!, -1), add(bonds[2]!, bonds[0]!, -1)))
    : [0, 1, 0];
  const ways: { to: Vec; much: number; sort: number }[] = bonds.map((to) => ({ to, much: 1, sort: BOUND }));
  if (free && !flat) {
    const lone = lonely(bonds);
    const each = lone.length ? (free - bonds.length) / lone.length : 0;
    if (!lone.length) for (const w of ways) w.much = free / ways.length;
    for (const to of lone) ways.push({ to, much: each, sort: UPRIGHT });
  }
  const [mix, k] = flat ? [1 / 3, Math.sqrt(6)] : [1 / 4, 3];
  const closed = shells.flatMap(([n, l, , count], i) => {
    const outer = free && (i === s || i === p);
    return outer || !count
      ? []
      : [{ wave: waves[i]!, count, sort: n === 1 ? CORE : n === last && l !== 1 ? BOUND : BETWEEN }];
  });
  const out = flat ? 3 : free;
  const parts = (r: number): { closed: number[]; out: number; across: number; a: number; b: number } => {
    const [a, b] = free ? [waves[s]!(r), waves[p]!(r)] : [0, 0];
    return {
      closed: closed.map((c) => c.count * c.wave(r) ** 2),
      out: out * mix * (a * a + ((k * k) / 3) * b * b),
      across: flat ? b * b : 0,
      a,
      b,
    };
  };
  const shell = (r: number): number => {
    const q = parts(r);
    return r * r * (q.closed.reduce((x, y) => x + y, 0) + q.out + q.across);
  };
  const within = new Float64Array(STEPS + 1);
  for (let i = 1; i <= STEPS; i++) {
    const [a, b] = [RADII[i - 1]!, RADII[i]!];
    within[i] = within[i - 1]! + ((shell(a) + 4 * shell((a + b) / 2) + shell(b)) * (b - a)) / 6;
  }
  const inside = (r: number): number => {
    const i = (Math.log(r / NEAR) / Math.log(FAR / NEAR)) * STEPS;
    if (i <= 0) return (shell(NEAR) * r ** 3) / (3 * NEAR ** 2);
    if (i >= STEPS) return within[STEPS]!;
    const n = Math.floor(i);
    return within[n]! + (within[n + 1]! - within[n]!) * (i - n);
  };
  /** The step of the table by which so many of them are within it. */
  const stepTo = (want: number): number => {
    let [a, b] = [0, STEPS];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (within[m]! < want) a = m;
      else b = m;
    }
    return a;
  };
  const total = ways.reduce((sum, w) => sum + w.much, 0);
  // how much there is of each sort, at every step of the table
  const known = Array.from(RADII, (r) => {
    const q = parts(r);
    return { ...q, all: q.closed.reduce((x, y) => x + y, 0) + q.out + q.across };
  });
  return {
    count: shells.reduce((sum, [, , , c]) => sum + c, 0),
    inside,
    places(most, many, random) {
      const at = new Float32Array(many * 3);
      const sort = new Uint8Array(many);
      const whole = inside(most);
      for (let i = 0; i < many; i++) {
        const share = random();
        const want = share * whole;
        const step = stepTo(want);
        const u = (want - within[step]!) / (within[step + 1]! - within[step]! || 1);
        const r = step ? RADII[step]! + (RADII[step + 1]! - RADII[step]!) * u : NEAR * Math.cbrt(share);
        const q = known[step + (u > 0.5 ? 1 : 0)]!;
        let pick = random() * q.all;
        let d: Vec | undefined;
        for (let c = 0; c < closed.length && !d; c++) {
          pick -= q.closed[c]!;
          if (pick > 0) continue;
          sort[i] = closed[c]!.sort;
          d = aimed(random, 1, () => 1);
        }
        if (!d && pick <= q.across) {
          sort[i] = UPRIGHT;
          d = aimed(random, 1, (v) => dot(v, up) ** 2);
        }
        if (!d) {
          let which = random() * total;
          const w = ways.find((x) => {
            which -= x.much;
            return which <= 0;
          })!;
          sort[i] = w.sort;
          d = aimed(
            random,
            (Math.abs(q.a) + k * Math.abs(q.b)) ** 2,
            (v) => (q.a + k * q.b * dot(v, w.to)) ** 2,
          );
        }
        at[i * 3] = d[0] * r;
        at[i * 3 + 1] = d[1] * r;
        at[i * 3 + 2] = d[2] * r;
      }
      return { at, sort };
    },
  };
}

/** The ways out of a pyramid with four corners that no neighbour is on. */
export function lonely(bonds: readonly Vec[]): Vec[] {
  if (bonds.length === 3) return [unit(times(add(add(bonds[0]!, bonds[1]!), bonds[2]!), -1))];
  if (bonds.length !== 2) return [];
  const back = unit(times(add(bonds[0]!, bonds[1]!), -1));
  const side = unit(cross(bonds[0]!, bonds[1]!));
  return [unit(add(times(back, 0.577), side, 0.816)), unit(add(times(back, 0.577), side, -0.816))];
}
