import { facts, guess } from '@hkp/engine';

export const earth = facts({
  id: 'earth',
  name: 'the Earth',
  say: 'The planet we live on.',
  realm: 'matter',
  place: {
    size: 12_742_000,
    complexity: 0.2,
    life: { from: 4.567e9, rise: 3e7 },
    source: [guess('To be written.')],
  },
  values: {},
  bounds: [-0.64, 0.64, -0.54, 0.54],
});
