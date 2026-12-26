import { facts, guess, type Part } from '@hkp/engine';
import { crowd, crowdAt, SIZE } from './crowd.ts';

/** From this height on, in pixels, each molecule is a thing of its own and not only a part of this drawing. */
export const OPENS = 2400;

export const drop = facts({
  id: 'drop',
  name: 'a drop of water',
  say: 'A little water that holds itself together.',
  realm: 'matter',
  place: {
    size: 5.7e-3,
    complexity: 0.1,
    // The oldest water that has left its mark. It ran in small worlds of ice and rock, before there was an Earth.
    life: { from: 4.5634e9, rise: 1e6 },
    source: [
      'fujiya-2012',
      'trigo-rodriguez-2019',
      'berry-2015',
      guess('The size is worked out from the shape, for water at 20 degrees.'),
    ],
  },
  values: {
    /** How far the water has come apart into molecules. */
    apart: 0,
  },
  changes: {
    scale: [
      {
        at: 700,
        id: 'whole',
        say: 'It hangs by its own surface, as if it had a skin.',
        set: { apart: 0 },
        source: 'berry-2015',
      },
      {
        at: 800,
        id: 'cut',
        say: 'Within the wavy line a great distance is left out. The water comes apart into molecules.',
        set: {},
        source: guess('A molecule is drawn six hundred thousand times too large, or nobody would see it.'),
      },
      {
        at: 1400,
        id: 'molecules',
        say: 'If one molecule were as large as a penny, the drop would reach from London to Paris.',
        set: { apart: 1 },
        source: [
          'royal-mint-2026',
          guess('Reckoned from the two sizes. From London to Paris it is 344 kilometres.'),
        ],
      },
      {
        at: 2400,
        id: 'holding',
        say: 'They hold on to each other and let go. One hold lasts about a millionth of a millionth of a second.',
        set: {},
        source: [
          'mit-2003',
          'eaves-2005',
          'skinner-2013',
          guess('Here they are slowed down some seventy million million times, so that it can be seen.'),
        ],
      },
    ],
    between: { apart: 'linear' },
  },
  /** They are laid out when the drop is first looked at, and not when the library is read. */
  get parts(): readonly Part[] {
    return crowd().map(({ turn }, i) => ({
      id: `molecule-${i + 1}`,
      asset: 'water-molecule',
      is: 'made-of',
      at: ({ seconds }) => {
        const { places } = crowdAt(seconds);
        return { x: places[2 * i]!, y: places[2 * i + 1]!, size: SIZE, turn };
      },
      opens: [OPENS, OPENS],
      loose: true,
    }));
  },
  bounds: [-0.62, 0.62, -0.63, 0.52],
});
