import type { Level } from '../level.ts';
import { cloud, pull } from './atom.ts';
import { beads } from './beads.ts';
import { cell } from './cell.ts';
import { atoms, dna } from './dna.ts';
import { kernel } from './kernel.ts';
import { leaf } from './leaf.ts';
import { nucleus, proton } from './nucleus.ts';
import { quark } from './quark.ts';
import { desert, forces, planck } from './space.ts';

/** From the skin of a leaf down to one of its atoms, and through that to where nobody has looked. */
export const levels: readonly Level[] = [
  ...[leaf, cell, kernel, beads, dna, atoms],
  ...[cloud, pull, nucleus, proton, quark, ...desert, forces, planck],
];
