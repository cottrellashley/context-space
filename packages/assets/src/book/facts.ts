import { facts, fromYear, guess } from '@hkp/engine';

export const book = facts({
  id: 'book',
  name: 'a book',
  say: 'Pages joined along one edge, so that it opens at any place, which a roll does not.',
  realm: 'mind',
  place: {
    size: 0.25,
    complexity: 0.75,
    // the oldest piece of one is from about this year, and by the fourth century books were no longer rolls
    life: { from: fromYear(100), rise: 250 },
    source: [
      'ohogan-2015',
      // the words that are written in it
      'heath-1908',
      guess('The size is that of a page as wide as a hand is long.'),
    ],
  },
  values: {},
  bounds: [-0.62, 0.615, -0.42, 0.37],
});
