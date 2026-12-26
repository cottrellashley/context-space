import { facts, fromYear } from '@hkp/engine';

export const searchTree = facts({
  id: 'search-tree',
  name: 'a search tree',
  say: 'Each step down halves what is left, so twenty steps are enough to find one name among a million.',
  realm: 'mind',
  place: {
    size: null,
    complexity: 0.85,
    life: { from: fromYear(1960) },
    source: ['windley-1960', 'sedgewick-2011'],
  },
  values: {},
  bounds: [-0.55, 0.55, -0.49, 0.41],
});
