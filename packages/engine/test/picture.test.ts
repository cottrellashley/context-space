import { describe, expect, it } from 'vitest';
import { asset, BOARD, facts, guess, TAU } from '../src/index.ts';
import { difference, jumpsOf, shoot } from '../src/testing/index.ts';
import { ball } from './fixtures.ts';

const made_up = guess('It was made up for a test.');
const blinker = asset(
  facts({
    id: 'blinker',
    name: 'a lamp',
    say: 'A lamp.',
    realm: 'matter',
    place: { size: 1, complexity: 0, life: { from: 1e6, rise: 1e5 }, source: made_up },
    values: { light: 0 },
    changes: {
      time: [
        { at: 1e6, id: 'off', say: 'It is off.', set: { light: 0 }, source: made_up },
        { at: 1e5, id: 'on', say: 'It is on.', set: { light: 1 }, source: made_up },
      ],
    },
  }),
  {
    draw(pen, { now, presence }) {
      const disc = (to: { arc: CanvasRenderingContext2D['arc'] }) => to.arc(0, 0, 0.5 * presence, 0, TAU);
      if (now.light > 0.6) pen.fill(disc);
      pen.ink(disc);
    },
  },
);

describe('a picture', () => {
  it('follows from the view alone', async () => {
    const a = await shoot(ball, { ago: 3.4e9, px: 120 });
    await shoot(ball, { ago: 0, px: 90, inks: BOARD });
    const b = await shoot(ball, { ago: 3.4e9, px: 120 });
    expect(difference(a, b)).toBe(0);
    expect(difference(a, await shoot(ball, { ago: 0, px: 120 }))).toBeGreaterThan(0.01);
  });

  it('of a thing that is only a point has less of it while there is less of the thing', async () => {
    const paper = await shoot(ball, { ago: 5e9, px: 2.3, dpr: 8 });
    const ink = async (ago: number) => difference(paper, await shoot(ball, { ago, px: 2.3, dpr: 8 }));
    const [barely, half, whole] = [await ink(3.99e9), await ink(3.95e9), await ink(3e9)];
    expect(whole).toBeGreaterThan(0.1);
    expect(half).toBeLessThan(whole * 0.5);
    expect(barely).toBeLessThan(whole * 0.02);
  });

  it('changes without a jump, and one that jumps is caught', async () => {
    expect(await jumpsOf(ball)).toEqual([]);
    const [jump] = await jumpsOf(blinker);
    expect(jump?.along).toBe('time');
    expect(jump?.at).toBeGreaterThan(1e5);
    expect(jump?.at).toBeLessThan(1e6);
  });
});
