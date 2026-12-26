import { facts, fromBC, guess } from '@hkp/engine';

export const temple = facts({
  id: 'temple',
  name: 'a Greek temple',
  say: 'Columns go all the way round it, and within them is a room for the statue of the god.',
  realm: 'mind',
  place: {
    size: 22,
    complexity: 0.5,
    life: { from: fromBC(600), rise: 50 },
    source: [
      'hemingway-2003',
      'pausanias-1918',
      guess(
        'Its height is that of the temple of Zeus at Olympia. The oldest ones of stone are not dated to the year.',
      ),
    ],
  },
  values: {},
  bounds: [-0.69, 0.69, -0.46, 0.485],
});
