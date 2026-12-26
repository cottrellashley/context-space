import { facts, guess } from '@hkp/engine';

export const tree = facts({
  id: 'tree',
  name: 'a tree',
  say: 'Its wood is made mostly from the air, out of the carbon dioxide that its leaves take in.',
  realm: 'life',
  place: {
    size: 13,
    complexity: 0.33,
    life: { from: 3.9e8 },
    source: ['davies-2024', 'daugustino-2015', guess('The size is that of a tree in a park.')],
  },
  values: {},
  bounds: [-0.51, 0.62, -0.56, 0.52],
});
