import { facts, guess } from '@hkp/engine';

export const brain = facts({
  id: 'brain',
  name: 'a human brain',
  say: "It is a fiftieth of the body's weight, and uses a fifth of its energy.",
  realm: 'mind',
  place: {
    size: 0.15,
    complexity: 0.58,
    // by then it was as large as ours. It has grown rounder since.
    life: { from: 3e5 },
    source: [
      'neubauer-2018',
      'raichle-2002',
      guess('The size is that of the brain of an adult, which is about seventeen centimetres long.'),
    ],
  },
  values: {},
  bounds: [-0.56, 0.6, -0.49, 0.53],
});
