import { facts, fromYear, guess } from '@hkp/engine';

export const phone = facts({
  id: 'phone',
  name: 'a phone',
  say: 'A telephone that is also a computer, of which the first went on sale in 1994.',
  realm: 'mind',
  place: {
    size: 0.1476,
    complexity: 0.93,
    life: { from: fromYear(1994) },
    source: [
      'connelly-2014',
      'apple-2024',
      guess('It is drawn as they are now, and the first ones had buttons.'),
    ],
  },
  values: {},
  bounds: [-0.25, 0.245, -0.505, 0.5],
});
