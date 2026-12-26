import { seeded } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';

export interface Branch {
  readonly from: Dot;
  readonly bend: Dot;
  readonly to: Dot;
}
export interface Leaf {
  readonly at: Dot;
  /** Around 1. */
  readonly size: number;
}
export interface Grown {
  /** The trunk, then the branches of the first fork, then those of the second, and so on out to the twigs. */
  readonly branches: readonly (readonly Branch[])[];
  readonly leaves: readonly Leaf[];
}

/** How often it forks between the foot and a twig. */
const FORKS = 6;
const LEAVES_ON_A_TWIG = 5;

/** A tree that has grown from its foot, by the same rule at every fork. The same seed always grows the same tree. */
export function grown(seed: number): Grown {
  const chance = seeded(seed);
  const around = (width: number): number => (chance() - 0.5) * width;
  const branches: Branch[][] = Array.from({ length: FORKS + 1 }, () => []);
  const leaves: Leaf[] = [];

  function grow([x, y]: Dot, angle: number, length: number, fork: number): void {
    const [ax, ay] = [Math.cos(angle), Math.sin(angle)];
    const end: Dot = [x + ax * length, y + ay * length];
    const bent = around(length * 0.25);
    const bend: Dot = [(x + end[0]) / 2 - ay * bent, (y + end[1]) / 2 + ax * bent];
    branches[fork]!.push({ from: [x, y], bend, to: end });
    if (fork === FORKS) {
      for (let i = 0; i < LEAVES_ON_A_TWIG; i++) {
        leaves.push({ at: [end[0] + around(0.1), end[1] + around(0.09)], size: 0.5 + chance() * 0.6 });
      }
      return;
    }
    const children = fork === 0 || chance() < 0.4 ? 3 : 2;
    const spread = fork === 0 ? 0.62 : 0.52;
    for (let i = 0; i < children; i++) {
      const turn = ((2 * i) / (children - 1) - 1) * spread + around(0.35);
      grow(end, angle + turn, length * (0.66 + chance() * 0.16), fork + 1);
    }
  }

  grow([0, 0.5], -Math.PI / 2, 0.27, 0);
  return { branches, leaves };
}
