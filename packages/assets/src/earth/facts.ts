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
    // all of the dust that it was made of is there when its story begins, and has come in the half million years before
    life: { from: 4.5684e9, rise: 5e5 },
    source: [
      'nasa-moon',
      'connelly-2012',
      guess('It is matter, and stands a little above a stone because there is so much going on in it.'),
    ],
  },
  values: VALUES,
  changes: { time: story },
  parts: [moon],
  // with room for the Moon on its way round
  bounds: [-0.64, 0.64, -0.64, 0.64],
  stops,
});
