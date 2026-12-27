import { bands } from './forms/bands.ts';
import { combs } from './forms/combs.ts';
import { type Form, type Hue, oneOf, together } from './forms/form.ts';
import { hairs, hide } from './forms/hide.ts';
import { ledges } from './forms/ledges.ts';
import { coils, sheets, sugars, threes } from './forms/molecules.ts';
import { shingles } from './forms/shingles.ts';
import { plain, strewn } from './forms/strewn.ts';
import { type Threads, threads } from './forms/threads.ts';
import type { Drawn } from './looks.ts';
import { fibres } from './timber.ts';

/** One animal has the same coat on every level. From dark to pale: what is under it, the locks, a hair. */
const COATS: readonly (readonly [under: Hue, lock: Hue, hair: Hue])[] = [
  ['#5a4634', '#7a5c40', '#8d6c4b'],
  ['#8b7458', '#a38560', '#b8996f'],
  ['#3a2d23', '#4c3828', '#664c37'],
  ['#7d7468', '#968c7e', '#aaa091'],
];
const coat = (form: (under: Hue, lock: Hue, hair: Hue) => Form): Form =>
  oneOf(COATS, ([under, lock, hair]) => form(under, lock, hair));
const REPTILE: readonly (readonly [Hue, Hue])[] = [
  ['#6f6a48', '#8f8a62'],
  ['#5c5a3e', '#474530'],
  ['#8a7b58', '#6f6a48'],
];
const INSECT: readonly Hue[] = ['#4a3423', '#5e4426', '#33322f'];
/** The shaft, its branches from pale to dark, and the vane that they make in the middle. */
const FEATHERS = [['#d8cdb9', '#a3968a', '#8a7d6e', '#6f6458', '#5a5047']] as const;
const FISH = [['#aab4b5', '#c3c9c8', '#dcded6']] as const;
const CLOTH: readonly (readonly [Hue, Hue])[] = [
  ['#8b8376', '#b3a993'],
  ['#5b5348', '#7a7264'],
  ['#a3917a', '#8b7a60'],
];

/** A letter for each piece of the chain, as biochemists write them. */
const [KERATIN, FEATHER, COLLAGEN] = [
  'LLREYQELMNVKLALDIEIATYRKLLEGEE',
  'VVVTLPGPILSSFPQNTAVGSSTSAAVGSILS',
  'POGPOGKNGDDGEAGKOGROGERGPOGPQG',
];
const strands = (how: Pick<Threads, 'tints' | 'stray' | 'skin' | 'flat' | 'apart'>): Form =>
  threads({ lie: 'beside', ...how });
const ALONG = [1, 0, 0] as const;

/** What animals wear: fur and wool, feathers, scales and shells. */
export const coats: Readonly<Record<string, Drawn>> = {
  fur: [
    // soft wool below, and over it the long hairs that all lie one way
    {
      ...{ across: 1e-3, from: 110, to: 0.6 },
      form: coat((under) => hide({ wash: under, deep: 0.02, wide: 0.3, dome: 0.03, soft: true, high: -1.1 })),
    },
    {
      ...{ across: 1e-3, from: 110, to: 2.2 },
      form: together(
        coat((under) =>
          hairs({
            ...{ wash: [under, 'paper', 0.22], thick: 0.36, long: 5, every: 1.15 },
            ...{ way: [-0.5, 1.7], rise: 0.35, dense: true },
          }),
        ),
        coat((_, lock) =>
          hairs({
            ...{ wash: lock, thick: 0.5, long: 17, every: 1.5 },
            ...{ way: [-0.35, 0.3], rise: 0.2, dense: true },
          }),
        ),
      ),
    },
    {
      ...{ across: 1.4e-4, from: 60, to: 'next' },
      form: coat((_, lock, hair) =>
        strands({
          tints: [
            [lock, 0.5],
            [hair, 0.35],
            [[lock, 'ink', 0.25], 0.15],
          ],
          stray: 0.9,
        }),
      ),
    },
  ],
  hair: [
    {
      form: together(
        coat((under, lock, hair) =>
          strands({
            tints: [
              [hair, 0.5],
              [lock, 0.3],
              [under, 0.2],
            ],
            ...{ stray: 0.5, skin: 'tiles' },
          }),
        ),
        fibres,
      ),
    },
  ],
  'wool-cloth': [
    {
      ...{ across: 5e-2, from: 12, to: 0.15 },
      form: oneOf(CLOTH, ([one]) =>
        hide({ wash: one, deep: 0.05, wide: 0.45, dome: 0.12, loose: 0.9, soft: true, high: -0.02 }),
      ),
    },
    {
      ...{ across: 6e-4, from: 90, to: 'next' },
      form: oneOf(CLOTH, ([one, two]) =>
        threads({
          tints: [
            [one, 0.6],
            [two, 0.4],
          ],
          lie: 'woven',
        }),
      ),
    },
  ],
  'wool-yarn': [
    {
      form: oneOf(CLOTH, ([one, two]) =>
        threads({
          tints: [
            [one, 0.6],
            [two, 0.4],
          ],
          ...{ lie: 'woven', skin: { strands: 5, turn: 0.9 } },
        }),
      ),
    },
    {
      ...{ across: 2.8e-5, from: 90, to: 2 },
      form: oneOf(CLOTH, ([, two]) =>
        hairs({
          ...{ wash: [two, 'paper', 0.3], thick: 0.8, long: 34, every: 16 },
          ...{ way: [0.4, 3], rise: 0.4, pore: false },
        }),
      ),
    },
  ],
  'wool-fibre': [
    {
      form: together(
        oneOf(CLOTH, ([one, two]) =>
          threads({
            tints: [
              [[two, 'paper', 0.45], 0.6],
              [[one, 'paper', 0.35], 0.4],
            ],
            ...{ lie: 'wound', round: 9, turn: 0.055, skin: 'tiles' },
          }),
        ),
        fibres,
      ),
    },
  ],
  'hair-cortex-cell': [
    {
      form: strands({
        tints: [
          ['#c9a883', 0.6],
          ['#b8926a', 0.4],
        ],
        stray: 0.3,
      }),
    },
  ],
  macrofibril: [
    { form: strands({ tints: [['#dcc3a4', 1]], stray: 0.12, skin: { strands: 7, turn: 0.35 } }) },
  ],
  'keratin-filament': [
    {
      form: strands({
        tints: [
          ['#e0c9ae', 0.5],
          ['#cfb294', 0.5],
        ],
        ...{ stray: 0.1, skin: { strands: 8, turn: 0.5 } },
      }),
    },
  ],
  'keratin-coil': [
    {
      form: threads({
        tints: [
          ['hot', 0.5],
          ['maths', 0.5],
        ],
        ...{ lie: 'wound', round: 0.5, turn: 0.42 },
      }),
    },
  ],
  'keratin-coil>amino-acid': [{ atoms: coils('keratin', KERATIN) }],
  // a feather: the shaft with its vane, a branch of that, and the hooks that hold the branches together
  feather: [
    {
      ...{ across: 1e-3, from: 200, to: 0.6 },
      form: oneOf(FEATHERS, ([shaft, pale, vane, dark, darker]) =>
        combs({
          ...{ wash: shaft, stem: 2.4, thick: 0.5, long: 24, every: 0.42, lean: 0.72 },
          ...{ tints: [vane, dark, pale, darker], bar: 5.5 },
          turn: -0.02,
        }),
      ),
    },
  ],
  'feather-barb': [
    {
      ...{ across: 1e-4, from: 44, to: 0.2 },
      form: oneOf(FEATHERS, ([, pale, vane, dark]) =>
        combs({
          ...{ wash: pale, stem: 0.85, apart: 4.4, thick: 0.13, long: 4.6, every: 0.27, lean: 0.83 },
          ...{ tints: [vane, [vane, dark, 0.6]], hooks: true, turn: 0.83 - Math.PI / 2 },
        }),
      ),
    },
  ],
  'feather-barbule': [
    {
      ...{ across: 1e-5, from: 14 },
      form: together(
        oneOf(FEATHERS, ([, pale, vane]) =>
          strands({
            tints: [
              [pale, 0.6],
              [vane, 0.4],
            ],
            ...{ stray: 0.16, apart: 2.5, flat: 0.45, skin: { bands: 2.4 } },
          }),
        ),
        strewn({ many: 26, long: 0.09, dark: 0.75, along: [1, 0, 0], loose: 0.4, from: 3 }),
      ),
    },
  ],
  'feather-fibril': [
    {
      form: strands({
        tints: [
          ['#d9ccb9', 0.6],
          ['#c4b49c', 0.4],
        ],
        stray: 0.2,
      }),
    },
  ],
  'beta-filament': [
    {
      form: strands({
        tints: [
          ['#e3d6bf', 0.6],
          ['#cfbea2', 0.4],
        ],
        ...{ stray: 0.14, skin: { strands: 4, turn: 0.75 } },
      }),
      from: 40,
    },
  ],
  'beta-filament>amino-acid': [{ atoms: sheets('feather', FEATHER) }],
  'scale-reptile': [
    {
      ...{ from: 22, to: 'next' },
      form: oneOf(REPTILE, ([one, two]) =>
        shingles({
          tints: [
            [one, 0.55],
            [two, 0.45],
          ],
          ...{ edge: 'point', step: [0.96, 0.52], tip: 0.16, dome: 0.12, loose: 0.08, mark: 'ridge' },
        }),
      ),
    },
  ],
  'reptile-horn-layer': [
    {
      ...{ from: 18, to: 0.05 },
      form: oneOf(REPTILE, ([one, two]) =>
        ledges({
          tints: [
            [one, 'paper', 0.4],
            [two, 'paper', 0.5],
            [one, 'paper', 0.55],
          ],
          ...{ thick: 0.07, step: 0.85, edge: 'six' },
        }),
      ),
    },
    { from: 0.6, to: 'next', form: oneOf(REPTILE, ([one]) => plain([one, 'paper', 0.4], ALONG)) },
  ],
  'scale-fish': [
    {
      ...{ from: 16, to: 0.12 },
      form: oneOf(FISH, ([dark, own, pale]) =>
        shingles({
          tints: [
            [own, 0.5],
            [dark, 0.3],
            [pale, 0.2],
          ],
          ...{
            edge: 'round',
            step: [0.9, 0.5],
            tip: 0.12,
            dome: 0.06,
            loose: 0.04,
            mark: 'rings',
            high: 0.03,
          },
        }),
      ),
    },
    // the rings in which it grew
    {
      ...{ across: 7e-5, from: 90, to: 'next' },
      form: oneOf(FISH, ([, own, pale]) =>
        bands({
          layers: [
            { tint: own, thick: 0.7, high: -0.1, lines: 'across' },
            { tint: [own, pale, 0.8], thick: 0.3, high: 0.06 },
          ],
          ...{ wave: 0.5, long: 16, uneven: 0.2 },
        }),
      ),
    },
  ],
  'scale-ply': [
    {
      ...{ from: 20, to: 0.12 },
      form: ledges({
        tints: ['#d9dcd2', '#c6cdca', '#e6e4d6'],
        ...{ thick: 0.4, step: 1.5, edge: 'free', slant: 1.15 },
      }),
    },
    { from: 0.8, to: 'next', form: plain('#d9dcd2', ALONG) },
  ],
  'collagen-fibril': [
    {
      form: strands({
        tints: [
          ['#e6dfcc', 0.6],
          ['#d3c9b0', 0.4],
        ],
        ...{ stray: 0.12, skin: { bands: 0.67 } },
      }),
    },
  ],
  'collagen-molecule': [
    {
      form: threads({
        tints: [
          ['ochre', 0.4],
          ['sea', 0.3],
          ['life', 0.3],
        ],
        ...{ lie: 'wound', round: 0.7, turn: 0.4 },
      }),
    },
  ],
  'collagen-molecule>amino-acid': [{ atoms: threes('collagen', COLLAGEN) }],
  'shell-sea': [
    {
      ...{ across: 3e-3, from: 34, to: 'next' },
      form: bands({
        layers: [
          { tint: '#e3d8c4', thick: 0.55 },
          { tint: '#cdbb9f', thick: 0.3, high: 0.06 },
          { tint: '#b9a68c', thick: 0.12, high: 0.1 },
          { tint: '#efe8d8', thick: 0.7, high: 0.03 },
          { tint: '#d6c5a9', thick: 0.25, high: 0.08 },
        ],
        ...{ wave: 1.6, long: 13, uneven: 0.6 },
      }),
    },
  ],
  // thin even courses of flat bricks, seen from above where they end in steps
  nacre: [
    {
      ...{ across: 5e-5, from: 20, to: 'next' },
      form: ledges({
        tints: ['#e9e4de', '#dcd3d8', '#d5dfd8', '#e4dcd2'],
        ...{ thick: 0.03, step: 0.95, edge: 'free' },
      }),
    },
  ],
  'nacre-tablet': [
    {
      ...{ from: 18, to: 0.05 },
      form: ledges({
        tints: ['#ebe6e0', '#ddd4da', '#d6e0d9'],
        ...{ thick: 0.07, step: 0.9, edge: 'six' },
      }),
    },
    { from: 0.6, to: 'next', form: plain('#ebe6e0') },
  ],
  'shell-insect': [
    {
      ...{ across: 1.6e-3, from: 34, to: 0.09 },
      form: oneOf(INSECT, (wash) =>
        hide({ wash, deep: 0.012, wide: 0.3, dome: 0.02, loose: 0.4, soft: true, high: -0.03 }),
      ),
    },
    {
      ...{ across: 1.2e-4, from: 160, to: 0.8 },
      form: oneOf(INSECT, (wash) =>
        hairs({
          ...{ wash: '#8a6a3c', thick: 0.09, long: 1.6, every: 2.1, way: [-1.2, 0.2], rise: 0.6 },
          pore: [wash, 'ink', 0.5],
        }),
      ),
    },
  ],
  'insect-cuticle': [
    {
      ...{ from: 20, to: 'next' },
      form: oneOf(INSECT, (dark) =>
        ledges({
          tints: [dark, [dark, 'ochre', 0.3], [dark, 'ochre', 0.5], [dark, 'paper', 0.5]],
          ...{ thick: 0.1, step: 0.7, edge: 'free' },
        }),
      ),
    },
  ],
  'cuticle-ply': [
    {
      ...{ from: 20, to: 0.05 },
      form: ledges({
        tints: ['#b08c5a', '#c4a273', '#9c7848'],
        ...{ thick: 0.16, step: 0.7, edge: 'free', slant: 0.32 },
      }),
    },
    { from: 0.6, to: 'next', form: plain('#b08c5a', ALONG) },
  ],
  'chitin-fibril': [
    {
      form: strands({
        tints: [
          ['#e0cba6', 0.6],
          ['#cbb188', 0.4],
        ],
        stray: 0.3,
      }),
      from: 40,
    },
  ],
  'chitin-unit': [{ atoms: sugars('chitin') }],
};
