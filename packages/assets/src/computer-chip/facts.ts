import { facts, fromYear, guess } from '@hkp/engine';

export const computerChip = facts({
  id: 'computer-chip',
  name: 'a computer chip',
  say: 'The square in the middle does the work, and all the rest is wires to reach it.',
  realm: 'mind',
  place: {
    size: 0.0096,
    complexity: 0.92,
    life: { from: fromYear(1958) },
    source: ['computer-history-museum-2026', 'renesas-2026', guess('What is on the chip itself is made up.')],
  },
  values: {},
  bounds: [-0.475, 0.47, -0.475, 0.47],
});
