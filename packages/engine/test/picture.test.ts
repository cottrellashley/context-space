import { describe, expect, it } from 'vitest';
import {
  asset,
  BOARD,
  book,
  entry,
  facts,
  file,
  guess,
  Library,
  ready,
  TAU,
  type Values,
} from '../src/index.ts';
import { difference, gather, jumpsOf, shoot } from '../src/testing/index.ts';
import { ball } from './fixtures.ts';
import { make } from './worlds.ts';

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

  it('has everything in it the first time, with the parts of the thing and what they fetch', async () => {
    const word = file(`data:application/json,"${'x'.repeat(40)}"`, (raw) => String(raw));
    const slip = make<Values, undefined, { word: typeof word }>('slip', {
      data: { word },
      draw: (pen, { data }) => {
        if (data.word) pen.fill((to) => to.rect(-0.5, -0.5, data.word!.length / 40, 1));
      },
    });
    const card = make(
      'card',
      { draw: (pen) => pen.ink((to) => to.rect(-0.5, -0.5, 1, 1)) },
      {
        parts: [{ id: 'slip', asset: 'slip', is: 'inside', at: { x: 0, y: 0, size: 0.8 }, opens: [10, 20] }],
      },
    );
    // neither the part nor its word has been sent for yet
    const all = new Library([card, slip].map(entry));
    const first = await shoot(card, { px: 120 }, all);
    const bare = await shoot(card, { px: 120 }, new Library([entry(card)]));
    expect(difference(first, bare)).toBeGreaterThan(0.3);
    expect(difference(first, await shoot(card, { px: 120 }, all))).toBe(0);
  });

  it('is not waited for if there is nothing on its way', async () => {
    // of a moment for which it has no page a book gives nothing, and never will
    const pages = book(ready([{ from: 100, to: 0, url: 'data:application/json,1' }]), (raw) => raw);
    const one = make('one', { data: { pages }, draw: () => {} });
    const began = performance.now();
    await gather(
      one,
      [50, 500, 5000].map((ago) => ({ ago, px: 100 })),
    );
    expect(performance.now() - began).toBeLessThan(500);
    expect(pages.get({ ago: 50, px: 100 })).toBe(1);
  });

  it('changes without a jump, and one that jumps is caught', async () => {
    expect(await jumpsOf(ball)).toEqual([]);
    const [jump] = await jumpsOf(blinker);
    expect(jump?.along).toBe('time');
    expect(jump?.at).toBeGreaterThan(1e5);
    expect(jump?.at).toBeLessThan(1e6);
  });
});
