import { describe, expect, it } from 'vitest';
import { Governor } from '../src/stage/governor.ts';

/** What a device makes of a picture with so many of its pixels: how long it takes, in milliseconds. */
type Device = (quality: number, i: number) => number;

/** A screen shows a picture when it next can, and the next one waits for that. */
const at = (hertz: number, ms: number): number => (Math.ceil((ms * hertz) / 1000 - 1e-6) || 1) / hertz;

const DEVICES = {
  quick: () => at(60, 6),
  'quick, on a quick screen': () => at(120, 6),
  /** The processor is quick enough, and there are too many pixels. */
  'short of pixels': (quality) => at(60, 45 * quality ** 2),
  /** As a phone does that saves its battery. */
  'held to thirty pictures a second': () => 1 / 30,
  /** What takes so long has nothing to do with how many pixels there are. */
  'short of thought': () => at(60, 30),
  /** Now and then something else needs the time. */
  'quick, and disturbed': (_, i) => (i % 9 === 0 ? 0.05 : at(60, 6)),
} satisfies Record<string, Device>;

/** The share of the pixels that is used in each of so many pictures. */
function run(device: Device, pictures: number, governor = new Governor()): number[] {
  return Array.from({ length: pictures }, (_, i) => {
    governor.heed(device(governor.quality, i));
    return governor.quality;
  });
}
const share = (all: readonly number[], is: (quality: number) => boolean): number =>
  all.filter(is).length / all.length;

describe('the governor', () => {
  it('leaves a device alone that keeps up', () => {
    for (const name of ['quick', 'quick, on a quick screen', 'quick, and disturbed'] as const) {
      expect(new Set(run(DEVICES[name], 3000)), name).toEqual(new Set([1]));
    }
  });

  it('uses fewer pixels where that makes the picture quicker, and does so soon', () => {
    const used = run(DEVICES['short of pixels'], 3000);
    expect(used[70]).toBeLessThan(1);
    // it tries now and then whether there is more to be had, and that does not take long either
    expect(share(used.slice(100), (quality) => quality < 1)).toBeGreaterThan(0.95);
    expect(DEVICES['short of pixels'](used.at(-1)!)).toBeLessThan(0.02);
  });

  it('gives the pixels back where using fewer is of no use', () => {
    for (const name of ['held to thirty pictures a second', 'short of thought'] as const) {
      const used = run(DEVICES[name], 3000);
      expect(
        share(used, (quality) => quality === 1),
        name,
      ).toBeGreaterThan(0.95);
      expect(Math.min(...used), name).toBeGreaterThanOrEqual(0.75);
    }
  });

  it('looks again when things have become worse than when it was of no use', () => {
    const governor = new Governor();
    run(DEVICES['held to thirty pictures a second'], 300, governor);
    expect(Math.min(...run(DEVICES['short of pixels'], 100, governor))).toBeLessThan(1);
  });

  it('takes the pixels back when the device can again, as when it has cooled down', () => {
    const governor = new Governor();
    expect(run(DEVICES['short of pixels'], 200, governor).at(-1)).toBeLessThan(1);
    expect(run(DEVICES.quick, 3000, governor).at(-1)).toBe(1);
  });

  it('does not take a page that was put away for a slow one', () => {
    expect(new Set(run(() => 3, 500))).toEqual(new Set([1]));
  });
});
