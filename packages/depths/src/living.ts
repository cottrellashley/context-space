import { bodies } from './forms/bodies.ts';
import { type Form, oneOf } from './forms/form.ts';
import { hairs, hide } from './forms/hide.ts';
import { shingles } from './forms/shingles.ts';
import { beads } from './levels/beads.ts';
import { atoms, atomsRound, BONDS, dna } from './levels/dna.ts';
import { kernel } from './levels/kernel.ts';
import type { Drawn } from './looks.ts';

/** Skin is every shade from very dark to very pale. One person has the same one all the way down. */
type Hue = `#${string}`;
const SHADES = [
  '#3b2418',
  '#5a3825',
  '#7a4e33',
  '#966341',
  '#b07d57',
  '#c99a74',
  '#dcb595',
  '#ecd0b8',
] as const;
const person = (form: (shade: Hue, paler: number) => Form): Form =>
  oneOf(SHADES, (shade, n) => form(shade, n / (SHADES.length - 1)));
const MAMMAL = ['#8b7468', '#5b4b45', '#c09a88'] as const;
const FROG = ['#6b7a3a', '#8b8f52', '#5a4a30'] as const;
const SOFT = ['#a89482', '#8a7a70'] as const;
/** The living part of a skin is nearly clear. */
const CLEAR = 0.5;

/** Flakes that were cells once and now only keep the water in. */
const dead = (tint: Hue, loose: number, tip = 0.07): Form =>
  shingles({
    tints: [
      [[tint, 'paper', 0.22], 0.5],
      [[tint, 'paper', 0.34], 0.3],
      [[tint, 'paper', 0.1], 0.2],
    ],
    edge: 'six',
    step: [0.97, 0.8],
    tip,
    dome: 0.03,
    loose,
    high: 0.4,
  });
/** A living cell of a skin, with its kernel in it, and grains of pigment that lie like a cap over that. */
const cells = (tint: Hue, pigment: number, size: number): Form =>
  bodies({
    wash: [tint, 'paper', CLEAR],
    inner: [tint, 'paper', CLEAR + 0.25],
    wall: 0.045,
    kernel: { size, wash: 'mind' },
    holds: [
      {
        many: Math.round(8 + 44 * pigment),
        size: 0.018 + 0.016 * pigment,
        long: 1.7,
        wash: '#2a1a12',
        cap: true,
      },
      { many: 34, size: 0.03, long: 2.6, wash: ['hot', 'paper', 0.35] },
      { many: 40, size: 0.011, long: 1, wash: ['sea', 'paper', 0.3] },
    ],
  });

/** Inside the kernel of a cell it is the same in all that lives: threads on beads, the ladder, its letters. */
const threads: Readonly<Record<string, Drawn>> = {
  'human-nucleus': { hand: [kernel] },
  'animal-nucleus': { hand: [kernel] },
  'chromatin-fibre': { hand: [beads] },
  dna: { hand: [dna] },
  'dna-base': {
    hand: [atoms],
    atom: {
      kind: 'C',
      bonds: BONDS,
      others: (seed) => {
        const all = atomsRound(seed).map(({ at }) => at);
        return () => all;
      },
    },
  },
};

const FURROWS = 4.5e-4;
export const living: Readonly<Record<string, Drawn>> = {
  ...threads,
  'skin-human': [
    {
      ...{ across: 2.8e-3, from: 90, to: 0.9 },
      form: person((shade) =>
        hide({ wash: shade, deep: 0.05, wide: 0.22, dome: 0.05, loose: 0.8, soft: true, high: -0.04 }),
      ),
    },
    {
      ...{ across: FURROWS, from: 500, to: 1.1 },
      form: person((shade, paler) =>
        hairs({
          wash: ['#241813', '#8a6a48', 0.65 * paler],
          ...{ thick: 0.1, long: 12, every: 9, pore: [shade, 'ink', 0.45] },
        }),
      ),
    },
  ],
  'skin-field': [
    {
      ...{ across: FURROWS, from: 45, to: 'next' },
      form: person((shade) => hide({ wash: shade, deep: 0.15, wide: 0.14, dome: 0.12, high: 0.045 })),
    },
  ],
  epidermis: [{ across: 3.6e-5, from: 26, to: 'next', form: person((shade) => dead(shade, 0.35)) }],
  'skin-cell': [{ from: 14, form: person((shade, paler) => cells(shade, 1 - paler, 0.26)) }],
  'skin-mammal': [
    {
      ...{ across: 6e-3, from: 60, to: 0.7 },
      form: oneOf(MAMMAL, (wash) =>
        hide({ wash, deep: 0.16, wide: 0.3, dome: 0.1, loose: 0.9, soft: true, high: -0.04 }),
      ),
    },
    {
      ...{ across: 7e-4, from: 300, to: 0.8 },
      form: oneOf(MAMMAL, () =>
        hairs({ wash: '#3d2f28', thick: 0.1, long: 9, every: 5, pore: ['#5b4b45', 'ink', 0.4] }),
      ),
    },
    {
      ...{ across: 7e-4, from: 40, to: 'next' },
      form: oneOf(MAMMAL, (wash) =>
        hide({ wash, deep: 0.2, wide: 0.2, dome: 0.22, loose: 0.75, halves: 0.25, high: 0.03 }),
      ),
    },
  ],
  'mammal-epidermis': [
    { across: 3.4e-5, from: 26, to: 'next', form: oneOf(MAMMAL, (tint) => dead(tint, 0.5, 0.1)) },
  ],
  'skin-frog': [
    {
      ...{ across: 1.3e-3, from: 60, to: 'next' },
      form: oneOf(FROG, (wash) =>
        hide({ wash, deep: 0.14, wide: 0.3, dome: 0.34, loose: 0.95, halves: 0.5, high: 0.02 }),
      ),
    },
  ],
  'frog-epidermis': [
    { across: 2.6e-5, from: 40, to: 'next', form: oneOf(FROG, (tint) => dead(tint, 0.08, 0.012)) },
  ],
  'skin-soft': [
    {
      ...{ across: 9e-4, from: 60, to: 'next' },
      form: oneOf(SOFT, (wash) =>
        hide({ wash, deep: 0.04, wide: 0.3, dome: 0.08, loose: 0.9, soft: true, high: 0.02 }),
      ),
    },
  ],
  'animal-skin-cell': [{ from: 28, form: oneOf(SOFT, (tint) => cells(tint, 0.35, 0.23)) }],
};
