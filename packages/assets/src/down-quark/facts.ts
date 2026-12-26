import { facts, guess } from '@hkp/engine';

export const downQuark = facts({
  id: 'down-quark',
  name: 'a down quark',
  say: 'The heavier of the two kinds of quark that protons and neutrons are made of.',
  realm: 'matter',
  place: {
    size: 8.6e-19,
    complexity: 0.1,
    life: { from: 13.8e9, rise: 1 },
    source: [
      'zeus-2016',
      'navas-2024',
      'cern-2026',
      'planck-2020',
      guess('It may have no size at all. This is the most it could be.'),
    ],
  },
  values: {},
  changes: {
    scale: [
      {
        at: 60,
        id: 'point',
        say: 'However near you come it is a point. Nobody has found that it has a size.',
        set: {},
        source: 'zeus-2016',
      },
    ],
  },
  bounds: [-0.5, 1.3, -0.5, 0.5],
});
