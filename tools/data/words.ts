import { existsSync, readFileSync } from 'node:fs';
import type { Measure } from '@hkp/data';

/**
 * The words that all sets share. Two sets that count the same thing have to call it the same, or nobody could put them
 * side by side. A new word is one new line.
 */
export interface Shared {
  readonly kinds: Readonly<Record<string, string>>;
  readonly measures: Readonly<Record<string, Omit<Measure, 'id'>>>;
  readonly subjects: Readonly<Record<string, string>>;
}

export const readShared = (file: string): Shared =>
  existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { kinds: {}, measures: {}, subjects: {} };

/** The word on a list that is spelled most like another one. */
export function closest(word: string, list: readonly string[]): string | undefined {
  const score = (other: string): number => {
    let row = Array.from({ length: other.length + 1 }, (_, i) => i);
    for (let i = 1; i <= word.length; i++) {
      const next = [i];
      for (let j = 1; j <= other.length; j++) {
        const same = word[i - 1] === other[j - 1] ? 0 : 1;
        next.push(Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + same));
      }
      row = next;
    }
    return row[other.length]!;
  };
  const [best] = list.map((w) => [w, score(w)] as const).sort((a, b) => a[1] - b[1]);
  return best && best[1] <= Math.max(2, word.length / 3) ? best[0] : undefined;
}

export const missing = (what: string, word: string, list: readonly string[]): string => {
  const near = closest(word, list);
  return `"${word}" is not one of the ${what} in words.json${near ? `. Did you mean "${near}"` : ''}. Add a line there if it is new.`;
};
