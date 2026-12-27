import { readFileSync } from 'node:fs';
import { greyOf, heightsOf, riversOf } from '@hkp/nature';
import { describe, expect, it } from 'vitest';
import { LONG, reliefOf, streamsOf } from '../src/relief.ts';

const at = (name: string): URL => new URL(`../../../packages/nature/src/data/${name}`, import.meta.url);
const json = (name: string) => JSON.parse(readFileSync(at(name), 'utf8'));

describe('the land as it looks from space', async () => {
  const { grey } = await greyOf(new Uint8Array(readFileSync(at('heights.png'))));
  const { wide, tall, data } = reliefOf(heightsOf(json('heights.json'), grey, json('lines.json')));
  const look = (lon: number, lat: number): number[] => {
    const k = Math.floor(((90 - lat) / 180) * tall) * wide + Math.floor(((lon + 180) / 360) * wide);
    return [...data.subarray(k * 4, k * 4 + 4)];
  };

  it('is rough and white in the high mountains, and neither on a plain', () => {
    const [, , rough, white] = look(86.9, 27.9);
    expect(rough).toBeGreaterThan(130);
    expect(white).toBeGreaterThan(165);
    const [, , even, green] = look(5.6, 52.5);
    expect(even).toBeLessThan(20);
    expect(green).toBeLessThan(30);
  });
  it('rises to the north from India into the Himalaya, and to the east from the coast of Peru', () => {
    expect(look(84, 27.9)[1]).toBeGreaterThan(140);
    expect(look(-76, -12)[0]).toBeGreaterThan(140);
  });
  it('has every great river in one of the groups, and all of them on the ball', () => {
    const [far, near] = streamsOf(riversOf(json('rivers.json')));
    for (const groups of [far!, near!]) {
      expect(groups).toHaveLength(LONG.length);
      for (const { ends } of groups) {
        expect(ends.length).toBeGreaterThan(900);
        expect(Math.hypot(ends[0]!, ends[1]!, ends[2]!)).toBeCloseTo(1, 4);
        // each piece says how many metres wide it is
        expect(ends[6]).toBeGreaterThan(10);
      }
    }
    // from far off they need only a few points
    const many = (groups: typeof far): number => groups!.reduce((n, { ends }) => n + ends.length, 0);
    expect(many(far)).toBeLessThan(many(near) / 3);
  });
});
