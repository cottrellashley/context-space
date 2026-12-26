/** What stands at a corner of the cube. */
export interface Theory {
  /** In the lines it is written in beside its corner. */
  readonly name: readonly string[];
  /** Nobody has it yet. */
  readonly open?: true;
}

/**
 * The three directions of the cube. Along each of them one constant begins to count: the speed of light for what is fast,
 * Planck's constant for what is small, and the constant of gravity for what is heavy.
 */
export const CONSTANTS = [
  { bit: 1, sign: 'c' },
  { bit: 2, sign: 'ħ' },
  { bit: 4, sign: 'G' },
] as const;

/** The theories, each at the sum of the bits of the constants that count in it. */
export const THEORIES: readonly Theory[] = [
  { name: ['classical', 'mechanics'] },
  { name: ['special', 'relativity'] },
  { name: ['quantum', 'mechanics'] },
  { name: ['quantum', 'field theory'] },
  { name: ['Newton’s', 'gravity'] },
  { name: ['general', 'relativity'] },
  { name: ['quantum', 'mechanics', 'with gravity'] },
  { name: ['quantum', 'gravity'], open: true },
];

/** How many of the constants count at a corner. */
export const countAt = (corner: number): number => CONSTANTS.filter(({ bit }) => corner & bit).length;
