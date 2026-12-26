import { type Ago, type AnyFacts, type Life, lifeOf, sayAgo } from '@hkp/engine';

/** How long there has been such a thing, in a sentence that is right for one stone, for all coins and for the Earth. */
export function sayLife(life: Life | 'always'): string {
  if (life === 'always') return 'It has no beginning.';
  return `From ${sayAgo(life.from)} ${life.to === undefined ? 'until today' : `to ${sayAgo(life.to)}`}.`;
}

/** What to say of a moment at which it was not there, or nothing if it was. */
export function sayAbsence(facts: AnyFacts, ago: Ago): string | undefined {
  const life = facts.place.life as Life | 'always';
  if (life === 'always') return undefined;
  const { from, to } = lifeOf(life);
  if (ago > from) return 'Not there yet.';
  if (ago < to) return 'No longer there.';
  return undefined;
}
