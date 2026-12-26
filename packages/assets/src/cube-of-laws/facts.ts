import { facts, fromYear } from '@hkp/engine';

export const cubeOfLaws = facts({
  id: 'cube-of-laws',
  name: 'the cube of physical theories',
  say: 'Take in the speed of light, the quantum and gravity one at a time, and each corner is a theory of physics.',
  realm: 'matter',
  place: {
    size: null,
    complexity: 0.02,
    // Bronstein set the theories out by the three constants, and others made a cube of it later
    life: { from: fromYear(1933) },
    source: ['christian-1998', 'okun-2001', 'oriti-2018'],
  },
  values: {},
  bounds: [-0.495, 0.49, -0.515, 0.51],
});
