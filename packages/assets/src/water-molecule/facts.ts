import { facts, guess } from '@hkp/engine';
import { ATOMS_FROM, HYDROGENS, OXYGEN } from '../_shared/water/parts.ts';

const opens = [ATOMS_FROM, ATOMS_FROM] as const;

export const waterMolecule = facts({
  id: 'water-molecule',
  name: 'a molecule of water',
  say: 'Two atoms of hydrogen that hold on to one of oxygen.',
  realm: 'matter',
  place: {
    size: 3.2e-10,
    complexity: 0.1,
    // it needs oxygen, and there was none before the first stars had burst
    life: { from: 13.6e9, rise: 1e8 },
    source: ['chaplin-2021', 'whalen-2025'],
  },
  values: {
    /** How far its balls have turned into one cloud. */
    cloud: 0,
  },
  changes: {
    scale: [
      {
        at: 110,
        id: 'balls',
        say: 'Two small atoms of hydrogen hold on to a larger one of oxygen, always at nearly the same angle.',
        set: { cloud: 0 },
        source: ['chaplin-2021', 'cordero-2008'],
      },
      {
        at: 200,
        id: 'cloud',
        say: 'In truth there are no balls. There are ten electrons, and they are most often near the oxygen.',
        set: { cloud: 1 },
        source: [
          'chaplin-2021',
          'clementi-1963',
          'nave-2026',
          guess(
            'Each atom has the cloud it has by itself. In a molecule they lean a little more to the oxygen.',
          ),
        ],
      },
    ],
    between: { cloud: 'linear' },
  },
  parts: [
    { id: 'oxygen', asset: 'oxygen', is: 'made-of', at: OXYGEN, opens },
    { id: 'hydrogen', asset: 'hydrogen', is: 'made-of', at: HYDROGENS[0], opens },
    { id: 'other-hydrogen', asset: 'hydrogen', is: 'made-of', at: HYDROGENS[1], opens },
  ],
  bounds: [-0.76, 0.76, -0.56, 0.68],
});
