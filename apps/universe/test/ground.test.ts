import { levels } from '@hkp/depths';
import { describe, expect, it } from 'vitest';
import { coverAt, heightAt, meant, settingAt, settings } from '../src/ground/setting.ts';

describe('the ground', () => {
  it('is the same whenever it is come back to', () => {
    for (const s of settings)
      for (const [x, z] of [
        [0, 0],
        [812.5, -340],
        [-20000, 9000],
      ] as const) {
        expect(coverAt(s, x, z)).toEqual(coverAt(s, x, z));
        expect(heightAt(s, x, z)).toBe(heightAt(s, x, z));
      }
  });
  it('is another at each of the two dates', () => {
    const [then, long] = [settingAt(274), settingAt(6.62e7)];
    expect(then.id).not.toBe(long.id);
    expect(meant(then, 274) && meant(long, 6.62e7)).toBe(true);
    // no fields, no houses and no grass before there were any
    expect(long.town).toBeUndefined();
    expect(long.fields).toBe(0);
    expect(long.under.some((g) => g.shape === 'grass')).toBe(false);
  });
  it('is dry where the tree with the leaf stands', () => {
    for (const s of settings) expect(coverAt(s, 0, 0).water).toBe(0);
  });
});

it('has something to see at every size from the skin of the leaf down to the last level', () => {
  const last = Math.min(...levels.map((l) => l.unit * l.to * 3));
  for (let m = 5e-4; m > last; m /= 1.3)
    expect(
      levels.some((l) => m < (l.unit * l.from) / 2 && m > l.unit * l.to * 2),
      `${m}`,
    ).toBe(true);
});
