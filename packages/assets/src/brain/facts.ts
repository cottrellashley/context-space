import { facts, guess } from '@hkp/engine';

export const brain = facts({
  id: 'brain',
  name: 'a human brain',
  say: "It is a fiftieth of the body's weight, and uses a fifth of its energy.",
  realm: 'mind',
  place: {
    size: 0.15,
    complexity: 0.58,
    // by then it was as large as ours
    life: { from: 3e5 },
    source: [
      'neubauer-2018',
      'raichle-2002',
      guess('The size is that of the brain of an adult, which is about seventeen centimetres long.'),
    ],
  },
  values: { round: 1 },
  changes: {
    time: [
      {
        at: 3e5,
        id: 'long',
        say: 'It is as large as ours already, but it is longer and flatter.',
        set: { round: 0 },
        source: ['neubauer-2018', guess('How much flatter it was is drawn by eye.')],
      },
      {
        at: 3.5e4,
        id: 'round',
        say: 'It has become as round as ours. That took more than two hundred thousand years.',
        set: { round: 1 },
        source: 'neubauer-2018',
      },
    ],
  },
  bounds: [-0.56, 0.6, -0.49, 0.53],
});
