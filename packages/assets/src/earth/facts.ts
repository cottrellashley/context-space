import { facts, guess } from '@hkp/engine';
import { moon } from './moon.ts';
import { stops, story } from './story.ts';
import { VALUES } from './values.ts';

export const earth = facts({
  id: 'earth',
  name: 'the Earth',
  say: 'The planet we live on.',
  realm: 'matter',
  place: {
    size: 12_742_000,
    complexity: 0.2,
    // from when there is dust for it to be made of
    life: { from: 4.5679e9, rise: 5e5 },
    source: [
      'nasa-moon',
      'connelly-2012',
      guess('It is matter, and stands a little above a stone because there is so much going on in it.'),
    ],
  },
  values: VALUES,
  changes: { time: story },
  parts: [moon],
  bounds: [-0.64, 0.64, -0.54, 0.54],
  stops,
});
