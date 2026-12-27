import { add, cross, times, unit, type Vec } from '@hkp/solid';
import crystals from '../data/crystals.json' with { type: 'json' };
import boxes from '../data/glass.json' with { type: 'json' };
import { roll } from '../levels/chance.ts';
import type { Kind } from '../levels/electrons.ts';
import type { Form } from './form.ts';

/** An atom, and where it is from the one that the reader goes to, in ångströms. */
export interface Placed {
  readonly kind: Kind;
  readonly at: Vec;
}
/** How atoms lie together in something. */
export interface Matter {
  /** What the reader goes to. */
  readonly kind: Kind;
  /** All atoms no further than that from it, and not above the face that is looked at. */
  round(far: number): readonly Placed[];
  /** The ways to those that it shares electrons with. */
  readonly bonds: readonly Vec[];
  /** How it is drawn when it does not lie still. */
  readonly form?: Form;
}

/** How far the middle of an atom is from where it touches one that it shares electrons with, in ångströms. */
const HOLDS: Partial<Readonly<Record<Kind, number>>> = {
  H: 0.31,
  C: 0.76,
  N: 0.71,
  O: 0.66,
  Al: 1.21,
  Si: 1.11,
  P: 1.07,
  S: 1.05,
};
/** The ways from an atom to those that it is bound to. A metal in a salt only lies among its neighbours. */
export function bound(kind: Kind, near: readonly Placed[]): readonly Vec[] {
  const own = HOLDS[kind];
  if (!own) return [];
  return near
    .filter((p) => {
      const far = Math.hypot(...p.at);
      return far > 0.1 && far < (own + (HOLDS[p.kind] ?? -9)) * 1.18;
    })
    .slice(0, 4)
    .map((p) => unit(p.at));
}

type Name = keyof typeof crystals;
type Axis = 'a' | 'b' | 'c';
export interface Cut {
  readonly crystal: Name;
  /** The sort of atom that the reader goes to, and which of them. */
  readonly into: Kind;
  readonly which?: number;
  /** Which of its axes comes towards the reader, and which goes up. */
  readonly out: Axis;
  readonly up: Axis;
  /** Some atoms of one sort are another in truth, such as iron for magnesium. */
  readonly swap?: readonly [from: Kind, to: Kind, share: number];
}

/** The neighbours of the reader's atom are there even above the cut, which is so high above it. */
const [BOND, CUT] = [2.25, 0.9];

/** The atoms no further than so far from the reader's own, and not above the cut. */
class Lot {
  readonly #far: number;
  readonly #above: number;
  readonly #all: (Placed & { readonly off: number })[] = [];
  constructor(far: number, above: number) {
    this.#far = far * far;
    this.#above = above;
  }
  holds(x: number, y: number, z: number): boolean {
    const off = x * x + y * y + z * z;
    return off <= this.#far && (z <= this.#above || off <= BOND * BOND);
  }
  put(kind: Kind, at: Vec): void {
    this.#all.push({ kind, at, off: at[0] * at[0] + at[1] * at[1] + at[2] * at[2] });
  }
  /** The nearest first. */
  sorted(): Placed[] {
    return this.#all.sort((p, q) => p.off - q.off);
  }
}

const cache = new Map<string, Matter>();
/** A crystal, cut open where the reader looks at it. */
export function crystal(cut: Cut): Matter {
  const key = JSON.stringify(cut);
  const held = cache.get(key);
  if (held) return held;
  const { cell, atoms } = crystals[cut.crystal];
  const [a, b, c, al, be, ga] = cell as [number, number, number, number, number, number];
  const [cosA, cosB, cosG, sinG] = [al, be, ga, ga].map((d, i) =>
    i < 3 ? Math.cos((d * Math.PI) / 180) : Math.sin((d * Math.PI) / 180),
  ) as [number, number, number, number];
  const y = (c * (cosA - cosB * cosG)) / sinG;
  const own: Record<Axis, Vec> = {
    a: [a, 0, 0],
    b: [b * cosG, b * sinG, 0],
    c: [c * cosB, y, Math.sqrt(c * c * (1 - cosB * cosB) - y * y)],
  };
  // turned so that one axis comes out of the page and another goes up it
  const Z = unit(own[cut.out]);
  const X = unit(cross(own[cut.up], Z));
  const Y = cross(Z, X);
  const turn = (v: Vec): Vec =>
    [X, Y, Z].map((w) => v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) as unknown as Vec;
  const [A, B, C] = [turn(own.a), turn(own.b), turn(own.c)];
  const at = (x: number, y: number, z: number): Vec => add(add(times(A, x), B, y), C, z);
  const list = atoms as unknown as (readonly [string, number, number, number, string?, number?])[];
  const first = list.filter((q) => q[0] === cut.into)[cut.which ?? 0]!;
  const here = at(first[1], first[2], first[3]);
  /** How many cells it is to a distance along each axis: a cell is as thick as it is between two of its faces. */
  const volume = Math.abs(A[0] * cross(B, C)[0] + A[1] * cross(B, C)[1] + A[2] * cross(B, C)[2]);
  const thick = [cross(B, C), cross(C, A), cross(A, B)].map((v) => volume / Math.hypot(...v));
  const fill = (far: number, above: number): Placed[] => {
    const lot = new Lot(far, above);
    const [ni, nj, nk] = thick.map((t) => Math.ceil(far / t) + 1) as [number, number, number];
    list.forEach((q, n) => {
      const kindAt = (i: number, j: number, k: number): Kind => {
        const kind = (q[4] && roll(i * 31 + j, k * 31 + n, 3) < q[5]! ? q[4] : q[0]) as Kind;
        const other = kind === cut.swap?.[0] && roll(i * 31 + j, k * 31 + n, 5) < cut.swap[2];
        return other ? cut.swap[1] : kind;
      };
      const own = add(at(q[1], q[2], q[3]), here, -1);
      for (let i = -ni; i <= ni; i++)
        for (let j = -nj; j <= nj; j++)
          for (let k = -nk; k <= nk; k++) {
            const x = own[0] + A[0] * i + B[0] * j + C[0] * k;
            const y = own[1] + A[1] * i + B[1] * j + C[1] * k;
            const z = own[2] + A[2] * i + B[2] * j + C[2] * k;
            if (lot.holds(x, y, z)) lot.put(kindAt(i, j, k), [x, y, z]);
          }
    });
    return [{ kind: cut.into, at: [0, 0, 0] }, ...lot.sorted().slice(1)];
  };
  const near = fill(BOND + 0.4, 9);
  const matter: Matter = {
    kind: cut.into,
    bonds: bound(cut.into, near),
    round: (far) => fill(far, CUT),
  };
  cache.set(key, matter);
  return matter;
}

/** A glass, or rock that is molten: atoms in a box that comes again on every side, with no order in it. */
export function glass(which: keyof typeof boxes): Matter {
  const { side } = boxes[which];
  const atoms = boxes[which].atoms as unknown as readonly (readonly [Kind, number, number, number])[];
  // a silicon in the middle, so that the box comes again as far off as can be
  const [, x, y, z] = atoms.find(
    ([k, ...at]) => k === 'Si' && at.every((v) => Math.abs(v / side - 0.5) < 0.22),
  )!;
  const fill = (far: number, above: number): Placed[] => {
    const lot = new Lot(far, above);
    const n = Math.ceil(far / side);
    for (const [kind, a, b, c] of atoms)
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++)
          for (let k = -n; k <= n; k++) {
            const [X, Y, Z] = [a - x + i * side, b - y + j * side, c - z + k * side];
            if (lot.holds(X, Y, Z)) lot.put(kind, [X, Y, Z]);
          }
    return lot.sorted();
  };
  return { kind: 'Si', bonds: bound('Si', fill(BOND + 0.4, 9)), round: (far) => fill(far, CUT) };
}
