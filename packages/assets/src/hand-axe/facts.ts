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
  values: {},
  bounds: [-0.32, 0.31, -0.52, 0.51],
});
