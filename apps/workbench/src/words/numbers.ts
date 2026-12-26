/** The numbers that are written as words, by what they are. */
export const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'] as const;

/** How many there are, as a word if it is a small number. */
export const count = (many: number): string => SMALL[many] ?? many.toLocaleString('en-GB');
