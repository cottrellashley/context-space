import { seeded } from '@hkp/engine';
import { add, ball, bead, Maker, type Piece, type Tint, times, unit, type Vec } from '@hkp/solid';
import type { Level } from '../level.ts';
import { type Copy, frame, many, pip, tubeOf } from './build.ts';
import { grows } from './chance.ts';

/**
 * The atoms of the four bases where they lie flat in a pair, in ångströms, as agreed by Olson and others in 2001. The
 * sugar and the phosphate are set by the usual lengths of their bonds, and are only about right.
 */
type Atom = readonly [kind: 'C' | 'N' | 'O' | 'P', x: number, y: number, z?: number];
const BASES: Readonly<Record<'A' | 'T' | 'G' | 'C', readonly Atom[]>> = {
  A: [
    ['N', -1.291, 4.498],
    ['C', 0.024, 4.897],
    ['N', 0.877, 3.902],
    ['C', 0.071, 2.771],
    ['C', 0.369, 1.398],
    ['N', 1.611, 0.909],
    ['N', -0.668, 0.532],
    ['C', -1.912, 1.023],
    ['N', -2.32, 2.29],
    ['C', -1.267, 3.124],
  ],
  T: [
    ['N', -1.284, 4.5],
    ['C', -1.462, 3.135],
    ['O', -2.562, 2.608],
    ['N', -0.298, 2.407],
    ['C', 0.994, 2.897],
    ['O', 1.944, 2.119],
    ['C', 1.106, 4.338],
    ['C', 2.466, 4.961],
    ['C', -0.024, 5.057],
  ],
  G: [
    ['N', -1.289, 4.551],
    ['C', 0.023, 4.962],
    ['N', 0.87, 3.969],
    ['C', 0.071, 2.833],
    ['C', 0.424, 1.46],
    ['O', 1.554, 0.955],
    ['N', -0.7, 0.641],
    ['C', -1.999, 1.087],
    ['N', -2.949, 0.139],
    ['N', -2.342, 2.364],
    ['C', -1.265, 3.177],
  ],
  C: [
    ['N', -1.285, 4.542],
    ['C', -1.472, 3.158],
    ['O', -2.628, 2.709],
    ['N', -0.391, 2.344],
    ['C', 0.837, 2.868],
    ['N', 1.875, 2.027],
    ['C', 1.056, 4.275],
    ['C', -0.023, 5.068],
  ],
};
const EDGE: readonly Atom[] = [
  ['C', -2.48, 5.38, 0],
  ['C', -3.7, 5.8, 0.75],
  ['C', -4.0, 7.2, 0],
  ['O', -5.2, 7.6, -0.2],
  ['C', -3.3, 7.8, -1.2],
  ['O', -2.7, 6.5, -0.95],
  ['C', -2.3, 8.7, -0.5],
  ['O', -1.4, 9.6, -1.2],
  ['P', -0.1, 9.4, -2.1],
  ['O', 0.3, 10.4, -3.1],
  ['O', 1.2, 9.3, -1.5],
];
const RISE = 3.38;
const TURN = (34.3 * Math.PI) / 180;
const PAIRS = 30;
const MATE = { A: 'T', T: 'A', G: 'C', C: 'G' } as const;
const COLOUR: Readonly<Record<'A' | 'T' | 'G' | 'C', Tint>> = { A: 'life', T: 'warm', G: 'maths', C: 'hot' };

/** A place in a pair, on the axis of the helix, which runs along x. */
const placed = (pair: number, strand: 0 | 1, [x, y, z]: Vec): Vec => {
  const [v, w] = strand ? [-y, -z] : [y, z];
  const [c, s] = [Math.cos(pair * TURN), Math.sin(pair * TURN)];
  return [w + pair * RISE, x * c - v * s, x * s + v * c];
};
/** The reader goes to a carbon in the pair in the middle. In ångströms from the axis. */
export const FOCUS: Vec = placed(0, 0, [BASES.G[3]![1], BASES.G[3]![2], 0]);

const orderOf = (seed: number): (keyof typeof BASES)[] => {
  const random = seeded(seed + 41);
  return Array.from({ length: PAIRS * 2 + 1 }, (_, i) =>
    i === PAIRS ? 'G' : 'ATGC'[Math.floor(random() * 4)],
  ) as (keyof typeof BASES)[];
};
const slab = new Maker().block([0, 0, 0], [1, 1, 1]).shape('depths/dna/slab');

export const dna: Level = {
  id: 'dna',
  name: 'DNA',
  say: 'Two strands, joined by pairs of letters. Three letters name one part of a protein.',
  sure: 'measured',
  unit: 1e-9,
  from: 140,
  to: 0.95,
  named: 9,
  words: [
    { name: 'Strand', at: [1.7, 0.95, 0.1], from: 9, to: 3.6 },
    { name: 'A pair of letters', at: [0.2, -0.35, 0.2], from: 5.5, to: 2.1 },
  ],
  begin(seed) {
    const order = orderOf(seed);
    const o = times(FOCUS, -0.1);
    const strand = (s: 0 | 1): Vec[] =>
      Array.from({ length: PAIRS * 8 + 1 }, (_, i) =>
        add(o, placed(i / 4 - PAIRS, s, [-1.4, 9.0, -1.2]), 0.1),
      );
    const strands = [
      tubeOf('depths/dna/one', strand(0), 0.15, 10),
      tubeOf('depths/dna/two', strand(1), 0.15, 10),
    ];
    const rungs: Record<string, Copy[]> = { A: [], T: [], G: [], C: [] };
    order.forEach((base, i) => {
      const pair = i - PAIRS;
      for (const s of [0, 1] as const) {
        const letter = s ? MATE[base] : base;
        const long = letter === 'A' || letter === 'G' ? 1 : 0.86;
        const at = add(o, placed(pair, s, [-0.4, 3.6 - 0.6 * (1 - long), 0]), 0.1);
        const across = add(placed(pair, s, [0, 1, 0]), placed(pair, s, [0, 0, 0]), -1);
        const flat: Vec = [1, 0, 0];
        const third: Vec = [0, across[2], -across[1]];
        rungs[letter]!.push({ at, size: long, spin: frame(flat, across, times(third, -1)) });
      }
    });
    const pieces: Piece[] = [
      { shape: strands[0]!, wash: 'mind', line: 'mind', fine: 0.03 },
      { shape: strands[1]!, wash: ['mind', 'paper', 0.4], line: 'mind', fine: 0.03 },
      ...(Object.keys(rungs) as (keyof typeof BASES)[]).map(
        (k): Piece => ({
          shape: slab,
          size: [0.06, 0.33, 0.2],
          many: many(`depths/dna/${k}`, rungs[k]!),
          wash: COLOUR[k],
          outline: 0.8,
        }),
      ),
    ];
    return () => pieces;
  },
};

/** The ways from that carbon to the three atoms that it is bound to. */
export const BONDS: readonly Vec[] = BASES.G.map(([, x, y]) => add(placed(0, 0, [x, y, 0]), FOCUS, -1))
  .filter((v) => Math.hypot(...v) > 0.1 && Math.hypot(...v) < 1.6)
  .map(unit);

/** All the other atoms, as they lie round that carbon, in ångströms. */
export function atomsRound(seed: number): { readonly kind: Atom[0]; readonly at: Vec }[] {
  const order = orderOf(seed);
  const all: { kind: Atom[0]; at: Vec }[] = [];
  for (let pair = -9; pair <= 9; pair++)
    for (const s of [0, 1] as const) {
      const base = order[pair + PAIRS]!;
      for (const [kind, x, y, z = 0] of [...BASES[s ? MATE[base] : base], ...EDGE]) {
        const at = add(placed(pair, s, [x, y, z]), FOCUS, -1);
        if (Math.hypot(...at) > 0.01) all.push({ kind, at });
      }
    }
  return all;
}

const SIZE = { C: 0.77, N: 0.72, O: 0.7, P: 1.0 } as const;
const LOOK: Readonly<Record<Atom[0], Tint>> = { C: ['paper', 'ink', 0.32], N: 'sea', O: 'hot', P: 'warm' };

export const atoms: Level = {
  id: 'atoms',
  name: 'Atoms',
  say: 'Carbon, nitrogen, oxygen and phosphorus, held by the electrons they share. The hydrogen is left out.',
  sure: 'measured',
  unit: 1e-10,
  from: 60,
  to: 3.2,
  named: 17,
  words: [{ name: 'Carbon', at: [0, 0, 0.6], from: 11, to: 5 }],
  begin(seed) {
    const all: Record<Atom[0], Copy[]> = { C: [], N: [], O: [], P: [] };
    for (const { kind, at } of atomsRound(seed)) all[kind].push({ at, size: SIZE[kind] });
    const near = (c: Copy): number => Math.hypot(...c.at);
    const sets = (Object.keys(all) as Atom[0][]).map((kind) => {
      all[kind].sort((a, b) => near(a) - near(b));
      return { kind, far: all[kind].map(near), many: many(`depths/atoms/${kind}`, all[kind]) };
    });
    return ({ tall }) => {
      const reach = Math.max(6, tall * 1.6);
      // from close by they open like shells, until only the clouds of their electrons are left
      const how = [grows(13, 4.6, tall) * 2, 1, 0, 0] as const;
      if (how[0] > 1.99) return [];
      const skin = how[0] ? 'glass' : 'plain';
      return [
        ...sets.map((s): Piece => {
          const beyond = s.far.findIndex((r) => r > reach);
          return {
            ...{ shape: tall < 14 ? bead : pip, wash: LOOK[s.kind], fine: 0.75, skin, how },
            many: { ...s.many, count: beyond < 0 ? s.many.count : beyond },
          };
        }),
        { shape: ball, size: SIZE.C, wash: LOOK.C, skin, how },
      ];
    };
  },
};
