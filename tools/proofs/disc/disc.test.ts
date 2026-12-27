import { writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { chip } from '../../chip/chip.ts';
import { drawer, type Shot } from './node.ts';

const { draws } = await chip();
const quantile = (a: number[], q: number) => a.toSorted((x, y) => x - y)[Math.floor((a.length - 1) * q)]!;

describe.skipIf(!draws)('the disc, told through the contract', () => {
  const views: Shot[] = [
    { m: 2.2, az: 118, el: 17, d: 15 },
    { m: 1, az: 50, el: 35, d: 3 },
  ];

  it('has the same light when its lines of sight are cut eight times finer', {
    timeout: 60_000,
  }, async () => {
    const [once, often] = [await drawer(480, 270), await drawer(480, 270, 1 / 8)];
    for (const v of views) {
      const [a, b] = [(await once(v)).light, (await often(v)).light];
      const sum = (x: Float64Array) => x.reduce((s, y, i) => (i % 4 === 1 ? s + y : s), 0);
      expect(Math.abs(sum(a) / sum(b) - 1)).toBeLessThan(0.03);
      const through = Array.from({ length: a.length / 4 }, (_, i) => Math.abs(a[i * 4 + 3]! - b[i * 4 + 3]!));
      expect(quantile(through, 0.95)).toBeLessThan(0.02);
    }
  });

  it('looks the same on a date whichever way that date was reached', { timeout: 60_000 }, async () => {
    const draw = await drawer(480, 270);
    const [here, there] = [views[0]!, { ...views[0]!, m: 4, az: 20 }];
    const first = await draw(here);
    await draw(there);
    const again = await draw(here);
    expect(Buffer.compare(Buffer.from(first.light.buffer), Buffer.from(again.light.buffer))).toBe(0);
    // strokes come in any order, and each one that lies on another is rounded to one of 256 tones. That much may differ
    const apart = Array.from(first.pixels, (x, i) => Math.abs(x - again.pixels[i]!));
    expect(quantile(apart, 0.999)).toBeLessThanOrEqual(1);
    expect(quantile(apart, 1)).toBeLessThanOrEqual(4);
    expect(again.counts).toEqual(first.counts);
  });

  it('does not run out of strokes, near or far', { timeout: 60_000 }, async () => {
    const draw = await drawer(960, 540);
    for (const d of [0.5, 2, 8, 30, 120]) {
      const [tiles, , strokes] = (await draw({ m: 1.5, az: 40, el: 30, d })).counts;
      expect(tiles).toBeLessThan(8192);
      expect(strokes).toBeGreaterThan(2000);
      expect(strokes).toBeLessThan(65536);
    }
  });

  // `STILL='[{"m":2.2,"az":118,"el":17,"d":15}]' npx vitest run tools/proofs/disc` leaves pictures in /tmp
  it.runIf(process.env.STILL)('can be looked at', { timeout: 600_000 }, async () => {
    const [w, h] = [960, 540];
    const draw = await drawer(w, h);
    for (const [i, s] of (JSON.parse(process.env.STILL!) as Shot[]).entries()) {
      const { pixels, counts } = await draw(s);
      const png = sharp(pixels, { raw: { width: w, height: h, channels: 4 } })
        .removeAlpha()
        .png();
      await writeFile(`/tmp/still-${i}.png`, await png.toBuffer());
      console.log(s, counts);
    }
  });
});
