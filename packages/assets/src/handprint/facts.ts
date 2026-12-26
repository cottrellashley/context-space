import { facts, guess } from '@hkp/engine';

export const handprint = facts({
  id: 'handprint',
  name: 'a hand on a cave wall',
  say: 'Somebody held a hand against the rock and blew colour around it, more than sixty-seven thousand years ago.',
  realm: 'culture',
  place: {
    size: 0.2,
    complexity: 0.85,
    // the least age of the oldest that has been dated
    life: { from: 67_800 },
    source: ['oktaviana-2026', 'ornes-2014', guess('The size is that of the hand of an adult.')],
  },
  values: {},
  bounds: [-0.6, 0.6, -0.62, 0.66],
});
