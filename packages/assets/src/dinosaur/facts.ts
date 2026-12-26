import { facts, guess } from '@hkp/engine';

export const dinosaur = facts({
  id: 'dinosaur',
  name: 'a brontosaurus',
  say: 'It had been gone for nearly eighty million years when the last of the great dinosaurs died.',
  realm: 'life',
  place: {
    size: 7,
    complexity: 0.52,
    life: { from: 1.56e8, to: 1.45e8 },
    source: [
      'osterloff-2026',
      'renne-2013',
      'tschopp-2015',
      guess('Nobody knows how high it held its head. Seven metres goes by the rest of its body.'),
    ],
  },
  values: {},
  bounds: [-0.93, 1.38, -0.54, 0.52],
});
