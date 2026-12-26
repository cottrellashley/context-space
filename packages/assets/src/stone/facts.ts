import { facts, guess } from '@hkp/engine';

export const stone = facts({
  id: 'stone',
  name: 'a stone',
  say: 'A piece of rock that fits in a hand.',
  realm: 'matter',
  place: {
    size: 0.1,
    complexity: 0.1,
    // the oldest grains of the Earth's own crust that have been found
    life: { from: 4.4e9 },
    source: ['wilde-2001', guess('The size is that of a stone you could pick up.')],
  },
  values: {},
  bounds: [-0.67, 0.68, -0.38, 0.42],
});
