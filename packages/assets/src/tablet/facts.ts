import { facts, fromBC, guess } from '@hkp/engine';

export const tablet = facts({
  id: 'tablet',
  name: 'a clay tablet',
  say: 'Wet clay written on with the end of a reed, and first used to keep accounts.',
  realm: 'mind',
  place: {
    size: 0.1,
    complexity: 0.76,
    life: { from: fromBC(3300), rise: 100 },
    source: [
      'spar-2004',
      guess('The size is that of a tablet held in one hand. Which signs stand on it is made up.'),
    ],
  },
  values: { wedges: 0 },
  changes: {
    time: [
      {
        at: fromBC(3000),
        id: 'pictures',
        say: 'Pictures of what was counted, such as grain and fish, and marks that say how many.',
        set: { wedges: 0 },
        source: 'spar-2004',
      },
      {
        at: fromBC(2600),
        id: 'wedges',
        say: 'The signs are made of wedges now, and many of them stand for a sound.',
        set: { wedges: 1 },
        source: [
          'spar-2004',
          guess(
            'The source gives no year for the change from pictures to wedges. It says that by the middle of the third millennium BC all kinds of documents were written with them.',
          ),
        ],
      },
    ],
  },
  bounds: [-0.535, 0.53, -0.445, 0.445],
  stops: [0, fromBC(2600), fromBC(3000), fromBC(3300)],
});
