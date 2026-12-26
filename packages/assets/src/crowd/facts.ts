import { facts, guess } from '@hkp/engine';

export const crowd = facts({
  id: 'crowd',
  name: 'a crowd',
  say: 'People who walk both ways along a street sort themselves into lanes, and nobody tells them to.',
  realm: 'culture',
  place: {
    size: 1.65,
    complexity: 0.6,
    life: { from: 3e5 },
    source: [
      'moussaid-2012',
      'roser-2021',
      guess('It is taken to be as old as people are, because they have always lived together.'),
    ],
  },
  values: {},
  // the one in front. Those behind are drawn with the crowd, because a part cannot be told to be out of step
  parts: [{ id: 'person', asset: 'person', is: 'made-of', at: { x: 0, y: 0, size: 1 } }],
  opens: [240, 240],
  bounds: [-0.53, 0.555, -0.51, 0.485],
});
