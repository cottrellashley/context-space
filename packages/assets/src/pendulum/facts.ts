import { facts, fromYear, guess } from '@hkp/engine';

/** How tall it is. A pendulum swings as fast as its arm is long, so the true size is part of how it moves. */
export const METRES = 1.1;

export const pendulum = facts({
  id: 'pendulum',
  name: 'a pendulum',
  say: 'A weight that swings from a fixed point.',
  realm: 'matter',
  place: {
    size: METRES,
    complexity: 0.05,
    // the first book to tell of an instrument that keeps time by one, and Galileo's letter on why it does
    life: { from: fromYear(1602) },
    source: ['lemos-2026', guess('It is as tall as one that beats seconds, with room for it to swing.')],
  },
  values: {
    /** How much there is of a second arm, from none to one as long and as heavy as the first. */
    second: 0,
  },
  changes: {
    complexity: [
      {
        at: 0,
        id: 'one',
        say: 'One arm. It keeps time: as the swings grow smaller, each still takes a second.',
        set: { second: 0 },
        source: 'agnoli-2004',
      },
      {
        at: 0.3,
        id: 'bud',
        say: 'A second arm has grown out of the weight. It wavers, and can still be foretold.',
        set: {},
        source: guess('By the equations it is drawn with, two let go a hair apart stay a hair apart.'),
      },
      {
        at: 0.65,
        id: 'parted',
        say: 'The second arm is longer. Let go twice, a hair apart, it goes two ways.',
        set: {},
        source: guess('By the equations it is drawn with, two let go a hair apart soon part.'),
      },
      {
        at: 1,
        id: 'two',
        say: 'Two arms of the same length. Nobody can say where it will be in ten seconds.',
        set: { second: 1 },
        source: 'shinbrot-1992',
      },
    ],
    between: { second: 'linear' },
  },
  bounds: [-0.66, 0.66, -0.72, 0.52],
});
