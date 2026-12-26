import { facts, fromYear, guess } from '@hkp/engine';

export const painting = facts({
  id: 'painting',
  name: 'a painting in a frame',
  say: 'Colour on a flat board, made to be looked into like an open window on another place.',
  realm: 'mind',
  place: {
    size: 0.8,
    complexity: 0.81,
    // the oldest one that still has its frame
    life: { from: fromYear(60) },
    source: ['borromeo-2020', 'alberti-1435', guess('The picture in it and its size are made up.')],
  },
  values: {},
  bounds: [-0.59, 0.585, -0.45, 0.445],
});
