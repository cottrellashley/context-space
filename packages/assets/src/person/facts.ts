import { facts } from '@hkp/engine';

export const person = facts({
  id: 'person',
  name: 'a person',
  say: 'The oldest bones of our own kind that have been found are three hundred thousand years old, and come from Morocco.',
  realm: 'life',
  place: {
    // half way between men and women who were born in 1996
    size: 1.65,
    complexity: 0.58,
    life: { from: 3e5 },
    source: ['hublin-2017', 'roser-2021'],
  },
  values: {},
  bounds: [-0.275, 0.23, -0.505, 0.48],
});
