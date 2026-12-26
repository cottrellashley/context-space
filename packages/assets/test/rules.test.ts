import { type AnyAsset, faultsOf, presenceOf } from '@hkp/engine';
import { difference, gather, jumpsOf, middleOf, momentsOf, nowAt, shoot, spillOf } from '@hkp/engine/testing';
import { describe, expect, it } from 'vitest';
import { library, sources } from '../src/index.ts';

const all = library();
const keys = new Set(Object.keys(sources));
const load = (id: string): Promise<AnyAsset> => all.load(id);

describe.each(all.ids)('%s', (id) => {
  it('keeps the rules of the space', () => {
    expect(faultsOf(all.facts(id), all, keys)).toEqual([]);
  });

  it('never jumps', async () => {
    expect(await jumpsOf(await load(id))).toEqual([]);
  });

  it('gives the same picture for the same view, and moves only with the seconds', async () => {
    const asset = await load(id);
    const ago = middleOf(asset);
    await gather(asset, [{ ago, px: 160 }]);
    const first = await shoot(asset, { ago, px: 160, seconds: 3.7 });
    await shoot(asset, { ago, px: 40, seconds: 90 });
    expect(difference(first, await shoot(asset, { ago, px: 160, seconds: 3.7 }))).toBe(0);
    if (!asset.form.rate) {
      expect(difference(first, await shoot(asset, { ago, px: 160, seconds: 8.1 }))).toBe(0);
    }
  });

  it('keeps within its bounds', async () => {
    const asset = await load(id);
    // while it is still on its way it may reach further, as what falls into place does
    const { life } = asset.facts.place;
    const moments = momentsOf(asset, 1).filter((ago) => presenceOf(life, ago, nowAt(ago, 0).pace) === 1);
    for (const ago of moments) {
      for (const seconds of [0, 1.3, 5.9]) {
        expect(
          await spillOf(asset, { ago, seconds }),
          `${ago} years ago, after ${seconds} seconds`,
        ).toBeLessThan(0.02);
      }
    }
  });
});
