import { describe, expect, it } from 'vitest';
import { chip } from '../../chip/chip.ts';
import { drawer } from './node.ts';
import type { Look } from './run.ts';

const { draws } = await chip();
const quantile = (a: number[], q: number) => a.toSorted((x, y) => x - y)[Math.floor((a.length - 1) * q)]!;

describe.skipIf(!draws)('the disc, drawn by the engine', () => {
  const views: Look[] = [
    { m: 2.2, turn: -62, lift: 17, across: 12.7 },
    { m: 1, turn: -130, lift: 35, across: 2.54 },
  ];

  it('has the same light when its lines of sight are cut eight times finer', {
    timeout: 60_000,
  }, async () => {
    const [once, often] = [await drawer(480, 270), await drawer(480, 270, 8)];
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
    const [here, there] = [views[0]!, { ...views[0]!, m: 4, turn: -160 }];
    const first = await draw(here);
    await draw(there);
    const again = await draw(here);
    expect(Buffer.compare(Buffer.from(first.light.buffer), Buffer.from(again.light.buffer))).toBe(0);
    // strokes come in any order, and each one that lies on another is rounded to a tone. That much may differ
    const apart = Array.from(first.pixels, (x, i) => Math.abs(x - again.pixels[i]!));
    expect(quantile(apart, 0.999)).toBeLessThanOrEqual(1);
    expect(quantile(apart, 1)).toBeLessThanOrEqual(4);
  });

  it('is drawn with strokes, near and far', { timeout: 60_000 }, async () => {
    const draw = await drawer(960, 540);
    for (const across of [0.5, 2, 8, 30, 100]) {
      const { pixels } = await draw({ m: 1.5, turn: -140, lift: 30, across });
      // how often the tone jumps from one pixel to the next, on the middle rows
      let jumps = 0;
      for (let y = 230; y < 310; y++)
        for (let x = 1; x < 960; x++) {
          const at = (y * 960 + x) * 4;
          if (Math.abs(pixels[at]! - pixels[at - 4]!) > 24) jumps++;
        }
      expect(jumps / (80 * 960)).toBeGreaterThan(0.05);
    }
  });
});
