import { facts, guess } from '@hkp/engine';

export const cell = facts({
  id: 'cell',
  name: 'a cell',
  say: 'Everything alive is made of cells, and every cell comes from another cell.',
  realm: 'life',
  place: {
    size: [
      [2.05e9, 1e-6],
      [1.65e9, 1e-5],
    ],
    complexity: 0.31,
    life: { from: 4.2e9 },
    source: [
      'clark-2018',
      'moody-2024',
      guess('The ancestor that all living things share was a cell, and nothing is known of any before it.'),
    ],
  },
  values: { rooms: 1 },
  changes: {
    time: [
      {
        at: 4.2e9,
        id: 'loose',
        say: 'The first cells have no rooms in them. The DNA lies loose in the middle.',
        set: { rooms: 0 },
        source: ['moody-2024', 'clark-2018'],
      },
      {
        at: 2.05e9,
        id: 'alone',
        say: 'For two billion years, as far as anybody can tell, there is no other kind.',
        set: { rooms: 0 },
        source: 'betts-2018',
      },
      {
        at: 1.65e9,
        id: 'rooms',
        say: 'Some cells now have rooms. One holds the DNA. The ones that burn the food were once cells themselves.',
        set: { rooms: 1 },
        source: [
          'miao-2024',
          'betts-2018',
          // what is in such a cell, down to the holes in the wall of the nucleus
          'clark-2018',
          guess(
            'Nobody knows whether the room for the DNA came first or the guest did. Here they come together.',
          ),
        ],
      },
    ],
  },
  bounds: [-0.63, 0.63, -0.52, 0.52],
});
