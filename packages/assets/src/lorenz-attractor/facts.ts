import { facts } from '@hkp/engine';

export const lorenzAttractor = facts({
  id: 'lorenz-attractor',
  name: 'the Lorenz attractor',
  say: 'The path follows three short equations exactly, and it never quite comes back to where it has been.',
  realm: 'maths',
  place: {
    size: null,
    complexity: 0.87,
    life: 'always',
    source: 'lorenz-1963',
  },
  values: {},
  bounds: [-0.475, 0.48, -0.415, 0.415],
});
