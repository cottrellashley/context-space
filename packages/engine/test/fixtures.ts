import { asset, entry, facts, guess, Library, STEP, TAU } from '../src/index.ts';

const made_up = guess('It was made up for a test.');

/** A ball that is hot at first, cools, and has a moon and a stone in it. */
export const ball = asset(
  facts({
    id: 'ball',
    name: 'a ball',
    say: 'A ball that cools.',
    realm: 'matter',
    place: { size: 1e7, complexity: 0, life: { from: 4e9, rise: 1e8 }, source: made_up },
    values: { heat: 0, spin: [0, 1] },
    changes: {
      time: [
        { at: 4e9, id: 'hot', say: 'It is hot.', set: { heat: 1 }, source: made_up },
        { at: 3e9, id: 'cool', say: 'It has cooled.', set: { heat: 0 }, source: made_up },
      ],
    },
    parts: [
      {
        id: 'moon',
        asset: 'stone',
        is: 'inside',
        at: ({ ago }) => ({ x: 1 + ago / 1e10, y: 0, size: 0.25, turn: 0.5 }),
      },
      { id: 'stone', asset: 'stone', is: 'made-of', at: { x: 0.2, y: -0.1, size: 0.01 } },
    ],
    stops: [0, 1e9, 2e9, 3e9, 4e9],
  }),
  {
    draw(pen, { now, presence }) {
      const disc = (to: { arc: CanvasRenderingContext2D['arc'] }) => to.arc(0, 0, 0.5 * presence, 0, TAU);
      pen.clear(disc);
      pen.wash(disc, 'warm', { strength: now.heat });
      pen.ink(disc);
    },
  },
);

export const stone = asset(
  facts({
    id: 'stone',
    name: 'a stone',
    say: 'A stone.',
    realm: 'matter',
    place: { size: 1e4, complexity: 0, life: { from: 4.2e9 }, source: made_up },
    values: {},
    parts: [{ id: 'grain', asset: 'grain', is: 'made-of', at: { x: 0, y: 0.25, size: 1e-3 } }],
  }),
  { draw: (pen) => pen.ink((to) => to.rect(-0.5, -0.5, 1, 1)) },
);

export const grain = asset(
  facts({
    id: 'grain',
    name: 'a grain',
    say: 'A grain.',
    realm: 'matter',
    place: { size: 1e-3, complexity: 0, life: 'always', source: made_up },
    values: {},
  }),
  { draw: (pen) => pen.fill((to) => to.arc(0, 0, 0.5, 0, TAU)) },
);

/** A top that slows down once it has been spun. */
export const top = (runs: boolean) =>
  asset(
    facts({
      id: 'top',
      name: 'a top',
      say: 'A top.',
      realm: 'matter',
      place: { size: 0.05, complexity: 0, life: 'always', source: made_up },
      values: {},
    }),
    {
      draw: (pen, { hand }: { hand: { turned: number; speed: number } }) =>
        pen.at({ x: 0, y: 0, size: 1, turn: hand.turned }, () =>
          pen.ink((to) => to.rect(-0.3, -0.3, 0.6, 0.6)),
        ),
      hand: {
        hint: 'Spin it.',
        start: { turned: 0, speed: runs ? 1 : 0 },
        on: (state) => ({ ...state, speed: 1 }),
        step: (state) =>
          state.speed < 0.01
            ? state
            : { turned: state.turned + state.speed * STEP, speed: state.speed * 0.99 },
        ...(runs && { runs }),
      },
    },
  );

/** A vane that turns to where the wind is, and there is more wind along its complexity. */
export const vane = asset(
  facts({
    id: 'vane',
    name: 'a vane',
    say: 'A vane.',
    realm: 'matter',
    place: { size: 0.5, complexity: 0, life: 'always', source: made_up },
    values: { wind: 0 },
    changes: {
      complexity: [
        { at: 0, id: 'calm', say: 'There is no wind.', set: { wind: 0 }, source: made_up },
        { at: 1, id: 'gale', say: 'There is much wind.', set: { wind: 1 }, source: made_up },
      ],
    },
  }),
  {
    draw: (pen, { hand }: { hand: number }) => pen.ink((to) => to.rect(-0.3, -0.3, 0.6, 0.6 * hand)),
    hand: { hint: 'Turn it.', start: 0, on: (state) => state, step: (_, { now }) => now.wind, runs: true },
  },
);

export const shelf = (): Library => new Library([entry(ball), entry(stone), entry(grain)]);
