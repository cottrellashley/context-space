import { facts } from '@hkp/engine';

export const icosahedron = facts({
  id: 'icosahedron',
  name: 'an icosahedron',
  say: 'Take twenty triangles with equal sides, put five at every corner, and they close up without a gap.',
  realm: 'maths',
  place: {
    size: null,
    complexity: 0.87,
    life: 'always',
    source: 'joyce-2013',
  },
  values: {},
  bounds: [-0.535, 0.535, -0.535, 0.535],
});
