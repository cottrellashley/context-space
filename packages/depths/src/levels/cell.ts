import { seeded, TAU } from '@hkp/engine';
import {
  aboutX,
  aboutZ,
  add,
  after,
  ball,
  bead,
  GRAIN,
  Maker,
  type Piece,
  times,
  unit,
  type Vec,
} from '@hkp/solid';
import type { Level } from '../level.ts';
import { type Copy, capsule, many, towards } from './build.ts';

/** One unit is a hundredth of a millimetre. The kernel, with the point that the reader goes to, lies at one side. */
export const AXIS: Vec = [-0.62, -0.3, 1.6];
/** Where the middle of the kernel is, in these units. Its own level draws it. */
export const KERNEL: Vec = times([0.5, -0.35, -0.95], 0.1);
const WIDE = 1.05;
const LONG = 3.9;
const wall = capsule('depths/cell/wall', WIDE, LONG, 40, 44);
const lining = capsule('depths/cell/lining', WIDE * 0.955, LONG * 0.985, 36, 40);
const sac = capsule('depths/cell/sac', 0.5, 2.7, 36, 36);

/** Flat sacks on a pile, a little bent. */
const pile = (() => {
  const m = new Maker();
  for (let k = 0; k < 5; k++)
    m.tube(
      Array.from({ length: 13 }, (_, i) => {
        const u = i / 6 - 1;
        const end = Math.sqrt(Math.max(0.02, 1 - u ** 6));
        return {
          at: [u * (0.17 - 0.012 * k), k * 0.034 + 0.09 * u * u, 0] as Vec,
          tall: 0.011 * end,
          wide: 0.1 * end,
        };
      }),
      [0, 0, 1],
      12,
    );
  return m.shape('depths/cell/pile');
})();

export const cell: Level = {
  id: 'cell',
  name: 'A green cell',
  say: 'The green grains catch the light and make sugar with it. Most of the cell is a sac of water.',
  sure: 'drawn',
  unit: 1e-5,
  from: 70,
  to: 0.012,
  named: 4.6,
  words: [
    { name: 'Green grain', at: [-1.35, -0.66, 1.1], from: 5, to: 1.4 },
    { name: 'Sac of water', at: [-0.62, -0.3, 1.9], from: 5.5, to: 2.6 },
    { name: 'Kernel', at: [0.05, -0.36, 0.05], from: 3.2, to: 0.75 },
  ],
  begin(seed) {
    const random = seeded(seed + 11);
    const greens: Copy[] = [];
    const eats: Copy[] = [];
    const into = (r: number, a: number, z: number): Vec => add(AXIS, [Math.cos(a) * r, Math.sin(a) * r, z]);
    for (let tries = 0; greens.length < 46 && tries < 4000; tries++) {
      const a = random() * TAU;
      const z = (random() * 1.96 - 0.98) * (LONG - 0.35);
      const top = Math.max(0, Math.abs(z) - (LONG - WIDE)) / WIDE;
      const at = into(0.79 * Math.sqrt(Math.max(0.05, 1 - top * top)), a, z);
      // the way down to the kernel stays free
      if (at[2] > -0.5 && Math.hypot(at[0], at[1]) < 0.62) continue;
      if (greens.some((g) => Math.hypot(...add(g.at, at, -1)) < 0.5)) continue;
      greens.push({
        at,
        size: 0.27 + 0.05 * random(),
        spin: towards([Math.cos(a), Math.sin(a), Math.sign(z) * top * 1.4]),
      });
    }
    for (let tries = 0; eats.length < 26 && tries < 4000; tries++) {
      const at = into(0.62 + 0.2 * random(), random() * TAU, (random() * 2 - 1) * 2.9);
      if (at[2] > -0.35 && Math.hypot(at[0], at[1]) < 0.4) continue;
      if (greens.some((g) => Math.hypot(...add(g.at, at, -1)) < 0.33)) continue;
      eats.push({ at, size: 0.085, spin: towards(unit([random() - 0.5, random() - 0.5, random() - 0.5])) });
    }
    const [green, eat] = [many('depths/cell/greens', greens), many('depths/cell/eats', eats)];
    // what the cell is filled with streams round the sac
    const flow = Array.from({ length: 900 }, () => ({
      r: 0.55 + 0.42 * Math.sqrt(random()),
      a: random() * TAU,
      z: (random() * 2 - 1) * 3.2,
      s: random(),
    }));
    const grains = new Float32Array(flow.length * GRAIN);
    return ({ sec, tall }) => {
      const out: Piece[] = [
        {
          shape: wall,
          at: AXIS,
          wash: ['life', 'paper', 0.3],
          skin: 'glass',
          how: [0.62, 1, 0.035, 0],
          outline: 1.3,
        },
        {
          shape: lining,
          at: AXIS,
          wash: ['life', 'paper', 0.62],
          skin: 'glass',
          how: [0.66, 1, 0.035, 0],
          outline: 0.7,
        },
        // water is clear, so the sac opens to the eye like the walls round it, and its side to the kernel is in the light
        {
          shape: sac,
          at: add(AXIS, [-0.12, -0.06, 0.1]),
          wash: ['sea', 'paper', 0.5],
          skin: 'glass',
          how: [0.7, 1, 0.035, 0],
          lamp: [2.4, 0.7, 2.2],
          outline: 0.8,
        },
        {
          shape: ball,
          size: [1, 0.46, 1],
          turn: aboutX(Math.PI / 2),
          many: green,
          wash: ['life', 'ink', 0.1],
          skin: 'bands',
          how: [1, 0, 0, 0],
          fine: 0.3,
        },
        {
          shape: bead,
          size: [0.55, 0.55, 1.5],
          many: eat,
          wash: 'ochre',
          skin: 'bands',
          how: [0.8, 0, 0, 0],
          fine: 0.09,
          outline: 0.8,
        },
      ];
      if (tall < 7) {
        // folded sheets lie round the kernel, and piles of sacks near by
        out.push(
          ...[0.345, 0.385, 0.425].map(
            (r, i): Piece => ({
              shape: ball,
              at: KERNEL,
              size: [r, r * 0.97, r],
              wash: ['maths', 'paper', 0.25 + 0.15 * i],
              line: 'maths',
              skin: 'glass',
              how: [0.86 + 0.13 * i, 1, 0.035, 0],
              outline: 0.6,
            }),
          ),
          { shape: pile, at: [-0.16, 0.5, -0.32], turn: aboutZ(0.5), wash: 'warm', fine: 0.3, outline: 0.7 },
          {
            shape: pile,
            at: [-0.42, -0.72, -0.75],
            turn: after(aboutZ(2.4), aboutX(0.6)),
            wash: 'warm',
            fine: 0.3,
            outline: 0.7,
          },
        );
        flow.forEach((f, i) => {
          const a = f.a + sec * 0.05 * (0.6 + f.s);
          const z = ((f.z + 3.2 + sec * 0.06 * (f.s - 0.4)) % 6.4) - 3.2;
          const p = into(f.r, a, z);
          grains.set([...p, ...unit([-Math.sin(a), Math.cos(a), 0.4]), 0.012, 0.55], i * GRAIN);
        });
        out.push({ grains, count: flow.length, wash: 'ink', width: 1.2 });
      }
      return out;
    };
  },
};
