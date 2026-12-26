import { facts, fromBC, guess } from '@hkp/engine';

export const boat = facts({
  id: 'boat',
  name: 'a reed boat',
  say: 'Reeds were tied into bundles and the bundles into a hull, which was kept dry with bitumen.',
  realm: 'mind',
  place: {
    size: 10,
    complexity: 0.76,
    // the settlement where the oldest one was found was lived in from some time in these five hundred years
    life: { from: fromBC(5500), rise: 500 },
    source: [
      'carter-2006',
      guess(
        'Only pieces of the bitumen are left. The size and the shape are those of reed boats that were built since.',
      ),
    ],
  },
  values: {},
  bounds: [-0.77, 0.765, -0.525, 0.49],
});
