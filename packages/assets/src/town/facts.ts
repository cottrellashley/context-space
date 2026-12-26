import { facts, fromBC, guess } from '@hkp/engine';

export const town = facts({
  id: 'town',
  name: 'a town around its temple',
  say: 'A hundred steps led straight up a hill of mud brick that had been built for a god.',
  realm: 'mind',
  place: {
    size: 30,
    complexity: 0.63,
    life: { from: fromBC(2500), to: fromBC(500), rise: 400 },
    source: [
      'met-2002',
      'woolley-1924',
      guess(
        'It is as high as the ziggurat at Ur, and ends when the last ones were built. The houses are made up.',
      ),
    ],
  },
  values: {},
  bounds: [-0.785, 0.78, -0.49, 0.445],
});
