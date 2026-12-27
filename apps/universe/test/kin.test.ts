import { afterEach, describe, expect, it } from 'vitest';
import { called, earlier, meet, own, part } from '../src/kin.ts';
import { cast, flow, lives, over, spansOf, stand, wide } from '../src/stars.ts';
import { storySay } from '../src/worlds.ts';

afterEach(() => part('earth'));

describe('another of the same kind, long before the real one', () => {
  it('is the real one at any date of its own', () => {
    meet('supergiant', 5e6);
    expect(earlier('supergiant')).toBe(0);
    expect(called('supergiant')).toBe('Betelgeuse');
  });
  it('has no name, and is met when there is most to see of it', () => {
    const real = wide('supergiant', 3e4);
    meet('supergiant', 5e9);
    expect(called('supergiant')).toBe('A red supergiant');
    expect(wide('supergiant', 5e9)).toBeCloseTo(real, -3);
    expect(lives.supergiant.born).toBeCloseTo(5e9 + 8.47e6, -3);
  });
  it('lives the same life', () => {
    const [far, span, long] = [
      stand('neutron-star', -100),
      cast('neutron-star', -100),
      spansOf('neutron-star'),
    ];
    meet('neutron-star', 8e9);
    expect(over('neutron-star', 8e9)).toBe(true);
    expect(stand('neutron-star', 8e9) / far).toBeCloseTo(1, 6);
    expect(cast('neutron-star', 8e9) / span).toBeCloseTo(1, 6);
    expect(spansOf('neutron-star').length).toBe(long.length);
    meet('black-hole', 1e10);
    expect(flow(1e10)).toBeGreaterThan(0.9);
  });
  it('stays the same one while the reader moves through its life', () => {
    meet('supergiant', 5e9);
    const by = earlier('supergiant');
    meet('supergiant', 5e9 + 4e6);
    expect(earlier('supergiant')).toBe(by);
    meet('supergiant', 9e9);
    expect(earlier('supergiant')).not.toBe(by);
    meet('supergiant', 1e5);
    expect(earlier('supergiant')).toBe(0);
  });
  it('is not older than the first of its kind, and there is none before that', () => {
    meet('red-dwarf', 1.36e10);
    expect(lives['red-dwarf'].born).toBeLessThanOrEqual(1.361e10);
    expect(own('red-dwarf', 1.36e10)).toBeLessThanOrEqual(5.3e9);
    meet('red-dwarf', 1.37e10);
    expect(earlier('red-dwarf')).toBe(0);
  });
  it('is not told as if it were near us', () => {
    meet('exoplanet', 1e10);
    expect(storySay('exoplanet', 0)).toContain('water');
  });
});
