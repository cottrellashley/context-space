import { blocks } from './forms/blocks.ts';
import { type Form, together } from './forms/form.ts';
import { heap } from './forms/heap.ts';
import { laths } from './forms/laths.ts';
import { ledges } from './forms/ledges.ts';
import { type Cut, crystal, glass, type Matter } from './forms/matter.ts';
import { mosaic } from './forms/mosaic.ts';
import { strewn } from './forms/strewn.ts';
import { swimmers } from './forms/swimmers.ts';
import { threads } from './forms/threads.ts';
import { tubes } from './forms/tubes.ts';
import { water } from './forms/water.ts';
import type { Level } from './level.ts';
import type { Atom } from './levels/atom.ts';
import { levels as leaf } from './levels/index.ts';
import { living } from './living.ts';

/** How a step is drawn: as things of some form, or as atoms. */
export type Look = {
  /** How tall the page is when it comes and when it goes, in units: the size of the thing, or an ångström for atoms. */
  readonly from?: number;
  /** `next` is as soon as what comes after it is there. Without any it goes when it no longer matters. */
  readonly to?: number | 'next';
} & (
  | {
      readonly form: Form;
      /** How wide one of them is, in metres, where that is not the size of the step. */
      readonly across?: number;
    }
  | { readonly atoms: () => Matter }
);
/** The atom that the reader comes to there, and what holds it. */
export type Held = Pick<Atom, 'kind' | 'bonds' | 'others'>;
export type Drawn =
  /** What is drawn when the reader comes there, the largest first. */
  | readonly Look[]
  /** Levels that were made by hand. They take their name, and what is said of them, from the step. */
  | { readonly hand: readonly Level[]; readonly atom?: Held }
  /** Everything from there down was made by hand. */
  | { readonly whole: readonly Level[] };

const flaws = strewn({ many: 22, long: 0.09, dark: 0.45, balls: 5, rows: 2, ball: ['paper', 'sea', 0.45] });
/** Finer and finer threads, all along the page. */
const fibres = strewn({ many: 60, long: 0.8, dark: 0.5, along: [1, 0, 0], loose: 0.05 });
const chips = strewn({ many: 60, long: 0.07, dark: 0.55 });
const QUARTZ: Cut = { crystal: 'quartz', into: 'Si', out: 'c', up: 'a' };
const ICE: Cut = { crystal: 'ice', into: 'O', out: 'c', up: 'a' };
/** Old air, shut in as bubbles. */
const air = strewn({ many: 9, long: 0.05, dark: 0.3, balls: 13, rows: 3, ball: ['paper', 'ice', 0.55] });
/** What drifts in water, however small a drop of it one looks at. */
const specks = strewn({
  ...{ many: 26, long: 0.03, dark: 0.55, drift: 0.12, from: 3 },
  ...{ balls: 5, ball: ['paper', 'sea', 0.35], behind: ['paper', 'sea', 0.16] },
});
const FELDSPAR: Cut = { crystal: 'feldspar', into: 'Si', out: 'a', up: 'b' };
const MICA: Cut = { crystal: 'mica', into: 'Si', out: 'a', up: 'c' };
const ARAGONITE: Cut = { crystal: 'aragonite', into: 'Ca', out: 'c', up: 'b' };
/** Two sorts of feldspar that came apart in thin stripes. */
const stripes = strewn({ many: 46, long: 1.1, dark: 0.42, along: [0.86, 0.5, 0], loose: 0.012 });
const needles = strewn({ many: 40, long: 0.22, dark: 0.5, along: [0.4, 0.9, 0], loose: 0.35 });
/** Flakes of clay in clumps, with room between them. */
const flakes = heap({
  tints: [
    ['#8c7a63', 0.55],
    ['#a3917a', 0.3],
    ['#6f6050', 0.15],
  ],
  sharp: 20,
  rough: 0,
  sides: [1, 0.8, 0.14],
  uneven: 0.8,
  close: 1.15,
});
const green: Drawn = { whole: leaf };
const CLAY: Cut = { crystal: 'kaolinite', into: 'Si', out: 'a', up: 'c' };

/**
 * How each step is drawn. One that is not here looks as what it is in does, such as the inside of a clear crystal, and
 * atoms and nuclei need no line of their own.
 */
export const LOOKS: Readonly<Record<string, Drawn>> = {
  ...living,
  'quartz-grain': [
    {
      form: together(
        mosaic({
          tints: [
            ['#a9a7a3', 0.32],
            ['#cdb5a6', 0.36],
            ['#ded6cc', 0.2],
            ['#3a3735', 0.12],
          ],
          rough: 0.55,
          breaks: 3,
        }),
        flaws,
      ),
    },
  ],
  'quartz-cell': [
    { form: blocks({ block: 'six', wash: '#c9c7c2' }), to: 'next' },
    { atoms: () => crystal(QUARTZ) },
  ],
  'ice-grain': [
    {
      form: together(
        mosaic({
          tints: [
            ['#dbe7ec', 0.4],
            ['#c9dbe4', 0.35],
            ['#e9f0f2', 0.25],
          ],
          rough: 0.2,
          breaks: 2,
        }),
        air,
      ),
    },
  ],
  'snow-grain': [
    {
      form: together(
        heap({
          tints: [
            ['#eef3f5', 0.6],
            ['#dce7ed', 0.4],
          ],
          sharp: 5,
          rough: 0.3,
          uneven: 0.5,
          close: 1.03,
          under: ['#dce7ed', 'ice', 0.5],
        }),
        air,
      ),
    },
  ],
  'ice-lattice': [
    { form: blocks({ block: 'six', wash: '#d3e2e9' }), across: 4.5e-10, to: 'next' },
    { atoms: () => crystal(ICE) },
  ],
  water: [
    { form: specks, from: 3, to: 1.6e-7 },
    {
      ...{ across: 1e-6, from: 700, to: 0.8 },
      form: swimmers([
        { many: 26, size: 0.4, long: 2.4, wash: ['life', 'paper', 0.25], far: 60 },
        { many: 16, size: 0.55, long: 1, wash: ['warm', 'paper', 0.2], far: 45 },
        { many: 5, size: 6, long: 1.7, wash: 'life', far: 260 },
      ]),
    },
  ],
  'water-network': [{ atoms: () => water('fresh') }],
  'sea-water': [
    { form: specks, from: 3, to: 1.6e-7 },
    {
      ...{ across: 1e-6, from: 500, to: 0.06 },
      form: swimmers([
        { many: 30, size: 0.3, long: 1.9, wash: ['ochre', 'paper', 0.2], far: 50 },
        { many: 18, size: 0.4, long: 1, wash: ['life', 'sea', 0.4], far: 40 },
        { many: 70, size: 0.03, long: 1, wash: ['mind', 'paper', 0.2], far: 1.8 },
      ]),
    },
  ],
  'sea-network': [{ atoms: () => water('sea') }],
  'leaf-broad': green,
  'needle-leaf': green,
  'grass-blade': green,
  'fern-leaf': green,
  'moss-leaf': green,
  'basalt-crystal': [
    {
      form: together(
        mosaic({
          tints: [
            ['#4a4b4d', 0.5],
            ['#5b5b58', 0.3],
            ['#7b8456', 0.12],
            ['#2f3032', 0.08],
          ],
          rough: 0.16,
          breaks: 2,
        }),
        laths({
          tints: [
            ['#c3c4c2', 0.7],
            ['#a7a9aa', 0.3],
          ],
          long: [2.6, 7],
          many: 0.16,
        }),
        stripes,
      ),
    },
  ],
  'feldspar-cell': [
    { form: blocks({ block: [1, 1.51, 0.84], wash: '#cfcac4' }), across: 8.6e-10, to: 'next' },
    { atoms: () => crystal(FELDSPAR) },
  ],
  'schist-band': [
    {
      form: mosaic({
        tints: [
          ['#b7a27c', 0.4],
          ['#8f8471', 0.3],
          ['#d9d3c8', 0.24],
          ['#6d3b36', 0.06],
        ],
        rough: 0.45,
        breaks: 2,
        sides: [1.7, 0.3, 0.6],
      }),
    },
  ],
  'mica-flake': [
    {
      form: ledges({ tints: ['#cdb78c', '#bda679', '#d8c59d'], thick: 0.05, step: 0.9, edge: 'six' }),
      from: 5,
    },
  ],
  'mica-book': [
    {
      ...{ across: 2.5e-5, from: 30 },
      form: ledges({ tints: ['#c9b388', '#d8c59d', '#bda679'], thick: 0.06, step: 1, edge: 'six' }),
    },
    {
      form: ledges({ tints: ['#cdb78c', '#d8c59d', '#bda679'], thick: 0.12, step: 1.1, edge: 'six' }),
      from: 18,
    },
  ],
  'mica-cell': [
    { form: blocks({ block: [1.73, 1.91, 1], wash: '#cdbb94' }), across: 5.3e-10, to: 'next' },
    { atoms: () => crystal(MICA) },
  ],
  'lime-grain': [
    {
      form: together(
        heap({
          tints: [
            ['#e2d8c0', 0.5],
            ['#d0c2a3', 0.35],
            ['#efe8d8', 0.15],
          ],
          sharp: 6,
          rough: 0.8,
          uneven: 0.7,
          close: 1.06,
          inner: '#e6dcc6',
        }),
        chips,
      ),
    },
  ],
  'lime-crystal': [
    {
      form: together(
        mosaic({
          tints: [
            ['#e8dfcc', 0.5],
            ['#d9cdb3', 0.35],
            ['#f1ebdd', 0.15],
          ],
          rough: 0.6,
          breaks: 3,
          sides: [0.7, 1.5, 0.8],
        }),
        needles,
      ),
    },
  ],
  'aragonite-cell': [
    { form: blocks({ block: [1, 1.61, 1.16], wash: '#e3d8c4' }), across: 4.96e-10, to: 'next' },
    { atoms: () => crystal(ARAGONITE) },
  ],
  'lava-drop': [
    {
      form: strewn({
        ...{ many: 20, long: 0.09, dark: 0.4, drift: 0.05, from: 40, balls: 9 },
        ...{ ball: ['ochre', 'paper', 0.3], behind: ['hot', 'ochre', 0.45] },
      }),
    },
  ],
  'melt-network': [{ atoms: () => glass('melt') }],
  'fired-clay': [
    {
      form: together(
        mosaic({
          tints: [
            ['#a9593d', 0.45],
            ['#bd7350', 0.3],
            ['#8c4430', 0.17],
            ['#d9c3a0', 0.08],
          ],
          rough: 0.85,
          breaks: 4,
          uneven: 1,
        }),
        chips,
      ),
    },
  ],
  'fired-mineral': [{ atoms: () => glass('glass') }],
  'mud-floc': [{ form: flakes, across: 6e-6 }],
  'sand-grain': [
    {
      form: together(
        heap({
          tints: [
            ['#dccba4', 0.4],
            ['#e8dfca', 0.3],
            ['#c79b68', 0.18],
            ['#8d8174', 0.12],
          ],
          sharp: 11,
          rough: 0.35,
        }),
        flaws,
      ),
    },
  ],
  'soil-crumb': [
    {
      form: together(
        heap({
          tints: [
            ['#5a4431', 0.5],
            ['#6f573d', 0.35],
            ['#cbb891', 0.15],
          ],
          sharp: 5,
          rough: 1,
          uneven: 0.8,
          close: 1.05,
          inner: '#6a523a',
        }),
        chips,
      ),
    },
    // grains of silt, and the threads of fungi that hold them together
    {
      ...{ across: 5e-5, from: 40 },
      form: together(
        heap({
          tints: [
            ['#7b6145', 0.4],
            ['#5c4632', 0.35],
            ['#cdbb97', 0.25],
          ],
          sharp: 8,
          rough: 0.6,
          uneven: 0.9,
          close: 1.1,
          inner: '#7a6147',
        }),
        strewn({ many: 26, long: 1.3, dark: 0.55, loose: 1, wash: ['paper', 'ochre', 0.3], from: 60 }),
      ),
    },
    { form: flakes, across: 3e-6, from: 40 },
  ],
  'clay-flake': [
    {
      form: heap({
        tints: [
          ['#a58c6c', 0.6],
          ['#bda383', 0.4],
        ],
        sharp: 26,
        rough: 0,
        sides: [1, 1, 0.09],
        uneven: 0.7,
        close: 1.5,
      }),
    },
  ],
  'clay-cell': [
    { form: blocks({ block: [1, 1.3, 1], wash: '#c9b79c' }), to: 'next' },
    { atoms: () => crystal(CLAY) },
  ],
  'wood-cell': [
    {
      form: together(
        tubes({ wash: '#dcb983', inner: '#b98a55', dark: '#4a3420', wall: 0.24, loose: 0.42, deep: 2.2 }),
        fibres,
      ),
      to: 'next',
    },
  ],
  'wood-wall': [
    {
      form: ledges({
        tints: ['#d8b27c', '#e4c494', '#c99f68'],
        thick: 0.3,
        step: 1.5,
        edge: 'free',
        slant: 0.75,
      }),
      from: 7,
    },
  ],
  'cellulose-fibril': [
    {
      form: threads({
        tints: [
          ['#e3c9a0', 0.7],
          ['#cfae7c', 0.3],
        ],
        lie: 'beside',
        stray: 0.35,
      }),
    },
  ],
  hair: [
    {
      form: together(
        threads({
          tints: [
            ['#9a7650', 0.5],
            ['#7d5c3c', 0.3],
            ['#b8946a', 0.2],
          ],
          lie: 'beside',
          stray: 0.5,
          skin: 'tiles',
        }),
        fibres,
      ),
    },
  ],
  'wool-yarn': [
    {
      form: threads({
        tints: [
          ['#c2b69f', 0.6],
          ['#aa9d86', 0.4],
        ],
        lie: 'woven',
        skin: { strands: 5, turn: 0.9 },
      }),
    },
  ],
  'wool-fibre': [
    {
      form: together(
        threads({
          tints: [
            ['#d8cdb5', 0.6],
            ['#c2b395', 0.4],
          ],
          lie: 'wound',
          round: 9,
          turn: 0.055,
          skin: 'tiles',
        }),
        fibres,
      ),
    },
  ],
  'hair-cortex-cell': [
    {
      form: threads({
        tints: [
          ['#c9a883', 0.6],
          ['#b8926a', 0.4],
        ],
        lie: 'beside',
        stray: 0.3,
      }),
    },
  ],
  macrofibril: [
    {
      form: threads({
        tints: [['#dcc3a4', 1]],
        lie: 'beside',
        stray: 0.12,
        skin: { strands: 7, turn: 0.35 },
      }),
    },
  ],
  'keratin-filament': [
    {
      form: threads({
        tints: [
          ['#e0c9ae', 0.5],
          ['#cfb294', 0.5],
        ],
        lie: 'beside',
        stray: 0.1,
        skin: { strands: 8, turn: 0.5 },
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
        lie: 'wound',
        round: 0.5,
        turn: 0.42,
      }),
    },
  ],
};
