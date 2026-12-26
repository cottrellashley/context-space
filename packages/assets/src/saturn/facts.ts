import { facts } from '@hkp/engine';

export const saturn = facts({
  id: 'saturn',
  name: 'Saturn',
  say: 'Its rings are more than a quarter of a million kilometres across, and in most places about ten metres thick.',
  realm: 'matter',
  place: {
    // without its rings
    size: 1.2e8,
    complexity: 0.1,
    life: { from: 4.56e9 },
    source: ['williams-2025', 'pds-2026', 'nasa-saturn', 'connelly-2012'],
  },
  values: {},
  bounds: [-0.58, 0.58, -0.28, 0.28],
});
