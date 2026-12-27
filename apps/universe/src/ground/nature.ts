import type { LonLat, Nature } from '@hkp/grow';
import type { models } from './models.ts';

/**
 * What grew and stood round Philadelphia at two dates, written down as rules that the ground is grown from. It stands in
 * until the records of nature are there. Places are told by where they are today, also 66 million years ago. For that date
 * the river and the sea are made up, and so is which plant stood where.
 */
const DELAWARE: readonly LonLat[] = [
  [-74.77, 40.2],
  [-74.86, 40.09],
  [-75.03, 40.02],
  [-75.095, 40.009],
  [-75.117, 39.98],
  [-75.13, 39.959],
  [-75.133, 39.943],
  [-75.133, 39.924],
  [-75.146, 39.901],
  [-75.197, 39.883],
  [-75.262, 39.868],
  [-75.396, 39.807],
  [-75.5, 39.73],
  [-75.56, 39.65],
  [-75.5, 39.4],
];
const SCHUYLKILL: readonly LonLat[] = [
  [-75.35, 40.11],
  [-75.232, 40.032],
  [-75.205, 39.998],
  [-75.183, 39.973],
  [-75.182, 39.954],
  [-75.19, 39.937],
  [-75.202, 39.921],
  [-75.195, 39.886],
];
/** The same line with its corners cut off, twice, so that a river bends and does not turn on the spot. */
function bends(line: readonly LonLat[]): readonly LonLat[] {
  let now = line;
  for (let k = 0; k < 2; k++) {
    const last = now.length - 1;
    const between = (i: number, u: number): LonLat => [
      now[i]![0] + (now[i + 1]![0] - now[i]![0]) * u,
      now[i]![1] + (now[i + 1]![1] - now[i]![1]) * u,
    ];
    now = [now[0]!, ...now.slice(1).flatMap((_, i) => [between(i, 0.25), between(i, 0.75)]), now[last]!];
  }
  return now;
}
const PHILADELPHIA: LonLat = [-75.156, 39.951];

export const nature: Nature = {
  kinds: {
    'white oak': { high: [17, 27], wide: [12, 18], life: [200, 400], grows: 70, across: 9000, made: 'leaf' },
    'tulip tree': { high: [24, 36], wide: [10, 14], life: [150, 300], grows: 60, across: 9000, made: 'leaf' },
    chestnut: { high: [18, 28], wide: [11, 16], life: [150, 350], grows: 60, across: 9000, made: 'leaf' },
    hemlock: { high: [15, 26], wide: [6, 9], life: [200, 450], grows: 80, across: 9000, made: 'needle' },
    bush: { high: [0.8, 2.4], wide: [1, 2.4], life: [15, 40], grows: 6, made: 'leaf' },
    clover: { high: [0.1, 0.3], wide: [0.25, 0.45], life: [2, 5], grows: 0.3, made: 'leaf' },
    fern: { high: [0.4, 0.8], wide: [0.8, 1.3], life: [10, 30], grows: 3, made: 'leaf' },
    grass: { high: [0.15, 0.5], wide: [0.3, 0.5], life: [3, 6], grows: 0.3, made: 'leaf' },
    wheat: { high: [0.8, 1.2], wide: [0.3, 0.5], life: [0.8, 1.2], grows: 0.3, made: 'leaf' },
    'brick house': { high: [9, 12.5], wide: [5.4, 8.5], life: [60, 160], built: true, across: 9000 },
    farmhouse: { high: [7, 9.5], wide: [8, 12], life: [50, 140], built: true, across: 12_000 },
    'relative of the plane tree': {
      high: [14, 24],
      wide: [10, 15],
      life: [100, 250],
      grows: 50,
      across: 9000,
      made: 'leaf',
    },
    'relative of the redwood': {
      high: [24, 42],
      wide: [7, 11],
      life: [300, 900],
      grows: 90,
      across: 9000,
      made: 'needle',
    },
    palm: { high: [6, 14], wide: [5, 7], life: [40, 90], grows: 25, across: 6000, made: 'leaf' },
    'relative of the magnolia': {
      high: [9, 16],
      wide: [7, 11],
      life: [80, 200],
      grows: 40,
      across: 9000,
      made: 'leaf',
    },
    'tree fern': { high: [1.2, 3], wide: [2, 3.4], life: [30, 80], grows: 15, made: 'leaf' },
    'low flowering plant': { high: [0.15, 0.5], wide: [0.4, 0.7], life: [2, 6], grows: 0.5, made: 'leaf' },
  },
  settings: [
    {
      id: 'philadelphia-1752',
      where: { at: PHILADELPHIA, within: 150_000 },
      from: 1681,
      to: 1826,
      relief: [2, 70],
      known: [
        { cover: 'water', wide: 820, line: bends(DELAWARE) },
        { cover: 'water', wide: 130, line: bends(SCHUYLKILL) },
        {
          cover: 'town',
          area: [
            [-75.15, 39.961],
            [-75.1372, 39.961],
            [-75.1385, 39.943],
            [-75.15, 39.943],
          ],
        },
      ],
      patches: [
        {
          ...{ cover: 'town', like: 'town', share: 0.0004, wide: 900 },
          plan: { streets: 'grid', block: [130, 95], plot: [7.9, 40], street: 14, turn: 0 },
          holds: [
            { kind: 'brick house', many: 2600 },
            { kind: 'white oak', many: 250 },
            { kind: 'grass', many: 4e5 },
          ],
        },
        {
          ...{ cover: 'field', like: 'field', share: 0.34, wide: 900, lies: 'low' },
          holds: [
            { kind: 'farmhouse', many: 5 },
            { kind: 'wheat', many: 3e6 },
            { kind: 'white oak', many: 60 },
            { kind: 'bush', many: 200 },
          ],
        },
        {
          ...{ cover: 'pasture', share: 0.3, wide: 700 },
          holds: [
            { kind: 'white oak', many: 120 },
            { kind: 'tulip tree', many: 60 },
            { kind: 'bush', many: 900 },
            { kind: 'grass', many: 2.4e6 },
            { kind: 'clover', many: 6e5 },
            { kind: 'fern', many: 1.5e5 },
          ],
        },
        {
          ...{ cover: 'forest', like: 'wood', share: 1, wide: 900 },
          holds: [
            { kind: 'white oak', many: 5200 },
            { kind: 'tulip tree', many: 3100 },
            { kind: 'chestnut', many: 3100 },
            { kind: 'hemlock', many: 1300 },
            { kind: 'bush', many: 22_000 },
            { kind: 'fern', many: 6e5 },
            { kind: 'grass', many: 8e5 },
          ],
        },
      ],
    },
    {
      id: 'philadelphia-66',
      where: { at: PHILADELPHIA, within: 150_000 },
      from: -7.4e7,
      to: -6.6048e7,
      relief: [1, 40],
      known: [
        {
          ...{ cover: 'water', wide: 150 },
          line: bends([
            [-75.262, 40.014],
            [-75.198, 39.983],
            [-75.169, 39.9645],
            [-75.151, 39.959],
            [-75.1478, 39.949],
            [-75.153, 39.94],
            [-75.138, 39.929],
            [-75.107, 39.9186],
            [-75.05, 39.893],
          ]),
        },
        {
          ...{ cover: 'water', wide: 22_000 },
          line: bends([
            [-74.453, 40.419],
            [-74.851, 40.032],
            [-74.98, 39.843],
            [-75.133, 39.609],
            [-75.625, 39.321],
          ]),
        },
      ],
      patches: [
        {
          ...{ cover: 'clearing', share: 0.16, wide: 500 },
          holds: [
            { kind: 'palm', many: 300 },
            { kind: 'tree fern', many: 9000 },
            { kind: 'fern', many: 7e5 },
            { kind: 'low flowering plant', many: 6e5 },
          ],
        },
        {
          ...{ cover: 'forest', like: 'wood', share: 1, wide: 900 },
          holds: [
            { kind: 'relative of the plane tree', many: 4800 },
            { kind: 'relative of the redwood', many: 2600 },
            { kind: 'relative of the magnolia', many: 4200 },
            { kind: 'palm', many: 1500 },
            { kind: 'tree fern', many: 16_000 },
            { kind: 'fern', many: 6e5 },
            { kind: 'low flowering plant', many: 3e5 },
          ],
        },
      ],
    },
  ],
};

/** How each kind is drawn: its shape, and how green it is. */
export const looks: Readonly<
  Record<string, { readonly shape: keyof typeof models | 'house'; readonly green: number }>
> = {
  'white oak': { shape: 'broadleaf', green: 0.75 },
  'tulip tree': { shape: 'broadleaf', green: 0.95 },
  chestnut: { shape: 'broadleaf', green: 0.85 },
  hemlock: { shape: 'conifer', green: 1 },
  bush: { shape: 'broadleaf', green: 0.8 },
  clover: { shape: 'herb', green: 1 },
  fern: { shape: 'fern', green: 1 },
  grass: { shape: 'grass', green: 0.9 },
  wheat: { shape: 'grass', green: 0 },
  'brick house': { shape: 'house', green: 0 },
  farmhouse: { shape: 'house', green: 0 },
  'relative of the plane tree': { shape: 'broadleaf', green: 0.9 },
  'relative of the redwood': { shape: 'conifer', green: 1 },
  palm: { shape: 'palm', green: 1 },
  'relative of the magnolia': { shape: 'broadleaf', green: 1 },
  'tree fern': { shape: 'fern', green: 0.95 },
  'low flowering plant': { shape: 'herb', green: 0.9 },
};
