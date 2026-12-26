import { facts } from '@hkp/engine';

export const trefoilKnot = facts({
  id: 'trefoil-knot',
  name: 'a trefoil knot',
  say: 'Tie an overhand knot and join the ends, and nothing short of cutting will undo it.',
  realm: 'maths',
  place: {
    size: null,
    complexity: 0.87,
    life: 'always',
    source: 'przytycki-2006',
  },
  values: {},
  bounds: [-0.53, 0.53, -0.56, 0.475],
});
