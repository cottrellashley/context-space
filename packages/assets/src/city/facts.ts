import { facts, fromYear, guess } from '@hkp/engine';

export const city = facts({
  id: 'city',
  name: 'a city of towers',
  say: 'A frame of metal carries the weight of a tower, and its walls only keep out the weather.',
  realm: 'mind',
  place: {
    size: 460,
    complexity: 0.63,
    // from one of the first skyscrapers to the Empire State Building
    life: { from: fromYear(1885), rise: 46 },
    source: [
      'chicago-architecture-center-2026',
      'empire-state-building-2026',
      guess(
        'The tallest tower with its mast is as high as the Empire State Building. The others are made up.',
      ),
    ],
  },
  values: {},
  bounds: [-0.745, 0.76, -0.515, 0.445],
});
