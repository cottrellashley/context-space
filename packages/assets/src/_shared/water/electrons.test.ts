import { seeded } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { HYDROGEN_CLOUD, OXYGEN_CLOUD } from './clouds.ts';
import { BOHR, type Cloud, EDGE } from './electrons.ts';

/**
 * How far from the middle an electron is seen, in metres, if it is looked for very many times. It is reckoned in another
 * way than the drawing does it: how far out an electron of a shell is, is the sum of a few waiting times.
 */
function found({ shells, electrons }: Cloud, times: number): number[] {
  const chance = seeded(5);
  return shells
    .flatMap(({ electrons: many, shell, held }) =>
      Array.from({ length: Math.round((times * many) / electrons) }, () => {
        let far = 0;
        for (let i = 0; i < 2 * shell + 1; i++) far -= Math.log(chance()) / (2 * held);
        const towardsUs = 2 * chance() - 1;
        return far * BOHR < EDGE ? far * BOHR * Math.sqrt(1 - towardsUs ** 2) : Number.NaN;
      }),
    )
    .filter(Number.isFinite);
}

describe('electrons', () => {
  it('are drawn as often at a distance from the nucleus as they are found there', () => {
    for (const cloud of [OXYGEN_CLOUD, HYDROGEN_CLOUD]) {
      const all = found(cloud, 60_000);
      const reach = cloud.reach();
      for (const share of [0.1, 0.25, 0.5, 0.75, 0.95]) {
        const within = reach[Math.round(share * (reach.length - 1))]! * cloud.wide;
        const near = all.filter((far) => far < within).length / all.length;
        expect(near, `${cloud.electrons} electrons, ${share}`).toBeCloseTo(share, 1.8);
      }
    }
  });

  it('are thicker round the oxygen than round a hydrogen', () => {
    const half = ({ reach, wide }: Cloud): number => reach()[256]! * wide;
    expect(half(OXYGEN_CLOUD)).toBeLessThan(half(HYDROGEN_CLOUD));
    expect(OXYGEN_CLOUD.electrons + 2 * HYDROGEN_CLOUD.electrons).toBe(10);
  });
});
