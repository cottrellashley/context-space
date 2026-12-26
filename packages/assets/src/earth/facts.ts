import { facts, guess } from '@hkp/engine';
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
    life: { from: 4.567e9, rise: 4e6 },
    source: [
      'nasa-moon',
      'connelly-2012',
      guess('It is matter, and stands a little above a stone because there is so much going on in it.'),
    ],
  },
  values: VALUES,
  changes: { time: story },
  bounds: [-0.64, 0.64, -0.54, 0.54],
  stops,
});
