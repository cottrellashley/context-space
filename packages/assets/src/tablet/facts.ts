import { facts, fromBC, guess } from '@hkp/engine';

export const tablet = facts({
  id: 'tablet',
  name: 'a clay tablet',
  say: 'Wet clay written on with the end of a reed, and first used to keep accounts.',
  realm: 'mind',
  place: {
    size: 0.1,
    complexity: 0.76,
    life: { from: fromBC(3300), rise: 100 },
    source: ['spar-2004', guess('The size is that of a tablet held in one hand, and the signs say nothing.')],
  },
  values: {},
  bounds: [-0.535, 0.53, -0.445, 0.445],
});
