import { library } from '@hkp/assets';
import { difference, shoot } from '@hkp/engine/testing';
import { describe, expect, it } from 'vitest';
import { QUARKS } from '../_shared/water/parts.ts';
import { CLUSTER, SIZE } from './cluster.ts';
import { OPENS } from './facts.ts';

const far = (a: { x: number; y: number }, b: { x: number; y: number }): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

describe('oxygen-nucleus', () => {
  it('has eight protons and eight neutrons, all within it, and each of them can be seen', () => {
    for (const kind of ['proton', 'neutron'])
      expect(CLUSTER.filter((one) => one.kind === kind)).toHaveLength(8);
    CLUSTER.forEach(({ at }, i) => {
      expect(far(at, { x: 0, y: 0 }) + SIZE / 2).toBeLessThan(0.5);
      // whatever is drawn later is in front of it
      for (const { at: front } of CLUSTER.slice(i + 1)) expect(far(at, front)).toBeGreaterThan(SIZE * 0.6);
    });
  });

  it('hides hardly a quark behind another ball', () => {
    const hidden = CLUSTER.flatMap(({ at }, i) =>
      QUARKS.filter(({ x, y }) => {
        const [c, s] = [Math.cos(at.turn!) * SIZE, Math.sin(at.turn!) * SIZE];
        const quark = { x: at.x + x * c - y * s, y: at.y + x * s + y * c };
        return CLUSTER.slice(i + 1).some(({ at: front }) => far(quark, front) < SIZE / 2);
      }),
    );
    expect(hidden.length).toBeLessThan(4);
  });

  it('gives over to its protons and neutrons without a jump', async () => {
    const all = library();
    const whole = await all.load('oxygen-nucleus');
    for (const part of ['proton', 'neutron']) await all.load(part);
    const at = (px: number) => shoot(whole, { px, seconds: 3, dpr: 3 }, all);
    expect(difference(await at(OPENS - 1e-6), await at(OPENS))).toBeLessThan(5e-5);
  });
});
