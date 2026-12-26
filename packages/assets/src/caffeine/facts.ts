import { facts, guess } from '@hkp/engine';

export const caffeine = facts({
  id: 'caffeine',
  name: 'a molecule of caffeine',
  say: 'Coffee, tea and cacao each came upon a way of their own to make it.',
  realm: 'matter',
  place: {
    size: 8e-10,
    complexity: 0.33,
    // the first plants that made it
    life: { from: 2e7 },
    source: [
      'nist-2026',
      'huang-2016',
      'vignale-2025',
      guess('The size is worked out from the lengths of its bonds. Its ten atoms of hydrogen are left out.'),
    ],
  },
  values: {},
  bounds: [-0.65, 0.585, -0.635, 0.59],
});
