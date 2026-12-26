import { facts, fromBC, guess } from '@hkp/engine';

export const tokens = facts({
  id: 'tokens',
  name: 'tokens for counting',
  say: 'Each shape of clay stood for an amount of something, four thousand years before there was writing.',
  realm: 'maths',
  place: {
    size: 0.042,
    complexity: 0.87,
    life: { from: fromBC(7500) },
    source: ['schmandt-besserat-2026', guess('Which marks they carry is made up.')],
  },
  values: {},
  bounds: [-0.55, 0.545, -0.47, 0.485],
});
