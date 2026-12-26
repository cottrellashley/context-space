import { library } from '@hkp/assets';
import type { Placement } from '@hkp/engine';
import { difference, shoot } from '@hkp/engine/testing';
import { describe, expect, it } from 'vitest';
import { ATOMS_FROM } from '../_shared/water/parts.ts';
import { waterMolecule } from './facts.ts';

const metres = waterMolecule.place.size as number;
const [oxygen, one, other] = waterMolecule.parts!.map(({ at }) => at as Placement) as [
  Placement,
  Placement,
  Placement,
];
const from = (a: Placement, b: Placement): [number, number] => [b.x - a.x, b.y - a.y];

describe('water-molecule', () => {
  it('has the angle and the lengths that have been measured', () => {
    const [a, b] = [from(oxygen, one), from(oxygen, other)];
    const angle = Math.abs(Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0]));
    expect((angle * 180) / Math.PI).toBeCloseTo(104.5, 1);
    for (const way of [a, b]) expect(Math.hypot(...way) * metres).toBeCloseTo(0.957e-10, 13);
  });

  it('is as tall as the clouds of its atoms reach', () => {
    const [above, below] = [1.52e-10 / metres, 1.1e-10 / metres];
    expect(oxygen.y - above).toBeCloseTo(-0.5, 2);
    expect(one.y + below).toBeCloseTo(0.5, 2);
  });

  it('gives over to its atoms without a jump', async () => {
    const all = library();
    const whole = await all.load('water-molecule');
    for (const part of ['oxygen', 'hydrogen']) await all.load(part);
    const at = (px: number) => shoot(whole, { px, seconds: 3, dpr: 3 }, all);
    expect(difference(await at(ATOMS_FROM - 1e-6), await at(ATOMS_FROM))).toBeLessThan(1.5e-4);
  });
});
