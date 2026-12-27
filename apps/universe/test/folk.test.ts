import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHADES } from '../../../packages/depths/src/index.ts';
import type { Kind } from '../../../packages/nature/src/index.ts';
import { orderOf } from '../../../packages/solid/src/index.ts';
import { creatureOf, flierOf } from '../src/ground/creatures.ts';
import { beastOf } from '../src/ground/fauna.ts';
import { personOf } from '../src/ground/folk.ts';
import { models } from '../src/ground/models.ts';
import { told } from '../src/ground/nature.ts';
import { mostOf } from '../src/ground/near.ts';
import { coats, looksOf } from '../src/ground/tables.ts';
import { gaitOf, hueOf } from '../src/ground/things.ts';

const kinds: readonly Kind[] = JSON.parse(
  readFileSync(new URL('../../../packages/nature/src/data/kinds.json', import.meta.url), 'utf8'),
);
const people = kinds.filter((k) => k.shape === 'person');
const beasts = kinds.filter((k) => k.shape === 'four-legs' && /^(fur|wool|skin-mammal)$/.test(k.made[0]!));
const height = (corners: Float32Array): readonly [number, number] => {
  let [low, high] = [9, -9];
  for (let i = 1; i < corners.length; i += 14)
    [low, high] = [Math.min(low, corners[i]!), Math.max(high, corners[i]!)];
  return [low, high];
};

describe('the people and the animals', () => {
  it('stand on the ground, with every corner in its place', () => {
    const all = [
      ...people.flatMap((k) => [personOf(k.id, 0), personOf(k.id, 1)]),
      ...beasts.map((k) => beastOf(k.id)),
    ];
    for (const { fine, plain } of new Set(all))
      for (const { key, corners } of [fine, plain]) {
        expect(corners.every(Number.isFinite), key).toBe(true);
        const [low, high] = height(corners);
        expect(Math.abs(low), key).toBeLessThan(0.03);
        expect(high, key).toBeGreaterThan(0.9);
      }
    expect(all.length).toBeGreaterThan(200);
  });
  it('are drawn with fewer corners from further off', () => {
    for (const { fine, plain } of [personOf('farmer-nile', 0), beastOf('cow-colonial')])
      expect(orderOf(plain).length * 3).toBeLessThan(orderOf(fine).length);
  });
  it('have the same colour outside as in the skin or the coat that one goes into', () => {
    const looks = looksOf(kinds);
    for (const { id } of people)
      for (const seed of [1, 52, 80_311]) {
        // the number that the shader is given says the shade, and how they walk
        const drawn = Math.floor(gaitOf(looks[id]!, id, seed, 0.7) * SHADES.length);
        expect(hueOf(looks[id]!, id, seed), id).toBe(SHADES[drawn]);
      }
    for (const { id, colours } of beasts) if (looks[id]) expect(colours).toContain(hueOf(looks[id]!, id, 7));
  });
  it('come as reptiles and birds too, each on its own feet', () => {
    const all = kinds.filter(
      (k) => /^(two-legs|crocodile|bird|four-legs)$/.test(k.shape) && !beasts.includes(k),
    );
    for (const k of all) {
      const ratio = k.high[1] / k.wide[1];
      const { fine, plain } = creatureOf(k.id, ratio);
      for (const { corners } of [fine, plain]) {
        expect(corners.every(Number.isFinite), k.id).toBe(true);
        expect(Math.abs(height(corners)[0]), k.id).toBeLessThan(0.05);
      }
      expect(orderOf(plain).length, k.id).toBeLessThan(orderOf(fine).length);
    }
    expect(all.length).toBeGreaterThan(30);
  });
  it('fly with a beat of their own', () => {
    for (const k of kinds.filter((k) => k.shape === 'bird' && (k.moves ?? 0) > 5)) {
      const { fine, beats } = flierOf(k.id, k.high[1] / k.wide[1]);
      expect(fine.corners.every(Number.isFinite), k.id).toBe(true);
      expect(beats, k.id).toBeGreaterThan(0);
    }
  });
  it('have a coat of the right colour, and not that of a belly or a beak', () => {
    expect(coats(['#23272d', '#f6f2e8', '#e0a848'])).toEqual(['#23272d']);
    expect(coats(['#6f6549', '#96885f', '#55503d'])).toHaveLength(3);
  });
});

describe('the trees', () => {
  it('have a trunk to go up to that goes round the plain one and into the ground', () => {
    for (const { bole, wood } of [...models.broadleaf, ...models.conifer]) {
      const [low, high] = height(bole!.corners);
      expect(low).toBeLessThan(-0.01);
      const far = (corners: Float32Array, from: number, to: number): number => {
        let most = 0;
        for (let i = 0; i < corners.length; i += 14)
          if (corners[i + 1]! >= from && corners[i + 1]! <= to)
            most = Math.max(most, Math.hypot(corners[i]!, corners[i + 2]!));
        return most;
      };
      expect(far(bole!.corners, 0, 0.02)).toBeGreaterThan(far(wood!.corners, 0, 0.02));
      expect(high).toBeGreaterThan(0.6);
    }
  });
});

describe('who is met first', () => {
  it('is of those there are most of on that land, and never an animal', () => {
    const looks = { hunter: { shape: 'person' }, baker: { shape: 'person' }, pig: { shape: 'beast' } };
    const known = { looks } as unknown as Parameters<typeof mostOf>[0];
    const patch = (share: number, kind: string, many: number) => ({
      ...{ cover: kind, share, wide: 100, holds: [{ kind, many }] },
    });
    const [wood, town] = [patch(0.6, 'hunter', 1), patch(0.01, 'baker', 9000)];
    expect(mostOf(known, [wood, town])).toBe('baker');
    expect(mostOf(known, [wood])).toBe('hunter');
    expect(mostOf(known, [patch(1, 'pig', 50)])).toBeUndefined();
  });
});

describe('a city on the ground', () => {
  it('has no more digits than anybody has counted, and none where nobody has', () => {
    expect(told({ name: 'Rome', people: 687_431 }, 100).say).toBe(
      'Perhaps 690,000 people lived here. What stands here is an example.',
    );
    expect(told({ name: 'Tokyo', people: 33_400_000 }, 2024).say).toMatch(
      /^Perhaps 33,000,000 people live here/,
    );
    expect(told({ name: 'Nowhere', people: 0 }, 1200).say).toBe('What stands here is an example.');
  });
});
