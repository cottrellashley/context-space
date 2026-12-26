import { type AnyFacts, type Life, metresOf, type Realm } from '@hkp/engine';

/** What the library can be put in order by. */
export const ORDERS = ['size', 'age', 'world'] as const;
export type Order = (typeof ORDERS)[number];

export const isOrder = (word: string): word is Order => (ORDERS as readonly string[]).includes(word);

/** How tall a thing is while it is there. What has no size comes after everything that has. */
function height(facts: AnyFacts): number {
  const life = facts.place.life as Life | 'always';
  return metresOf(facts, life === 'always' ? 0 : (life.to ?? 0)) ?? 0;
}

const beginning = (facts: AnyFacts): number => {
  const life = facts.place.life as Life | 'always';
  return life === 'always' ? Number.POSITIVE_INFINITY : life.from;
};

const WORLDS: readonly Realm[] = ['matter', 'life', 'mind', 'culture', 'maths'];
const world = (facts: AnyFacts): number => WORLDS.indexOf(facts.realm);

/** Less than nothing if a comes before b. Of two infinities neither is the larger. */
const falling = (a: number, b: number): number => (a === b ? 0 : b - a);

/**
 * From the largest to the smallest, from the oldest to the youngest, or one world after another. Where two are alike in
 * that, the larger comes first, and then the one whose name does.
 */
export function inOrder(all: readonly AnyFacts[], order: Order): AnyFacts[] {
  const size = (a: AnyFacts, b: AnyFacts): number => falling(height(a), height(b));
  const by: Record<Order, (a: AnyFacts, b: AnyFacts) => number> = {
    size,
    age: (a, b) => falling(beginning(a), beginning(b)),
    world: (a, b) => world(a) - world(b),
  };
  return [...all].sort((a, b) => by[order](a, b) || size(a, b) || (a.id < b.id ? -1 : 1));
}
