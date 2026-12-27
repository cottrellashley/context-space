import type { Nature } from '../rules.ts';

/** A small nature to try things out with: a town on a river in the woods, and forest everywhere else. */
export const nature: Nature = {
  kinds: {
    oak: { high: [12, 24], wide: [8, 16], life: [150, 350], grows: 60, across: 4e6, made: 'leaf' },
    pine: { high: [14, 30], wide: [4, 8], life: [120, 250], grows: 50, across: 4e6, made: 'needle' },
    bush: { high: [0.8, 2.5], wide: [1, 2.5], life: [15, 40], grows: 6, made: 'leaf' },
    grass: { high: [0.15, 0.5], wide: [0.05, 0.12], life: [0.8, 1.2], grows: 0.15, made: 'leaf' },
    wheat: { high: [0.8, 1.2], wide: [0.04, 0.08], life: [0.8, 1.2], grows: 0.3, made: 'leaf' },
    deer: { high: [0.9, 1.2], wide: [1.4, 1.8], life: [4, 12], grows: 1.5, moves: 1, made: 'fur' },
    cow: { high: [1.2, 1.5], wide: [2, 2.4], life: [5, 15], grows: 2, moves: 0.3, made: 'fur' },
    person: { high: [1.5, 1.8], wide: [0.45, 0.6], life: [30, 70], grows: 17, moves: 1.2, made: 'skin' },
    house: { high: [7, 11], wide: [5, 9], life: [60, 160], built: true, across: 6e4 },
    farm: { high: [6, 9], wide: [9, 14], life: [50, 140], built: true, across: 1e5 },
  },
  settings: [
    {
      id: 'philadelphia-1752',
      where: { at: [-75.16, 39.95], within: 60_000 },
      from: 1700,
      to: 1800,
      relief: [2, 120],
      known: [
        {
          cover: 'water',
          wide: 800,
          line: [
            [-74.7, 40.2],
            [-74.98, 40.06],
            [-75.1, 39.97],
            [-75.135, 39.94],
            [-75.13, 39.9],
            [-75.24, 39.86],
            [-75.5, 39.72],
          ],
        },
        {
          cover: 'town',
          area: [
            [-75.15, 39.963],
            [-75.139, 39.963],
            [-75.142, 39.934],
            [-75.155, 39.934],
          ],
        },
      ],
      patches: [
        {
          ...{ cover: 'town', like: 'town', share: 0.0005, wide: 900 },
          plan: { streets: 'grid', block: [120, 90], plot: [7.5, 40], street: 15, turn: 9 },
          holds: [
            { kind: 'house', many: 2400 },
            { kind: 'person', many: 5000 },
            { kind: 'oak', many: 300 },
            { kind: 'grass', many: 5e7 },
          ],
        },
        {
          ...{ cover: 'field', like: 'field', share: 0.3, wide: 500, lies: 'low' },
          holds: [
            { kind: 'farm', many: 6 },
            { kind: 'wheat', many: 2e8 },
            { kind: 'cow', many: 25 },
            { kind: 'person', many: 12 },
            { kind: 'oak', many: 60 },
          ],
        },
        {
          ...{ cover: 'forest', like: 'wood', share: 1, wide: 900 },
          holds: [
            { kind: 'oak', many: 22_000 },
            { kind: 'pine', many: 6000 },
            { kind: 'bush', many: 40_000 },
            { kind: 'grass', many: 1e7 },
            { kind: 'deer', many: 8 },
          ],
        },
      ],
    },
    {
      id: 'woods',
      relief: [5, 300],
      patches: [
        { cover: 'grassland', share: 0.3, wide: 1500, lies: 'low', holds: [{ kind: 'grass', many: 2e8 }] },
        {
          ...{ cover: 'forest', like: 'wood', share: 1, wide: 2000 },
          holds: [
            { kind: 'oak', many: 15_000 },
            { kind: 'pine', many: 15_000 },
          ],
        },
      ],
    },
  ],
};
