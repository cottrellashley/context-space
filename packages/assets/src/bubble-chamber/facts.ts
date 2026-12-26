import { facts, fromYear } from '@hkp/engine';

export const bubbleChamber = facts({
  id: 'bubble-chamber',
  name: 'a bubble chamber',
  say: 'A tank of liquid just about to boil, where a particle too small to see leaves a line of bubbles behind it.',
  realm: 'matter',
  place: {
    // one of the largest, which was at CERN
    size: 2,
    complexity: 0.05,
    life: { from: fromYear(1952) },
    source: ['nobel-1960', 'woithe-2019'],
  },
  values: {},
  bounds: [-0.945, 0.98, -0.82, 0.89],
});
