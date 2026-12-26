import { facts, guess } from '@hkp/engine';

export const snowflake = facts({
  id: 'snowflake',
  name: 'a snowflake',
  say: 'Its six arms are alike because they grew through the same air at the same time.',
  realm: 'matter',
  place: {
    size: 0.0025,
    complexity: 0.11,
    // the oldest signs of ice on the Earth
    life: { from: 2.9e9 },
    source: [
      'hofmann-2023',
      'libbrecht-2019',
      guess('The size is that of a common one, a few millimetres across.'),
    ],
  },
  values: {},
  bounds: [-0.52, 0.52, -0.52, 0.52],
});
