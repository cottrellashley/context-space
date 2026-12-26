import { library } from '@hkp/assets';
import { difference, shoot } from '@hkp/engine/testing';
import { describe, expect, it } from 'vitest';
import { OXYGEN_CLOUD } from '../_shared/water/clouds.ts';
import { NUCLEUS_FROM } from '../_shared/water/parts.ts';
import { oxygen } from './facts.ts';

describe('oxygen', () => {
  it('is as wide as its cloud takes it to be', () => {
    expect(OXYGEN_CLOUD.wide).toBe(oxygen.place.size);
  });

  it('gives over to its nucleus without a jump', async () => {
    const all = library();
    const whole = await all.load('oxygen');
    await all.load('oxygen-nucleus');
    const at = (px: number) => shoot(whole, { px, seconds: 3, dpr: 2 }, all);
    expect(difference(await at(NUCLEUS_FROM - 1e-6), await at(NUCLEUS_FROM))).toBeLessThan(2e-6);
  });
});
