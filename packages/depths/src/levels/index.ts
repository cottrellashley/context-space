import type { Level } from '../level.ts';
import { beads } from './beads.ts';
import { cell } from './cell.ts';
import { atoms, dna } from './dna.ts';
import { kernel } from './kernel.ts';
import { leaf } from './leaf.ts';

/** From the skin of a leaf down to one of its atoms. */
export const levels: readonly Level[] = [leaf, cell, kernel, beads, dna, atoms];
