import { facts, guess } from '@hkp/engine';

export const eye = facts({
  id: 'eye',
  name: 'a human eye',
  say: 'The white around the coloured ring makes it easy for others to see where it is looking.',
  realm: 'mind',
  place: {
    size: 0.024,
    complexity: 0.73,
    life: { from: 3e5 },
    source: [
      'bekerman-2014',
      'hublin-2017',
      'kobayashi-1997',
      guess(
        'It is taken to be as old as people are. Nothing of the soft parts of an eye is left from so long ago.',
      ),
    ],
  },
  values: {},
  bounds: [-0.65, 0.63, -0.37, 0.37],
});
