import { seeded } from '@hkp/engine';
import type { Engraver, Mat } from '@hkp/solid';
import { describe, expect, it } from 'vitest';
import steps from '../../nature/src/data/steps.json' with { type: 'json' };
import { chain, Depths, type Hue, type Level, levels, SHADES, type Step, wayDown } from '../src/index.ts';
import { BONDS } from '../src/levels/dna.ts';
import { BOHR, electronsOf } from '../src/levels/electrons.ts';
import { PLANCK } from '../src/levels/space.ts';

const STILL: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const size = (l: (typeof levels)[number], tall: number): number => l.unit * tall;

/** Those of them that are drawn. The others are only names for a size at which something is still there. */
const drawn = levels.filter((l) => l.from > l.to);

describe('the depths', () => {
  it('go from a leaf down to the Planck length with no empty page on the way', () => {
    const sorted = [...drawn].sort((a, b) => size(b, b.from) - size(a, a.from));
    const first = size(sorted[0]!, sorted[0]!.from);
    expect(first).toBeGreaterThan(1e-3);
    for (let page = first / 2.3; page > PLANCK; page /= 1.05) {
      const full = sorted.filter((l) => page < size(l, l.from / 2.2) && page > size(l, l.to * 3));
      expect(full.length, `a page ${page.toExponential(1)} m tall`).toBeGreaterThan(0);
    }
  });

  it('are named one after the other', () => {
    const named = levels.map((l) => size(l, l.named));
    expect(named).toEqual([...named].sort((a, b) => b - a));
    expect(new Set(levels.map((l) => l.id)).size).toBe(levels.length);
  });

  it('draw only what has a place and a size, at every distance and at any second', () => {
    for (const level of drawn) {
      const at = level.begin(1);
      for (let i = 0; i <= 12; i++) {
        const tall = level.from * (level.to / level.from) ** (i / 12);
        const seen = {
          px: 800 / tall,
          tall,
          wide: tall * 1.6,
          turn: STILL,
          sec: i * 3.7,
          dt: 1 / 60,
          dark: i % 2 === 0,
        };
        for (const piece of at(seen)) {
          const numbers =
            'grains' in piece
              ? piece.grains.subarray(0, piece.count * 8)
              : piece.many
                ? piece.many.data.subarray(0, piece.many.count * 8)
                : [...(piece.at ?? []), ...[piece.size ?? 1].flat()];
          expect(
            (numbers as number[]).every((n) => Number.isFinite(n)),
            level.id,
          ).toBe(true);
          if ('grains' in piece) expect(piece.count * 8).toBeLessThanOrEqual(piece.grains.length);
        }
      }
    }
  });
});

describe('someone who falls into it', () => {
  const look = (tall: number) => ({
    ...{ high: tall * 1.5, focal: 1200, turn: STILL, middle: [195, 422], page: [390, 800] },
    ...{ sec: 0, dt: 0.016, dark: false },
  });
  it('finds everything begun before it is to be seen, one thing in each picture', () => {
    const begun: string[] = [];
    let [now, most, ready] = [0, 0, 0];
    const noted = levels.map(
      (l): Level => ({
        ...l,
        begin: (seed) => {
          begun.push(l.id);
          now++;
          return l.begin(seed);
        },
      }),
    );
    const engraver = { thing() {}, forget() {}, ready: () => void ready++ };
    const depths = new Depths(engraver as unknown as Engraver, 1, noted);
    // it stands before the leaf for a second, and then falls through one power of ten in each second
    for (let i = 0; i < 60; i++) depths.ahead(look(0.05) as never);
    for (let e = Math.log10(0.05); e > -35; e -= 1 / 60) {
      now = 0;
      depths.show(look(10 ** e) as never);
      most = Math.max(most, now);
    }
    expect(most).toBe(1);
    expect(new Set(begun).size).toBe(begun.length);
    expect(ready).toBe(begun.length);
    expect(begun.length).toBe(drawn.length);
    // what it lets go of is made again when it is wanted
    depths.forget();
    depths.show(look(1e-9) as never);
    expect(begun.length).toBeGreaterThan(drawn.length);
  });
});

describe('every way down', () => {
  const all = steps as unknown as readonly Step[];
  // what is no part of anything else is what one can go into first
  const parts = new Set(all.flatMap((s) => s.parts.map((p) => p.of)));
  const made = all.filter((s) => !parts.has(s.id) && chain(all, s.id).length > 3).map((s) => s.id);

  it('leads somewhere', () => {
    expect(made.length).toBeGreaterThan(30);
  });

  it.each(made)('from %s goes to the Planck length with no empty page', (id) => {
    const way = wayDown(all, id);
    expect(new Set(way.map((l) => l.id)).size, 'each has a name of its own').toBe(way.length);
    const drawn = way.filter((l) => l.from > l.to).sort((a, b) => size(b, b.from) - size(a, a.from));
    for (let page = size(drawn[0]!, drawn[0]!.from) / 2.3; page > PLANCK; page /= 1.05) {
      const full = drawn.filter((l) => page < size(l, l.from / 2.2) && page > size(l, l.to * 3));
      expect(full.length, `a page ${page.toExponential(1)} m tall`).toBeGreaterThan(0);
    }
    for (const level of drawn) {
      const at = level.begin(1);
      for (let i = 0; i <= 6; i++) {
        const tall = level.from * (level.to / level.from) ** (i / 6);
        const seen = {
          px: 800 / tall,
          tall,
          wide: tall * 1.6,
          turn: STILL,
          sec: i * 3.7,
          dt: 1 / 60,
          dark: !(i % 2),
        };
        for (const piece of at(seen)) {
          const numbers =
            'grains' in piece
              ? piece.grains.subarray(0, piece.count * 8)
              : piece.many
                ? piece.many.data.subarray(0, piece.many.count * 8)
                : [...(piece.at ?? []), ...[piece.size ?? 1].flat()];
          expect(
            (numbers as number[]).every((n) => Number.isFinite(n)),
            level.id,
          ).toBe(true);
          if (!('grains' in piece))
            expect(
              piece.shape.corners.every((n) => Number.isFinite(n)),
              piece.shape.key,
            ).toBe(true);
        }
      }
    }
  });
});

describe('a thing that was seen from outside', () => {
  const all = steps as unknown as readonly Step[];
  /** The colours that come first on the way down, for one that has this number. */
  const colours = (made: string, seed: number, hue?: Hue): readonly unknown[] => {
    const first = wayDown(all, made, hue).find((l) => l.from > l.to)!;
    const tall = first.from / 3;
    const seen = { px: 800 / tall, tall, wide: tall, turn: STILL, sec: 0, dt: 0, dark: false };
    return first
      .begin(seed)(seen)
      .flatMap((p) => ('wash' in p ? [p.wash] : []));
  };
  it('has its own colour inside too', () => {
    for (const hue of SHADES) expect(colours('skin-human', 3, hue).flat(), hue).toContain(hue);
    for (const made of [
      'skin-mammal',
      'skin-frog',
      'skin-soft',
      'scale-fish',
      'scale-reptile',
      'feather',
      'shell-insect',
    ])
      expect(colours(made, 3, '#7a3f2b').flat(), made).toContain('#7a3f2b');
    // what lies under the long hairs is darker than they are, as it is in any coat
    expect(colours('fur', 3, '#7a5c40')).toContain('#5a4634');
    expect(colours('fur', 3, '#000000')).toContain('#000000');
  });
  it('has any of the likely ones if nobody saw it', () => {
    const some = new Set(Array.from({ length: 60 }, (_, seed) => colours('skin-human', seed).flat()[0]));
    expect(some.size).toBe(SHADES.length);
  });
});

describe('a carbon atom', () => {
  const { inside, places } = electronsOf('C', BONDS);

  it('has six electrons, and two of them close in', () => {
    expect(inside(12)).toBeCloseTo(6, 4);
    expect(inside(0.6)).toBeGreaterThan(1.8);
    expect(inside(0.6)).toBeLessThan(2.4);
  });

  it('has the places of its electrons where the waves say', () => {
    const { at, sort } = places(5.6 / BOHR, 6000, seeded(5));
    const near = Array.from(sort).filter(
      (_, i) => Math.hypot(at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!) < 0.6,
    );
    expect(near.length / 6000).toBeCloseTo(inside(0.6) / 6, 1);
    // half of them hold the neighbours, a third are close in and a sixth stand across
    const share = (k: number): number => Array.from(sort).filter((s) => s === k).length / 6000;
    expect(share(0)).toBeCloseTo(2 / 6, 1);
    expect(share(1)).toBeCloseTo(3 / 6, 1);
    expect(share(2)).toBeCloseTo(1 / 6, 1);
  });
});
