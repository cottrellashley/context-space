import { facts, fromYear } from '@hkp/engine';

export const quantifiers = facts({
  id: 'quantifiers',
  name: 'the signs for all and there is',
  say: 'An A turned over says for all, and an E turned round says there is.',
  realm: 'maths',
  place: {
    size: null,
    complexity: 0.72,
    // Peano turned the E round in 1897, and Gentzen turned the A over in 1935
    life: { from: fromYear(1897), rise: 38 },
    source: 'miller-2026',
  },
  values: {},
  bounds: [-0.415, 0.47, -0.3, 0.245],
});
