import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { roll } from '../../../packages/depths/src/levels/chance.ts';
import type { Kind } from '../../../packages/nature/src/index.ts';
import { creatureOf, flierOf } from '../src/ground/creatures.ts';
import { beastOf } from '../src/ground/fauna.ts';
import { personOf, SHADES, seedOf, shadeOf } from '../src/ground/folk.ts';
import { models } from '../src/ground/models.ts';
import { coats } from '../src/ground/tables.ts';

const kinds: readonly Kind[] = JSON.parse(
  readFileSync(new URL('../../../packages/nature/src/data/kinds.json', import.meta.url), 'utf8'),
);
const people = kinds.filter((k) => k.shape === 'person');
const beasts = kinds.filter((k) => k.shape === 'four-legs' && /^(fur|wool|skin-mammal)$/.test(k.made[0]!));
const height = (data: Float32Array): readonly [number, number] => {
  let [low, high] = [9, -9];
  for (let i = 1; i < data.length; i += 14) [low, high] = [Math.min(low, data[i]!), Math.max(high, data[i]!)];
  return [low, high];
};

describe('the people and the animals', () => {
  it('stand on the ground, with every corner in its place', () => {
    const all = [
      ...people.flatMap((k) => [personOf(k.id, 0), personOf(k.id, 1)]),
      ...beasts.map((k) => beastOf(k.id)),
    ];
    for (const { fine, plain } of new Set(all))
      for (const { key, data } of [fine, plain]) {
        expect(data.every(Number.isFinite), key).toBe(true);
        const [low, high] = height(data);
        expect(Math.abs(low), key).toBeLessThan(0.03);
        expect(high, key).toBeGreaterThan(0.9);
      }
    expect(all.length).toBeGreaterThan(200);
  });
  it('are drawn with fewer corners from further off', () => {
    for (const { fine, plain } of [personOf('farmer-nile', 0), beastOf('cow-colonial')])
      expect(plain.data.length * 3).toBeLessThan(fine.data.length);
  });
  it('have the same shade outside as in the skin that one goes into', () => {
    for (const { id } of people)
      for (const seed of [1, -52, 80_311]) {
        const shade = shadeOf(id, roll(seed));
        expect(Math.floor(roll(seedOf(shade, seed), 77, 5) * SHADES)).toBe(shade);
      }
  });
  it('come as reptiles and birds too, each on its own feet', () => {
    const all = kinds.filter(
      (k) => /^(two-legs|crocodile|bird|four-legs)$/.test(k.shape) && !beasts.includes(k),
    );
    for (const k of all) {
      const ratio = k.high[1] / k.wide[1];
      const { fine, plain } = creatureOf(k.id, ratio);
      for (const { data } of [fine, plain]) {
        expect(data.every(Number.isFinite), k.id).toBe(true);
        expect(Math.abs(height(data)[0]), k.id).toBeLessThan(0.05);
      }
      expect(plain.data.length, k.id).toBeLessThan(fine.data.length);
    }
    expect(all.length).toBeGreaterThan(30);
  });
  it('fly with a beat of their own', () => {
    for (const k of kinds.filter((k) => k.shape === 'bird' && (k.moves ?? 0) > 5)) {
      const { fine, beats } = flierOf(k.id, k.high[1] / k.wide[1]);
      expect(fine.data.every(Number.isFinite), k.id).toBe(true);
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
      const [low, high] = height(bole!.data);
      expect(low).toBeLessThan(-0.01);
      const far = (data: Float32Array, from: number, to: number): number => {
        let most = 0;
        for (let i = 0; i < data.length; i += 14)
          if (data[i + 1]! >= from && data[i + 1]! <= to)
            most = Math.max(most, Math.hypot(data[i]!, data[i + 2]!));
        return most;
      };
      expect(far(bole!.data, 0, 0.02)).toBeGreaterThan(far(wood!.data, 0, 0.02));
      expect(high).toBeGreaterThan(0.6);
    }
  });
});
