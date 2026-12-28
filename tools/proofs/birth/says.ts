/** What the page says along the line of time, from each date on. */
export interface Said {
  /** A date, or hours since the great impact. */
  readonly from: string | number;
  readonly what: string;
  /** What is disputed or chosen about it. */
  readonly or?: string;
}

const ONE_WAY = 'This is one way it may have gone. The true paths are not known.';
const RINGS = 'The great rings are where they truly lie. The small craters are placed by chance.';

export const SAYS: readonly Said[] = [
  {
    from: '4568.09 Ma',
    what: 'The cloud has fallen in. Most of it is in the Sun, and the rest turns round it as a disc of gas and dust.',
    or: 'The date is disputed. Some put all of this a million years later.',
  },
  {
    from: '4567.3 Ma',
    what: 'Out where it is cold, pebbles gather into a core twenty times as heavy as the Earth. It is the start of Jupiter.',
  },
  {
    from: '4566.5 Ma',
    what: 'Jupiter pulls in gas faster and faster, and begins to clear a lane in the disc.',
  },
  {
    from: '4566 Ma',
    what: 'Jupiter has cleared its lane. Dust piles up at the edges, and new worlds begin there.',
    or: 'When it did so is disputed. It may have been one or two million years later.',
  },
  {
    from: '4565.2 Ma',
    what: 'The gas near the Sun is running out. A hollow opens in the middle and grows.',
  },
  {
    from: '4564.1 Ma',
    what: 'The gas has gone. Small worlds are left round the Sun. Their paths cross, and they run into one another.',
    or: ONE_WAY,
  },
  {
    from: '4550 Ma',
    what: 'Each blow leaves fewer worlds, and heavier ones. The blue line becomes the Earth.',
    or: ONE_WAY,
  },
  {
    from: -40 * 24,
    what: 'Two of the young worlds are falling towards each other. One is almost the Earth. The other is about as heavy as Mars.',
    or: 'When this happened is disputed. It may have been more than a hundred million years later.',
  },
  {
    from: 0,
    what: 'They meet at nine kilometres a second, and the rock between them melts.',
    or: 'How it happened is disputed. This is the blow that has been worked out most often.',
  },
  {
    from: 0.7,
    what: 'The smaller world is torn open. Its rock flies on past the Earth as a glowing arm.',
  },
  { from: 2.6, what: 'Much of the arm falls back. The blow has set the Earth spinning fast.' },
  {
    from: 6,
    what: 'The Earth is molten all the way round. A lump a little heavier than the Moon is left in orbit.',
    or: 'Whether such a lump would last is disputed. The Moon may also have gathered slowly, out of a ring of rock and vapour.',
  },
  {
    from: 14,
    what: 'The Earth is a ball of molten rock under hot rock vapour, and glows like a small star. The Moon is close by.',
  },
  {
    from: 24 * 365 * 150,
    what: 'Plates of light rock come up on the molten Moon and grow together. The cracks between them stay hot the longest.',
    or: 'How long this took is disputed. It may have been ten million years or two hundred million.',
  },
  {
    from: 24 * 365 * 3e6,
    what: 'On the Earth the rock has set. Steam turns to rain, and the first sea forms.',
    or: 'How long the Earth stayed molten is disputed. It may have been a few million years.',
  },
  {
    from: '4350 Ma',
    what: 'The Moon has a hard crust now. What falls on it from here on leaves marks that last.',
    or: RINGS,
  },
  {
    from: '4252 Ma',
    what: 'A blow on the far side leaves the widest ring of all, a quarter of the way round the Moon.',
    or: RINGS,
  },
  {
    from: '4190 Ma',
    what: 'Great blows go on, but fewer and fewer of them.',
    or: 'This is disputed. Many have held that most of them came in one late storm, 3,900 million years ago.',
  },
  {
    from: '3925 Ma',
    what: 'The blow that made the ring of Imbrium, on the side that faces the Earth.',
    or: RINGS,
  },
  {
    from: '3740 Ma',
    what: 'Dark lava comes up and fills the low ground. The Moon begins to look as it does now.',
    or: 'The outlines of the lava plains are only roughly drawn.',
  },
];
