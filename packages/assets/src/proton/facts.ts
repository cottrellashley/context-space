import { facts, guess } from '@hkp/engine';
import { QUARKS, QUARKS_OPEN } from '../_shared/water/parts.ts';

export const proton = facts({
  id: 'proton',
  name: 'a proton',
  say: 'A small heavy thing with a charge, in the nucleus of every atom.',
  realm: 'matter',
  place: {
    size: 1.7e-15,
    complexity: 0.1,
    life: { from: 13.8e9, rise: 1 },
    source: ['mohr-2025', 'cern-2026', 'planck-2020'],
  },
  values: {
    /** How far it has turned from a ball into three quarks. */
    inside: 0,
  },
  changes: {
    scale: [
      {
        at: 150,
        id: 'ball',
        say: 'The first protons came about within a second of the Big Bang.',
        set: { inside: 0 },
        source: 'cern-2026',
      },
      {
        at: 320,
        id: 'quarks',
        say: 'Two up quarks and one down. They are a hundredth of its weight. The rest is motion, and what holds them.',
        set: { inside: 1 },
        source: [
          'navas-2024',
          'walker-loud-2018',
          'bissey-2007',
          guess(
            'Where the three are is drawn for the eye, and the curl is how physicists draw what holds them.',
          ),
        ],
      },
    ],
    between: { inside: 'linear' },
  },
  parts: [
    { id: 'up', asset: 'up-quark', is: 'made-of', at: QUARKS[0], opens: QUARKS_OPEN, loose: true },
    { id: 'other-up', asset: 'up-quark', is: 'made-of', at: QUARKS[1], opens: QUARKS_OPEN, loose: true },
    { id: 'down', asset: 'down-quark', is: 'made-of', at: QUARKS[2], opens: QUARKS_OPEN, loose: true },
  ],
});
