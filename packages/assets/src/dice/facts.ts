import { facts, fromBC, guess } from '@hkp/engine';

export const dice = facts({
  id: 'dice',
  name: 'a pair of dice',
  say: 'Two dice can fall in thirty-six ways, and six of them add up to seven.',
  realm: 'maths',
  place: {
    size: 0.03,
    complexity: 0.87,
    // the oldest with six numbered sides that are known, from the north of Iraq
    life: { from: fromBC(3000) },
    source: ['david-1955', guess('The size is that of two common dice.')],
  },
  values: {},
  bounds: [-0.56, 0.605, -0.465, 0.55],
});
