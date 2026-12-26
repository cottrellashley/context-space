import { facts, guess } from '@hkp/engine';

export const leaf = facts({
  id: 'leaf',
  name: 'a leaf',
  say: 'It makes sugar out of water, air and sunlight, and gives off the oxygen that animals breathe.',
  realm: 'life',
  place: {
    size: 0.1,
    complexity: 0.31,
    // plants lived on land without leaves for forty million years, and then broad ones spread
    life: { from: 4e8, rise: 4e7 },
    source: ['beerling-2001', 'clark-2018', guess('The size is that of the leaf of a beech.')],
  },
  values: {},
  bounds: [-0.45, 0.41, -0.52, 0.55],
});
