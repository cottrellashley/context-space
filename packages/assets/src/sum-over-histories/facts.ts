import { facts, fromYear } from '@hkp/engine';

export const sumOverHistories = facts({
  id: 'sum-over-histories',
  name: 'the sum over histories',
  say: 'To find how likely a particle is to arrive, add up every path it could have taken, and most of them cancel out.',
  realm: 'matter',
  place: {
    size: null,
    complexity: 0.02,
    // when Feynman set quantum mechanics out in this way
    life: { from: fromYear(1948) },
    source: ['feynman-1948', 'feynman-1964'],
  },
  values: {},
  bounds: [-1.295, 1.29, -0.715, 0.695],
});
