import { facts, guess } from '@hkp/engine';

export const handAxe = facts({
  id: 'hand-axe',
  name: 'a hand axe',
  say: 'Such tools were made for a million and a half years, by people who were not yet like us.',
  realm: 'mind',
  place: {
    size: 0.13,
    complexity: 0.7,
    // the age of the oldest that have been found
    life: { from: 1.76e6 },
    source: ['delatorre-2016', 'lepre-2011', guess('The size is that of one that fills a hand.')],
  },
  values: { fine: 1 },
  changes: {
    time: [
      {
        at: 1.76e6,
        id: 'rough',
        say: 'The first are rough. About ten flakes were struck off, and the rest was left as it was.',
        set: { fine: 0 },
        source: ['beyene-2013', guess('Where the flakes are missing from the first ones is drawn by eye.')],
      },
      {
        at: 8.5e5,
        id: 'fine',
        say: 'Now more than twenty are struck off, and the two sides are alike.',
        set: { fine: 1 },
        source: 'beyene-2013',
      },
    ],
  },
  bounds: [-0.32, 0.31, -0.52, 0.51],
});
