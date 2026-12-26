import { type Source, sources } from '@hkp/assets';
import { type From, type Guess, type SourceId, sourcesOf } from '@hkp/engine';
import { count } from './numbers.ts';

/** What an institution has in its name and a person does not. */
const HOUSE =
  /\b(Academy|Agency|Archives?|Building|Cent(er|re)|College|Commission|Department|Foundation|Institut\w*|Laborator\w*|Library|Museum|Observatory|Press|School|Society|Survey|University)\b/;

/** Who says so, in as few words as will find it: "Simon A. Wilde and others, 2001". */
export function cite({ by, year }: Source): string {
  // the authors come first, one after another, and then where it was printed or who they work for
  const [people = ''] = by.split(/, (?:in|for|at|on|from) /);
  const [first = '', ...rest] = people.split(', ');
  if (HOUSE.test(first)) return `${first}, ${year}`;
  const names = [first, ...rest.filter((part) => !HOUSE.test(part))].join(', ').split(/,? and |, /);
  return `${names.length > 2 ? `${names[0]} and others` : names.join(' and ')}, ${year}`;
}

/** Where a fact comes from, in one line. Who the others are is in the notes. */
export function sayFrom(from: From): string {
  const all = sourcesOf(from);
  const [first, ...others] = all.filter((one) => typeof one === 'string');
  if (first === undefined) return 'A guess, and why';
  const guessed = all.length > others.length + 1;
  const more = others.length > 0 ? `${count(others.length)} more` : guessed ? 'a guess' : '';
  return more ? `${named(first)}, and ${more}` : named(first);
}

const named = (id: SourceId): string => {
  const source = sources[id];
  return source ? cite(source) : `${id}, which is not in the list`;
};

/** Each thing a fact was taken from, once. */
export function eachOf(...froms: readonly From[]): readonly (SourceId | Guess)[] {
  const seen = new Set<string>();
  return froms.flatMap(sourcesOf).filter((one) => {
    const key = typeof one === 'string' ? one : one.guess;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
