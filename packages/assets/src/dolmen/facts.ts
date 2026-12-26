import { facts, fromBC, guess } from '@hkp/engine';

export const dolmen = facts({
  id: 'dolmen',
  name: 'a tomb of stones',
  say: 'Three standing stones carry a fourth, and there was once a mound of earth over them all.',
  realm: 'mind',
  place: {
    size: 3.7,
    complexity: 0.5,
    life: { from: fromBC(4500), rise: 300 },
    source: ['schulz-paulsson-2019', 'cadw-2026', guess('The outlines of the stones are made up.')],
  },
  values: {},
  bounds: [-0.77, 0.765, -0.37, 0.48],
});
