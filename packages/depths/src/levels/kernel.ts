import { seeded, TAU } from '@hkp/engine';
import {
  add,
  ball,
  GRAIN,
  long,
  Maker,
  type Piece,
  times,
  turned,
  unit,
  type Vec,
  type Wash,
} from '@hkp/solid';
import type { Level } from '../level.ts';
import { type Copy, many, towards } from './build.ts';
import { KERNEL } from './cell.ts';

/** One unit is a thousandth of a millimetre. */
const MIDDLE = times(KERNEL, 10);
const R = 2.85;
const STEP = 0.075;
/** Each long thread keeps to a part of the kernel of its own. */
const COLOURS: readonly Wash[] = ['mind', 'hot', 'maths', 'ochre', 'life', 'sea'];

const ring = new Maker()
  .skin(
    (i, j) => {
      const a = (i / 6) * TAU;
      const b = (j / 14) * TAU;
      const r = 1 + 0.42 * Math.cos(a);
      return [Math.cos(b) * r, Math.sin(b) * r, -0.42 * Math.sin(a)];
    },
    6,
    14,
    (i, j) => [i * 0.6, j * 0.3],
  )
  .shape('depths/kernel/ring');
const lump = new Maker()
  .skin(
    (i, j) => {
      const a = (i / 26) * Math.PI;
      const b = (j / 32) * TAU;
      const n: Vec = [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
      return times(
        n,
        1 + 0.07 * Math.sin(n[0] * 7 + 1) * Math.sin(n[1] * 6) + 0.05 * Math.sin(n[2] * 11 + n[0] * 5),
      );
    },
    26,
    32,
    (i, j) => [(i / 26) * 3, (j / 32) * 3.6],
  )
  .shape('depths/kernel/lump');

interface Thread {
  readonly grains: Float32Array;
  readonly count: number;
  readonly wash: Wash;
}
/** The way that each thread takes. The first goes through 0, along x. */
export function threadsOf(seed: number): readonly Thread[] {
  const random = seeded(seed + 21);
  return COLOURS.map((wash, k) => {
    const n = 860;
    const g = new Float32Array(n * GRAIN);
    const a = (k / COLOURS.length) * TAU + 0.5;
    const home: Vec = k
      ? add(MIDDLE, [Math.cos(a) * 1.35, Math.sin(a) * 1.35, k % 2 ? 0.75 : -0.6])
      : [0, 0, 0];
    let p: Vec = k ? home : [-STEP / 2, 0, 0];
    let d: Vec = [1, 0, 0];
    let first = [p, d] as const;
    for (let i = 0; i < n; i++) {
      // the first thread goes both ways from the point that the reader goes to
      if (!k && i === n / 2) [p, d] = [add(first[0], first[1], -STEP), times(first[1], -1)];
      const q = add(p, d, STEP);
      g.set([...times(add(p, q), 0.5), ...d, STEP / 2, 0.8], i * GRAIN);
      p = q;
      const free: Vec = [random() - 0.5, random() - 0.5, random() - 0.5];
      const out = add(p, home, -1);
      const far = Math.max(0, long(out) - 0.75);
      const wide = Math.max(0, long(add(p, MIDDLE, -1)) - R * 0.9);
      d = unit(add(add(add(d, free, 1.25), out, -0.5 * far), add(p, MIDDLE, -1), -2 * wide));
      if (!i)
        first = [
          [-STEP / 2, 0, 0],
          [1, 0, 0],
        ];
    }
    return { grains: g, count: n, wash };
  });
}

export const kernel: Level = {
  id: 'kernel',
  name: 'The kernel of the cell',
  say: 'The plan of the whole tree is kept here, on threads far longer than the cell.',
  sure: 'drawn',
  unit: 1e-6,
  from: 90,
  to: 0.012,
  named: 6.4,
  words: [
    { name: 'Pores', at: [-1.7, 1.5, 0.4], from: 7.5, to: 3.4 },
    { name: 'Threads', at: [-0.5, 0.5, 0.2], from: 4.4, to: 1.1 },
  ],
  begin(seed) {
    const threads = threadsOf(seed);
    const pores = Array.from({ length: 210 }, (_, i): Vec => {
      const y = 1 - ((i + 0.5) * 2) / 210;
      const r = Math.sqrt(1 - y * y);
      return [Math.cos(i * 2.39996) * r, y, Math.sin(i * 2.39996) * r];
    });
    const copies = pores.map((n): Copy => ({ at: add(MIDDLE, n, R), size: 0.062, spin: towards(n) }));
    const data = many('depths/kernel/pores', copies);
    let version = 0;
    return ({ px, turn, tall }) => {
      // the part of the wall that is cut open has no pores
      const open: Copy[] = [];
      if (tall < 14)
        pores.forEach((n, i) => {
          if (turned(turn, n)[2] < 0.42) open.push(copies[i]!);
        });
      const out: Piece[] = [
        {
          shape: ball,
          at: MIDDLE,
          size: R,
          wash: ['mind', 'paper', 0.25],
          line: 'mind',
          skin: 'glass',
          how: [0.55, 1, 0.035, 0],
          outline: 1.2,
        },
        {
          shape: ball,
          at: MIDDLE,
          size: R * 0.965,
          wash: ['mind', 'paper', 0.5],
          line: 'mind',
          skin: 'glass',
          how: [0.6, 1, 0.035, 0],
          outline: 0.6,
        },
        {
          shape: lump,
          at: add(MIDDLE, [1.05, -0.75, -0.75]),
          size: 0.78,
          wash: ['mind', 'ink', 0.3],
          line: 'mind',
        },
      ];
      if (open.length) {
        const now = many(data.key, open, ++version);
        out.push({
          shape: ring,
          many: now,
          wash: ['mind', 'ink', 0.15],
          line: 'mind',
          fine: 0.06,
          outline: 0.7,
        });
      }
      if (tall < 40)
        for (const t of threads) out.push({ ...t, width: Math.min(9, Math.max(1.1, 0.028 * px)) });
      return out;
    };
  },
};
