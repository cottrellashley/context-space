import { library } from '@hkp/assets';
import { difference, shoot } from '@hkp/engine/testing';
import { describe, expect, it } from 'vitest';
import { HYDROGEN_CLOUD } from '../_shared/water/clouds.ts';
import { NUCLEUS_FROM } from '../_shared/water/parts.ts';
import { hydrogen } from './facts.ts';

describe('hydrogen', () => {
  it('is as wide as its cloud takes it to be', () => {
    expect(HYDROGEN_CLOUD.wide).toBe(hydrogen.place.size);
  });

  it('gives over to its nucleus without a jump', async () => {
    const all = library();
    const whole = await all.load('hydrogen');
    await all.load('proton');
    const at = (px: number) => shoot(whole, { px, seconds: 3, dpr: 2 }, all);
    expect(difference(await at(NUCLEUS_FROM - 1e-6), await at(NUCLEUS_FROM))).toBeLessThan(2e-6);
  });
});
