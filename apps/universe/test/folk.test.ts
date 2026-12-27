import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { roll } from '../../../packages/depths/src/levels/chance.ts';
import type { Kind } from '../../../packages/nature/src/index.ts';
import { beastOf } from '../src/ground/fauna.ts';
import { personOf, SHADES, seedOf, shadeOf } from '../src/ground/folk.ts';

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
});
