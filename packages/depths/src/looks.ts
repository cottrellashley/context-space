import { blocks } from './forms/blocks.ts';
import { type Form, together } from './forms/form.ts';
import { heap } from './forms/heap.ts';
import { ledges } from './forms/ledges.ts';
import { type Cut, crystal, type Matter } from './forms/matter.ts';
import { mosaic } from './forms/mosaic.ts';
import { strewn } from './forms/strewn.ts';
import { threads } from './forms/threads.ts';
import { tubes } from './forms/tubes.ts';
import type { Level } from './level.ts';

/** How a step is drawn: as things of some form, or as atoms. */
export type Look = {
  /** How tall the page is when it comes and when it goes, in units: the size of the thing, or an ångström for atoms. */
  readonly from?: number;
  readonly to?: number;
} & ({ readonly form: Form } | { readonly atoms: () => Matter });
export type Drawn =
  /** What is drawn when the reader comes there, the largest first. */
  | readonly Look[]
  /** Levels that were made by hand. They take their name, and what is said of them, from the step. */
  | { readonly hand: readonly Level[] };

const flaws = strewn({ many: 22, long: 0.09, dark: 0.45, balls: 5, rows: 2, ball: ['paper', 'sea', 0.45] });
/** Finer and finer threads, all along the page. */
const fibres = strewn({ many: 60, long: 0.8, dark: 0.5, along: [1, 0, 0], loose: 0.05 });
const chips = strewn({ many: 60, long: 0.07, dark: 0.55 });
const QUARTZ: Cut = { crystal: 'quartz', into: 'Si', out: 'c', up: 'a' };
const CLAY: Cut = { crystal: 'kaolinite', into: 'Si', out: 'a', up: 'c' };

/**
 * How each step is drawn. One that is not here looks as what it is in does, such as the inside of a clear crystal, and
 * atoms and nuclei need no line of their own.
 */
export const LOOKS: Readonly<Record<string, Drawn>> = {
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
    { form: blocks({ block: 'six', wash: '#c9c7c2' }), to: 1.1 },
    { atoms: () => crystal(QUARTZ) },
  ],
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
        }),
        chips,
      ),
    },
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
    { form: blocks({ block: [1, 1.3, 1], wash: '#c9b79c' }), to: 1.1 },
    { atoms: () => crystal(CLAY) },
  ],
  'wood-cell': [
    {
      form: together(
        tubes({ wash: '#dcb983', inner: '#b98a55', dark: '#4a3420', wall: 0.24, loose: 0.42, deep: 2.2 }),
        fibres,
      ),
      to: 0.35,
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
