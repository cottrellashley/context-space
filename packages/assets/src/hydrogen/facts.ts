import { facts, guess } from '@hkp/engine';
import { NUCLEUS, NUCLEUS_FROM } from '../_shared/water/parts.ts';

export const hydrogen = facts({
  id: 'hydrogen',
  name: 'an atom of hydrogen',
  say: 'One electron in a cloud, round one proton.',
  realm: 'matter',
  place: {
    size: 1.06e-10,
    complexity: 0.1,
    // 380,000 years after the beginning it was cool enough for electrons to stay with a nucleus
    life: { from: 13.79962e9, rise: 1e5 },
    source: [
      'nave-2026',
      'mohr-2025',
      'cern-2026',
      'planck-2020',
      guess(
        'It has no edge. The size is twice the distance from the nucleus at which its electron is most often found.',
      ),
    ],
  },
  values: {
    /** How far it has turned from a ball with an outline into a cloud. */
    cloud: 0,
  },
  changes: {
    scale: [
      {
        at: 36.5,
        id: 'ball',
        say: 'Atoms are often drawn as balls, but they have no edge.',
        set: { cloud: 0 },
        source: ['cordero-2008', guess('The ball is as wide as the atom is where it holds on to another.')],
      },
      {
        at: 66.25,
        id: 'cloud',
        say: 'Its one electron is a cloud. Each dot is a place where it might be found.',
        set: { cloud: 1 },
        source: 'nave-2026',
      },
      {
        at: 600,
        id: 'cut',
        say: 'Within the wavy line a great distance is left out. The proton is drawn more than a thousand times too large.',
        set: {},
        source: guess('It is drawn a fiftieth as wide as the atom, so that there is something to aim at.'),
      },
      {
        at: 1500,
        id: 'nothing',
        say: 'If the atom were as wide as a football pitch is long, the proton would be as small as a mustard seed.',
        set: {},
        source: [
          'mohr-2025',
          guess(
            'Reckoned from the two sizes, for a pitch of 105 metres. A mustard seed is one to two millimetres wide.',
          ),
        ],
      },
    ],
    between: { cloud: 'linear' },
  },
  parts: [
    {
      id: 'nucleus',
      asset: 'proton',
      is: 'made-of',
      at: NUCLEUS,
      opens: [NUCLEUS_FROM, NUCLEUS_FROM],
      loose: true,
    },
  ],
  bounds: [-1.56, 1.56, -1.56, 1.56],
});
