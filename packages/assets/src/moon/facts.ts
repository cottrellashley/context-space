import { facts, guess } from '@hkp/engine';
import { afterwards } from '../_shared/struck.ts';
import { stops, story } from './story.ts';
import { VALUES } from './values.ts';

export const moon = facts({
  id: 'moon',
  name: 'the Moon',
  say: 'The ball of rock that goes round the Earth.',
  realm: 'matter',
  place: {
    size: 3_474_800,
    complexity: 0.1,
    // from when there is a ring round the Earth for it to come out of
    life: { from: afterwards(0.15), rise: 0.35 },
    source: ['nasa-moon', 'salmon-2012', guess('It is matter, and less goes on in it than in the Earth.')],
  },
  values: VALUES,
  changes: { time: story },
  bounds: [-0.6, 0.6, -0.5, 0.5],
  stops,
});
