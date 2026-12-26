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
      'allan-2022',
      guess(
        'It is as high as the Batavia of 1628, and has the sails of a later ship. The first with three masts had a slanting sail on the last of them, and sails with three corners were set at the bow only from 1705 on.',
      ),
    ],
  },
  values: {},
  bounds: [-0.79, 0.87, -0.525, 0.52],
});
