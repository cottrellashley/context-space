import { facts } from '@hkp/engine';

export const sun = facts({
  id: 'sun',
  name: 'the Sun',
  say: 'Each second it turns about four million tonnes of itself into light.',
  realm: 'matter',
  place: {
    size: 1.3914e9,
    complexity: 0.1,
    // it drew itself together for forty million years, and then it burned as steadily as it does now
    life: { from: 4.57e9, rise: 4e7 },
    source: ['williams-2024', 'connelly-2012', 'christensen-dalsgaard-2021'],
  },
  values: {},
  bounds: [-0.57, 0.57, -0.57, 0.57],
});
