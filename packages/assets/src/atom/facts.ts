import { facts, guess } from '@hkp/engine';

export const atom = facts({
  id: 'atom',
  name: 'an atom',
  say: 'Nearly all of its weight is in the dot in the middle, and nearly all of its size is where its electrons may be.',
  realm: 'matter',
  place: {
    size: 2e-10,
    complexity: 0.13,
    // when it had grown cool enough for the light to go free, 370 thousand years after the beginning
    life: { from: 1.37997e10, rise: 8e4 },
    source: [
      'mcmurry-2023',
      'hergt-2024',
      guess(
        'The cloud is hydrogen in the second of its states. The nucleus is drawn thousands of times too wide.',
      ),
    ],
  },
  values: {},
  bounds: [-0.57, 0.57, -0.57, 0.57],
});
