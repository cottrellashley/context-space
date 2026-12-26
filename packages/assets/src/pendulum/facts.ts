import { facts, guess } from '@hkp/engine';

export const pendulum = facts({
  id: 'pendulum',
  name: 'a pendulum',
  say: 'A weight that swings from a fixed point.',
  realm: 'matter',
  place: {
    size: 1,
    complexity: 0.05,
    life: { from: 420, rise: 20 },
    source: guess('A metre long, and dated from when Galileo is said to have timed one.'),
  },
  values: { second: 0 },
  changes: {
    complexity: [
      { at: 0, id: 'one', say: 'One arm. It keeps time.', set: { second: 0 }, source: 'strogatz-2015' },
      {
        at: 1,
        id: 'two',
        say: 'Two arms. Nobody can say where it will be.',
        set: { second: 1 },
        source: 'strogatz-2015',
      },
    ],
  },
});
