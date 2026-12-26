import { facts, guess } from '@hkp/engine';

export const particleCollision = facts({
  id: 'particle-collision',
  name: 'two particles meeting',
  say: 'Two particles meet, and some of their energy becomes particles that were not there before.',
  realm: 'matter',
  place: {
    size: 1.7e-15,
    complexity: 0.12,
    // it was how the first matter was made
    life: { from: 1.38e10, rise: 0 },
    source: [
      'mohr-2025',
      'chaisson-2026',
      guess('The size is the width of a proton. The tracks are far longer than that, and run for metres.'),
    ],
  },
  values: {},
  bounds: [-0.645, 0.62, -0.33, 0.58],
});
