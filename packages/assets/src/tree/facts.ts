import { facts, guess } from '@hkp/engine';

export const tree = facts({
  id: 'tree',
  name: 'a tree',
  say: 'Its wood is made mostly from the air, out of the carbon dioxide that its leaves take in.',
  realm: 'life',
  place: {
    size: [
      [3.9e8, 3],
      [3.85e8, 8],
      [3.7e8, 13],
    ],
    complexity: 0.33,
    life: { from: 3.9e8 },
    source: ['davies-2024', 'daugustino-2015', guess('The size today is that of a tree in a park.')],
  },
  values: { modern: 1 },
  changes: {
    time: [
      {
        at: 3.9e8,
        id: 'first',
        say: 'The first trees look like palms. The tallest reach four metres, and none has leaves.',
        set: { modern: 0 },
        source: ['collins-2024', 'davies-2024'],
      },
      {
        at: 3.85e8,
        id: 'taller',
        say: 'Five million years on, some are twice as tall. An old branch falls off whole and leaves a scar.',
        set: { modern: 0 },
        source: ['stein-2007', 'perkins-2007'],
      },
      {
        at: 3.7e8,
        id: 'modern',
        say: 'There are trees now of the kind we know, with solid wood and with leaves.',
        set: { modern: 1 },
        source: 'meyer-1999',
      },
    ],
  },
  bounds: [-0.515, 0.63, -0.57, 0.525],
});
