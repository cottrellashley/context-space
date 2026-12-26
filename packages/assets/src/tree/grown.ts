import { mix, seeded } from '@hkp/engine';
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

/** The rule by which a tree grows, which is the same at every fork or nearly so. */
export interface Habit {
  readonly trunk: number;
  /** How long the branches of a fork are, where the one they come out of is `length`. `luck` is from 0 to 1. */
  readonly next: (length: number, fork: number, luck: number) => number;
  /** How far the outermost branches of a fork turn aside. */
  readonly spread: (fork: number) => number;
  /** How far a branch hangs over, away from the middle. */
  readonly hang: number;
}

/** It forks low down, and every branch forks again. */
export const MODERN: Habit = {
  trunk: 0.27,
  next: (length, _, luck) => length * (0.66 + luck * 0.16),
  spread: (fork) => (fork === 0 ? 0.62 : 0.52),
  hang: 0,
};

/** A bare stem with all of its branches at the top, like a palm or a tree fern, and each of them like a hand. */
const FRONDS = [0, 0.035, 0.035, 0.14, 0.085, 0.05, 0.035];
export const FIRST: Habit = {
  trunk: 0.65,
  next: (_, fork, luck) => FRONDS[fork]! * (0.8 + 0.4 * luck),
  spread: (fork) => (fork < 2 ? 0.6 : 0.34),
  hang: 0.12,
};

/** How often it forks between the foot and a twig. */
const FORKS = 6;
const LEAVES_ON_A_TWIG = 5;

/** A tree that has grown from its foot. The same seed forks in the same places, whatever the habit. */
export function grown(seed: number, habit: Habit): Grown {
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
    const spread = habit.spread(fork);
    for (let i = 0; i < children; i++) {
      const turn = ((2 * i) / (children - 1) - 1) * spread + around(0.35);
      const over = habit.hang * Math.sign(ax);
      grow(end, angle + turn + over, habit.next(length, fork + 1, chance()), fork + 1);
    }
  }

  grow([0, 0.5], -Math.PI / 2, habit.trunk, 0);
  return { branches, leaves };
}

const way = (a: Dot, b: Dot, u: number): Dot => [mix(a[0], b[0], u), mix(a[1], b[1], u)];

/** Part of the way from a tree of one habit to one of another. Both have to be of the same seed. */
export function turning(a: Grown, b: Grown, u: number): Grown {
  if (u === 0) return a;
  if (u === 1) return b;
  return {
    branches: a.branches.map((fork, i) =>
      fork.map((one, j) => {
        const other = b.branches[i]![j]!;
        return {
          from: way(one.from, other.from, u),
          bend: way(one.bend, other.bend, u),
          to: way(one.to, other.to, u),
        };
      }),
    ),
    leaves: a.leaves.map(({ at, size }, i) => ({ at: way(at, b.leaves[i]!.at, u), size })),
  };
}
