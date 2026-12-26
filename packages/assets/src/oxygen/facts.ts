import { facts, guess } from '@hkp/engine';
import { NUCLEUS, NUCLEUS_FROM } from '../_shared/water/parts.ts';

export const oxygen = facts({
  id: 'oxygen',
  name: 'an atom of oxygen',
  say: 'Eight electrons in a cloud, round one small nucleus.',
  realm: 'matter',
  place: {
    size: 1.32e-10,
    complexity: 0.1,
    // stars make it, and the first of them came some 150 million years after the beginning
    life: { from: 13.65e9, rise: 1e8 },
    source: ['cordero-2008', 'cern-2026', guess('It has no edge. The size is how wide it is in a molecule.')],
  },
  values: {
    /** How far it has turned from a ball with an outline into a cloud. */
    cloud: 0,
  },
  changes: {
    scale: [
      {
        at: 46,
        id: 'ball',
        say: 'Atoms are often drawn as balls, but they have no edge.',
        set: { cloud: 0 },
        source: ['cordero-2008', guess('The ball is as wide as the atom is where it holds on to another.')],
      },
      {
        at: 82.5,
        id: 'cloud',
        say: 'Its eight electrons are a cloud. Each dot is a place where one of them might be found.',
        set: { cloud: 1 },
        source: 'clementi-1963',
      },
      {
        at: 600,
        id: 'cut',
        say: 'Within the wavy line a great distance is left out. The nucleus is drawn five hundred times too large.',
        set: {},
        source: guess('It is drawn a fiftieth as wide as the atom, so that there is something to aim at.'),
      },
      {
        at: 1500,
        id: 'nothing',
        say: 'If the atom were as wide as a football pitch is long, the nucleus would be as small as a peppercorn.',
        set: {},
        source: [
          'cordero-2008',
          'angeli-2013',
          guess('Reckoned from the two sizes, for a pitch of 105 metres and a peppercorn of 4 millimetres.'),
        ],
      },
    ],
    between: { cloud: 'linear' },
  },
  parts: [
    {
      id: 'nucleus',
      asset: 'oxygen-nucleus',
      is: 'made-of',
      at: NUCLEUS,
      opens: [NUCLEUS_FROM, NUCLEUS_FROM],
      loose: true,
    },
  ],
  bounds: [-1.24, 1.24, -1.24, 1.24],
});
