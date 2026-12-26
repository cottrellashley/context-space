import type { Placement } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { MIDDLE } from '../_shared/water/parts.ts';
import { neutron } from './facts.ts';

/** In thirds of the charge of a proton. */
const CHARGE: Readonly<Record<string, number>> = { 'up-quark': 2, 'down-quark': -1 };

describe('neutron', () => {
  it('has no charge, because those of its three quarks add up to nothing', () => {
    const thirds = neutron.parts!.map(({ asset }) => CHARGE[asset]!);
    expect(thirds).toHaveLength(3);
    expect(thirds.reduce((sum, one) => sum + one, 0)).toBe(0);
  });

  it('is held together in the middle, where what comes from each quark meets', () => {
    for (const { at } of neutron.parts!) {
      const { x, y, size, turn = 0 } = at as Placement;
      expect(x + MIDDLE * size * Math.cos(turn)).toBeCloseTo(0, 9);
      expect(y + MIDDLE * size * Math.sin(turn)).toBeCloseTo(0, 9);
    }
  });
});
