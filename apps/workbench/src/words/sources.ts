import { type Source, sources } from '@hkp/assets';
import { type From, type Guess, type SourceId, sourcesOf } from '@hkp/engine';
import { count } from './numbers.ts';

/** What an institution has in its name and a person does not. */
const HOUSE =
  /\b(Academy|Agency|Archives?|Building|Cent(er|re)|College|Commission|Department|Foundation|Institut\w*|Laborator\w*|Library|Museum|Observatory|Press|School|Society|Survey|University)\b/;

/** Who wrote it, one name after another, or the house it comes from. */
function authors({ by }: Source): readonly string[] {
  // the authors come first, one after another, and then where it was printed or who they work for
  const [people = ''] = by.split(/, (?:in|for|at|on|from) /);
  const [first = '', ...rest] = people.split(', ');
  if (HOUSE.test(first)) return [first];
  return [first, ...rest.filter((part) => !HOUSE.test(part))].join(', ').split(/,? and |, /);
}

/** Who says so, in as few words as will find it: "Simon A. Wilde and others, 2001". */
export function cite(source: Source): string {
  const names = authors(source);
  return `${names.length > 2 ? `${names[0]} and others` : names.join(' and ')}, ${source.year}`;
}

/** Where a fact comes from, in one line. The notes say it in full. */
export interface Naming {
  readonly full: string;
  /** With fewer words, for a line that is too short for all of them. */
  readonly short: string;
}

export function sayFrom(from: From): Naming {
  const all = sourcesOf(from);
  const ids = all.filter((one) => typeof one === 'string');
  const [first] = ids;
  if (first === undefined) return { full: 'A guess, and why', short: 'A guess, and why' };
  const source = sources[first];
  const full = source ? cite(source) : `${first}, which is not in the list`;
  if (all.length === 1 || !source) return { full, short: full };
  const [name = '', ...others] = authors(source);
  const several = ids.length > 1;
  const lead = several || others.length > 1 ? `${name} and others` : [name, ...others].join(' and ');
  return several
    ? { full: `${full}, and ${count(ids.length - 1)} more`, short: lead }
    : { full: `${full}, and a guess`, short: `${lead}, and a guess` };
}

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
