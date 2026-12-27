import { bands } from './forms/bands.ts';
import { together } from './forms/form.ts';
import { heap } from './forms/heap.ts';
import { hide } from './forms/hide.ts';
import { ledges } from './forms/ledges.ts';
import { coils, sugars } from './forms/molecules.ts';
import { plain, strewn } from './forms/strewn.ts';
import { threads } from './forms/threads.ts';
import { tubes } from './forms/tubes.ts';
import type { Drawn } from './looks.ts';

/** Finer and finer threads, all along the page. */
export const fibres = strewn({ many: 60, long: 0.8, dark: 0.5, along: [1, 0, 0], loose: 0.05 });
/** The rows that the cells of a tree grew in, out from its middle. */
const rows = strewn({ many: 44, long: 1.1, dark: 0.4, along: [0.03, 1, 0], loose: 0.03, from: 60 });

/** What trees are made of, and the first things that stood up on the land, and what lay on it before them. */
export const timber: Readonly<Record<string, Drawn>> = {
  // the end of a piece of wood, with a ring for each year
  wood: [
    {
      ...{ across: 2.2e-3, from: 130, to: 'next' },
      form: together(
        bands({
          layers: [
            { tint: '#dcbb8c', thick: 0.62 },
            { tint: '#cda574', thick: 0.2 },
            { tint: '#8f6539', thick: 0.18, high: 0.05 },
          ],
          ...{ wave: 0.9, long: 26, uneven: 0.45 },
        }),
        rows,
      ),
    },
  ],
  'growth-ring': [
    {
      ...{ across: 2.9e-5, from: 90, to: 'next' },
      form: tubes({
        ...{ wash: '#dcb983', inner: '#a87c4c', dark: '#5b4129' },
        ...{ wall: 0.2, loose: 0.3, deep: 1.2 },
      }),
    },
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
        ...{ thick: 0.3, step: 1.5, edge: 'free', slant: 0.75 },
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
  'glucose-unit': [{ atoms: sugars('cellulose') }],
  bark: [
    {
      ...{ across: 2.2e-2, from: 30, to: 'next' },
      form: hide({
        ...{ wash: '#7a6a58', deep: 0.34, wide: 0.13, dome: 0.1, tall: 2.3 },
        ...{ loose: 0.95, halves: 0.45, high: -0.02 },
      }),
    },
  ],
  'bark-scale': [
    {
      ...{ across: 4e-3, from: 16 },
      form: ledges({
        tints: ['#7d6b58', '#94806a', '#6b5645', '#84583c'],
        ...{ thick: 0.09, step: 0.62, edge: 'free' },
      }),
    },
  ],
  'cork-cell': [
    {
      ...{ from: 40, to: 'next' },
      form: tubes({
        ...{ wash: '#b3936a', inner: '#8a6d4b', dark: '#6d5439' },
        ...{ wall: 0.07, loose: 0.16, deep: 0.8 },
      }),
    },
  ],
  'cork-wall': [
    {
      form: ledges({
        tints: ['#d5bd93', '#a98a62', '#e2cfaa', '#b99a6c'],
        ...{ thick: 0.14, step: 0.8, edge: 'free' },
      }),
      from: 16,
    },
  ],
  'stem-of-tubes': [
    {
      ...{ across: 1.6e-2, from: 16, to: 'next' },
      form: bands({
        layers: [
          { tint: '#94846a', thick: 0.5 },
          { tint: '#75674f', thick: 0.32 },
          { tint: '#5f5445', thick: 0.18, high: 0.03 },
        ],
        ...{ wave: 0.5, long: 9, uneven: 0.6 },
      }),
    },
    {
      ...{ across: 4e-4, from: 60, to: 'next' },
      form: threads({
        tints: [
          ['#8f7f68', 0.6],
          ['#6f604c', 0.4],
        ],
        ...{ lie: 'beside', stray: 0.8 },
      }),
    },
  ],
  'trunk-tube': [
    {
      ...{ across: 2.6e-5, from: 40, to: 'next' },
      form: threads({
        tints: [
          ['#9a8a70', 0.5],
          ['#7d6d56', 0.35],
          ['#5b4d3c', 0.15],
        ],
        ...{ lie: 'beside', stray: 0.6, apart: 1.12, skin: { bands: 0.5 } },
      }),
    },
  ],
  'tube-wall': [
    {
      ...{ from: 14, to: 0.05 },
      form: ledges({ tints: ['#6a5a47', '#7d6c57', '#5b4c3b'], thick: 0.3, step: 1.3, edge: 'free' }),
    },
    { from: 0.6, to: 'next', form: plain('#6a5a47', [1, 0, 0]) },
  ],
  // a mat that microbes made, cut across: those that need light on top, and those that shun air below
  'microbial-mat': [
    {
      ...{ across: 6e-3, from: 14, to: 'next' },
      form: bands({
        layers: [
          { tint: '#4d6b46', thick: 0.42 },
          { tint: '#8a7a3c', thick: 0.2, high: -0.05 },
          { tint: '#7a4f58', thick: 0.34 },
          { tint: '#3b3a30', thick: 0.5, high: -0.08 },
          { tint: '#b3a47c', thick: 0.3, high: 0.05 },
        ],
        ...{ wave: 0.45, long: 3.4, uneven: 0.7 },
      }),
    },
  ],
  'mat-layer': [
    {
      ...{ across: 7e-6, from: 26, to: 0.4 },
      form: threads({
        tints: [
          ['#5b7a4a', 0.55],
          ['#7c9160', 0.3],
          ['#8a7a3c', 0.15],
        ],
        ...{ lie: 'beside', stray: 0.8, apart: 1.12, skin: { bands: 0.7 } },
      }),
    },
  ],
  bacterium: [
    {
      form: heap({
        tints: [
          ['#8fae86', 0.5],
          ['#b3b27a', 0.3],
          ['#a9808a', 0.2],
        ],
        ...{ sharp: 3, rough: 0.1, sides: [1.7, 0.72, 0.72], uneven: 0.4, close: 1.12, inner: '#d9dcc0' },
      }),
    },
  ],
  ribosome: [
    {
      form: heap({
        tints: [
          ['#b59ab0', 0.4],
          ['#c4b58f', 0.35],
          ['#94a9b5', 0.25],
        ],
        ...{ sharp: 3, rough: 1.4, uneven: 0.7, close: 1.06 },
      }),
      from: 30,
    },
  ],
  'ribosome>amino-acid': [{ atoms: coils('ribosome', 'GKARLTVHKGEQRILLAKTG') }],
};
