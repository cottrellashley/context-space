import { facts, guess } from '@hkp/engine';

export const jellyfish = facts({
  id: 'jellyfish',
  name: 'a jellyfish',
  say: 'It has no brain, no heart and no blood, and it has swum in the sea for half a billion years.',
  realm: 'life',
  place: {
    size: 0.16,
    complexity: 0.34,
    // the age of the oldest of which there is no doubt
    life: { from: 5.05e8 },
    source: [
      'moon-2023',
      'noaa-2026',
      guess(
        'The size is that of one with a bell as wide as a hand. There are much smaller and much larger ones.',
      ),
    ],
  },
  values: {},
  bounds: [-0.41, 0.41, -0.52, 0.55],
});
