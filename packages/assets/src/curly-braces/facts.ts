import { facts, fromYear } from '@hkp/engine';

export const curlyBraces = facts({
  id: 'curly-braces',
  name: 'a set',
  say: 'The braces hold one thing, and that is a set with nothing in it.',
  realm: 'maths',
  place: {
    size: null,
    complexity: 0.72,
    // Zermelo put the members of a set in braces in 1908, and the sign for the empty set is from 1939
    life: { from: fromYear(1908), rise: 31 },
    source: 'miller-2026',
  },
  values: {},
  bounds: [-0.57, 0.57, -0.4, 0.46],
});
