import type { Ago } from '@hkp/engine';

/** One stretch of a story: from when to when, what it follows, and one plain sentence. */
export interface Stretch {
  readonly from: Ago;
  readonly subject: string;
  readonly say: string;
}
export interface Story {
  readonly id: string;
  readonly name: string;
  /** From the oldest. Each stretch ends where the next begins. */
  readonly track: readonly Stretch[];
  /** Where time slows down for this story. */
  readonly stops: readonly Ago[];
}

// every story is the same one at the start, and they part where the things in them parted
const SKY: readonly Stretch[] = [
  { from: 13.8e9, subject: 'atom', say: 'The first atoms are hydrogen and helium.' },
  { from: 13.4e9, subject: 'galaxy', say: 'Stars gather in a swarm, and the swarm settles into a disc.' },
  {
    from: 4.572e9,
    subject: 'system',
    say: 'A cloud falls together, turns, and flattens. The giants gather first.',
  },
  {
    from: 4.54e9,
    subject: 'earth',
    say: 'A young planet strikes it, and the Moon gathers from what is thrown off.',
  },
];
const LIFE: readonly Stretch[] = [
  ...SKY,
  { from: 4.35e9, subject: 'dna', say: 'A molecule that is copied, and carries what it is to the copy.' },
  {
    from: 3.75e9,
    subject: 'cell',
    say: 'A skin with chemistry inside it. For three thousand million years this is all that lives.',
  },
  {
    from: 1.7e9,
    subject: 'cell',
    say: 'Some cells now keep their DNA in a kernel, and other cells live inside them.',
  },
];
const BODY: readonly Stretch[] = [
  { from: 5.9e8, subject: 'creature', say: 'An animal with a front and a back.' },
  { from: 5.2e8, subject: 'creature', say: 'It has a rod along its back, and it swims.' },
  { from: 3.9e8, subject: 'creature', say: 'Fins become legs, and it leaves the water.' },
];
const AFTER: readonly Stretch[] = [
  { from: 2.3e8, subject: 'creature', say: 'Our own line is small, and lives beside the dinosaurs.' },
  { from: 6.6e7, subject: 'creature', say: 'The dinosaurs are gone, but for the birds. It climbs trees.' },
  { from: 5e6, subject: 'creature', say: 'It stands up and walks on two legs.' },
  { from: 3e5, subject: 'creature', say: 'People.' },
];
const DEEP = [13.7996e9, 1.35e10, 1.0e10, 4.57e9, 4.56e9, 4.495e9, 4.3e9, 3.8e9, 1.6e9, 5.4e8] as const;
const stops = (...own: number[]): number[] => [...own, ...DEEP, 13.8e9].sort((a, b) => a - b);

export const stories: readonly Story[] = [
  {
    id: 'cosmos',
    name: 'The cosmos',
    track: [
      ...SKY,
      { from: 4.3e9, subject: 'earth', say: 'The rock hardens, and it rains until there is a sea.' },
      { from: 7.2e8, subject: 'earth', say: 'Ice comes down nearly to the equator, twice.' },
      { from: 5.8e8, subject: 'earth', say: 'The continents drift together and apart.' },
      { from: 5e4, subject: 'earth', say: 'The Earth as we know it.' },
    ],
    stops: stops(0, 2e4, 6.6e7, 2.5e8, 6.8e8, 2.4e9),
  },
  {
    id: 'life',
    name: 'Life',
    track: [...LIFE, ...BODY, ...AFTER],
    stops: stops(0, 3e5, 4e6, 2.5e7, 6.6e7, 1.5e8, 2.3e8, 3.75e8),
  },
  {
    id: 'civilisation',
    name: 'Civilisation',
    track: [
      ...LIFE,
      ...BODY,
      ...AFTER,
      { from: 1.15e4, subject: 'city', say: 'A few houses, in one place all year, beside the first fields.' },
      { from: 6000, subject: 'city', say: 'The first cities, with a temple in the middle.' },
      { from: 800, subject: 'city', say: 'A town of roofs.' },
      { from: 140, subject: 'city', say: 'Steel frames and lifts let it grow upwards.' },
    ],
    stops: stops(0, 60, 140, 700, 3000, 6000, 1.2e4, 3e5, 6.6e7),
  },
  {
    id: 'mind',
    name: 'The mind',
    track: [
      ...LIFE,
      { from: 5.9e8, subject: 'creature', say: 'An animal with a front and a back.' },
      { from: 4.9e8, subject: 'brain', say: 'A swelling at the front end of a nerve, and nearly smooth.' },
      { from: 8e7, subject: 'brain', say: 'Its surface folds, so that more of it fits.' },
      { from: 2e6, subject: 'brain', say: 'In our own line it grows to three times the size.' },
    ],
    stops: stops(0, 2e5, 2e6, 2e7, 9e7, 2.3e8),
  },
  {
    id: 'mathematics',
    name: 'Mathematics',
    track: [
      ...LIFE,
      { from: 5.9e8, subject: 'creature', say: 'An animal with a front and a back.' },
      { from: 4.9e8, subject: 'brain', say: 'Nothing counts yet, as far as anybody knows.' },
      {
        from: 5000,
        subject: 'polyhedron',
        say: 'Twelve faces turn into twenty. Ideas like this have no size and no place.',
      },
    ],
    stops: stops(0, 400, 2300, 5000, 3e5, 6.6e7),
  },
];

export const at = (story: Story, ago: Ago): Stretch =>
  story.track.findLast((s) => s.from >= ago) ?? story.track[0]!;
