import { facts, fromYear, guess } from '@hkp/engine';

export const ship = facts({
  id: 'ship',
  name: 'a trading ship',
  say: 'It carried hundreds of tons across an ocean with nothing but the wind.',
  realm: 'mind',
  place: {
    size: 55,
    complexity: 0.76,
    life: { from: fromYear(1450), rise: 50 },
    source: [
      'mariners-museum-2026',
      'batavialand-2026',
      guess('It is as high as the Batavia of 1628, and has the sails of a later ship.'),
    ],
  },
  values: {},
  bounds: [-0.79, 0.87, -0.525, 0.52],
});
