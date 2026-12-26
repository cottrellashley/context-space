import { facts, guess } from '@hkp/engine';

export const cell = facts({
  id: 'cell',
  name: 'a cell',
  say: 'Everything alive is made of cells, and every cell comes from another cell.',
  realm: 'life',
  place: {
    size: 1e-5,
    complexity: 0.31,
    life: { from: 4.2e9 },
    source: [
      'clark-2018',
      'moody-2024',
      guess('The ancestor that all living things share was a cell, and nothing is known of any before it.'),
    ],
  },
  values: {},
  bounds: [-0.63, 0.63, -0.52, 0.52],
});
