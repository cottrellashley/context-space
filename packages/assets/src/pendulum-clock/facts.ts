import { facts, fromYear, guess } from '@hkp/engine';

export const pendulumClock = facts({
  id: 'pendulum-clock',
  name: 'a pendulum clock',
  say: 'A pendulum a metre long takes a second to swing across, and the clock counts the swings.',
  realm: 'matter',
  place: {
    size: 2.04,
    complexity: 0.78,
    life: { from: fromYear(1656) },
    source: [
      'vincent-2003',
      'science-museum-2026',
      guess('It is drawn as the tall clocks were some twenty years after the first one.'),
    ],
  },
  values: {},
  bounds: [-0.245, 0.24, -0.53, 0.485],
});
