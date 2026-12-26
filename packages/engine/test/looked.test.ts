import { describe, expect, it } from 'vitest';
import type { View } from '../src/index.ts';
import { Looked } from '../src/stage/looked.ts';

const view = (given: Partial<View<any, any>> = {}): View<any, any> => ({
  now: { level: 1, heat: 0.5, colour: [1, 2, 3] },
  ago: 1000,
  span: [900, 1100],
  seconds: 2.5,
  px: 100,
  presence: 1,
  open: 0,
  complexity: 0,
  hand: undefined,
  data: {},
  ...given,
});

/** What a drawing that looks at some of a view has to say of another one. */
const seen = (look: (view: View<any, any>) => unknown, first = view()) => {
  const looked = new Looked();
  look(looked.through(first));
  return (other: Partial<View<any, any>>, rate = 0, anySize = false) =>
    looked.isSame(view(other), rate, anySize);
};

describe('what a drawing looked at', () => {
  it('is all that counts', () => {
    const same = seen(({ presence, now }) => [presence, now.level]);
    expect(same({ ago: 5, open: 1, px: 20, hand: {}, now: { level: 1, heat: 9, colour: [] } })).toBe(true);
    expect(same({ presence: 0.5 })).toBe(false);
    expect(same({ now: { level: 2 } })).toBe(false);
    expect(seen(() => {})({ ago: 5, presence: 0, seconds: 90 }, 60)).toBe(true);
  });

  it('is noted however it is looked at', () => {
    for (const look of [
      (v: View) => v.ago,
      ({ ago }: View) => ago,
      (v: View) => ({ ...v }),
      (v: View) => Object.values(v),
    ]) {
      expect(seen(look)({ ago: 1001 })).toBe(false);
    }
    expect(seen(({ now }) => Object.values(now))({ now: { level: 1, heat: 0.6, colour: [1, 2, 3] } })).toBe(
      false,
    );
  });

  it('is compared by what it says, and not by a difference that nobody can see', () => {
    const same = seen(({ now, span }) => [now.colour, now.heat, span]);
    expect(same({ now: { heat: 0.5 + 1e-9, colour: [1, 2, 3] }, span: [900, 1100] })).toBe(true);
    expect(same({ now: { heat: 0.5, colour: [1, 2, 4] } })).toBe(false);
    expect(same({ span: [900, 1200] })).toBe(false);
    // it is held against what it was when it was inked, so that small steps add up
    expect(same({ now: { heat: 0.5001, colour: [1, 2, 3] } })).toBe(false);
  });

  it('counts the seconds as often as the drawing says it needs them', () => {
    const same = seen(({ seconds }) => seconds);
    expect(same({ seconds: 2.51 }, 10)).toBe(true);
    expect(same({ seconds: 2.61 }, 10)).toBe(false);
    expect(same({ seconds: 99 }, 0)).toBe(true);
  });

  it('knows what a hand has done, and what has come of what was sent for', () => {
    const hand = { turn: 1 };
    expect(seen((v) => v.hand, view({ hand }))({ hand })).toBe(true);
    expect(seen((v) => v.hand, view({ hand }))({ hand: { turn: 1 } })).toBe(false);
    const waits = seen((v) => v.data.map, view({ data: { map: undefined, other: undefined } }));
    expect(waits({ data: { map: undefined, other: [1] } })).toBe(true);
    expect(waits({ data: { map: [1] } })).toBe(false);
  });

  it('can leave out how tall the thing is, for a print that is shown larger', () => {
    const same = seen(({ px, open }) => [px, open]);
    expect(same({ px: 130 })).toBe(false);
    expect(same({ px: 130 }, 0, true)).toBe(true);
    expect(same({ px: 130, open: 0.5 }, 0, true)).toBe(false);
  });
});
