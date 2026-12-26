import { facts, fromBC, guess } from '@hkp/engine';

export const lyre = facts({
  id: 'lyre',
  name: 'a lyre',
  say: 'Its strings are all of one length, and a note is made higher by pulling its string tighter.',
  realm: 'mind',
  place: {
    size: 0.63,
    complexity: 0.8,
    life: { from: fromBC(2600) },
    source: [
      'british-museum-2026',
      'hemingway-2002',
      guess(
        'The oldest ones left are from Ur. It is drawn as the Greeks made theirs, and its size is a guess.',
      ),
    ],
  },
  values: {},
  bounds: [-0.44, 0.435, -0.49, 0.485],
});
