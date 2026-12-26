import { facts } from '@hkp/engine';

export const galaxy = facts({
  id: 'galaxy',
  name: 'a galaxy',
  say: 'Ours has somewhere between a hundred and four hundred billion stars, and the Sun is one of them.',
  realm: 'matter',
  place: {
    size: 1e21,
    complexity: 0.21,
    // the first that have been seen, and a billion years after the beginning there were already some with arms
    life: { from: 1.35e10, rise: 7e8 },
    source: ['nasa-milky-way', 'carniani-2024', 'xiao-2025'],
  },
  values: {},
  bounds: [-0.67, 0.67, -0.38, 0.39],
});
