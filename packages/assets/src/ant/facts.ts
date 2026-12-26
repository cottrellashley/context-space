import { facts, guess } from '@hkp/engine';

export const ant = facts({
  id: 'ant',
  name: 'an ant',
  say: 'It walks on three legs at a time, two on one side and one on the other.',
  realm: 'life',
  place: {
    size: 0.0063,
    complexity: 0.43,
    // the age of the oldest that has been found
    life: { from: 1.13e8 },
    source: [
      'lepeco-2025',
      'zollikofer-1994',
      // what its legs, its feelers and its plates are made of, which is seen when it is large
      'bolton-2026',
      guess('The size is that of a worker of a common garden ant with its legs stretched out.'),
    ],
  },
  values: {},
  bounds: [-0.48, 0.47, -0.51, 0.52],
});
