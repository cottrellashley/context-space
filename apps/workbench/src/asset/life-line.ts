import {
  type Ago,
  type AnyFacts,
  clamp,
  type Life,
  type State,
  sayAgo,
  type Tempo,
  tempo,
} from '@hkp/engine';
import { type Mark, WHOLE } from '../ages.ts';

/** So many steps lead through a life that has nothing marked in it. */
const EVEN = 8;
/** How much is shown of the time before a thing began, and after it ended, against the length of its life. */
const ROUND = 0.06;

const inOrder = (stops: readonly Ago[]): Ago[] => [...new Set(stops)].sort((a, b) => a - b);

/**
 * How time passes on the page of one asset. It is the time of its own life, and not that of the universe: a phone has
 * twenty years and a stone has four billion, and each gets the whole of the line.
 *
 * The stops an asset gives are its own choice and are kept. Without them there is one at each of its states, so that
 * every state has as much room on the line as any other. Either way the line goes through all of its life, also where
 * nothing is marked in it. Without states time runs evenly.
 */
export function lifeLine(facts: AnyFacts): Tempo {
  const states = ((facts.changes?.time ?? []) as readonly State[]).map((state) => state.at);
  const own = facts.stops && facts.stops.length > 1 ? facts.stops : states;
  const life = facts.place.life as Life | 'always';
  if (life === 'always') {
    const stops = inOrder([0, ...own]);
    return stops.length > 1 ? tempo(stops) : WHOLE;
  }
  const to = life.to ?? 0;
  const length = life.from - to;
  const youngest = to > 0 ? Math.max(0, to - length * ROUND) : 0;
  const oldest = clamp(life.from + length * ROUND, life.from, WHOLE.last);
  if (own.length > 1) return tempo(inOrder([youngest, ...own, life.from]));
  const even = Array.from({ length: EVEN + 1 }, (_, i) => youngest + ((oldest - youngest) * i) / EVEN);
  return tempo(even);
}

/** A moment to begin at: the one asked for, brought within the time that it was there. */
export function within(facts: AnyFacts, ago: Ago): Ago {
  const life = facts.place.life as Life | 'always';
  if (life === 'always') return ago;
  const whole = life.from - (life.rise ?? (life.from - (life.to ?? 0)) / 100);
  return clamp(ago, life.to === undefined ? 0 : (life.to + life.from) / 2, Math.max(whole, 0));
}

/**
 * The moments to mark on the line: each of its states, or where its life begins if it has none, and in any case where its
 * life ends. For what is still there that is today, which a reader has to be able to go back to by a touch.
 */
export function marksOf(facts: AnyFacts, { first, last }: Tempo): Mark[] {
  const states = ((facts.changes?.time ?? []) as readonly State[]).map((state) => state.at);
  const life = facts.place.life as Life | 'always';
  const [from, to] = life === 'always' ? [last, first] : [life.from, life.to ?? 0];
  return inOrder([...(states.length > 0 ? states : [from]), to])
    .filter((at) => at >= first && at <= last)
    .map((at) => ({ at, name: sayAgo(at) }));
}
