import { facts, fromBC, guess } from '@hkp/engine';

export const coins = facts({
  id: 'coins',
  name: 'coins',
  say: 'The stamp on a coin is a promise of what it is worth, and so nobody has to weigh it.',
  realm: 'mind',
  place: {
    size: 0.045,
    complexity: 0.77,
    life: { from: fromBC(650), rise: 100 },
    source: [
      'kroll-2010',
      guess(
        'The source gives the century and not the year. The coins are drawn two and a half centimetres across.',
      ),
    ],
  },
  values: {},
  bounds: [-0.535, 0.525, -0.365, 0.51],
});
