import { facts, guess } from '@hkp/engine';
import { QUARKS, QUARKS_OPEN } from '../_shared/water/parts.ts';

export const neutron = facts({
  id: 'neutron',
  name: 'a neutron',
  say: 'A small heavy thing with no charge, in the nucleus of nearly every atom.',
  realm: 'matter',
  place: {
    size: 1.7e-15,
    complexity: 0.1,
    life: { from: 13.8e9, rise: 1 },
    source: ['cern-2026', 'planck-2020', guess('It is taken to be as wide as a proton.')],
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
        say: 'By itself it would fall apart in about a quarter of an hour. In a nucleus it can last for ever.',
        set: { inside: 0 },
        source: 'nist-2014',
      },
      {
        at: 320,
        id: 'quarks',
        say: 'Two down quarks and one up. Their charges add up to nothing.',
        set: { inside: 1 },
        source: [
          'navas-2024',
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
    { id: 'down', asset: 'down-quark', is: 'made-of', at: QUARKS[1], opens: QUARKS_OPEN, loose: true },
    { id: 'other-down', asset: 'down-quark', is: 'made-of', at: QUARKS[2], opens: QUARKS_OPEN, loose: true },
  ],
});
