import { facts, guess } from '@hkp/engine';

export const dna = facts({
  id: 'dna',
  name: 'DNA',
  say: 'The order of its rungs says how a living thing is built, and the nucleus of a human cell holds two metres of it.',
  realm: 'life',
  place: {
    // sixteen rungs, a third of a nanometre apart
    size: 5e-9,
    complexity: 0.3,
    life: { from: 4.2e9 },
    source: [
      'watson-1953',
      'alberts-2002',
      // which way it is wound, and what goes with what
      'clark-2018',
      // the order of the rungs, which can be read when it is large
      'mcnichol-2021',
      'moody-2024',
      guess('Everything alive has it, so it is taken to be as old as the ancestor they all share.'),
    ],
  },
  values: {},
  bounds: [-0.37, 0.37, -0.57, 0.57],
});
