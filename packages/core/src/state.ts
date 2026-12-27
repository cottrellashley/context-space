import type { LonLat } from '@hkp/finder';

/**
 * From where a world is looked at. The universe and the mind have the same settings, each its own, and neither of them
 * moves the other.
 */
export interface View {
  /**
   * Scale: how wide the view is, along the shorter side of the part of the page that is left for it. In the universe that
   * is in metres. In the mind 1 is the whole of its map.
   */
  readonly across: number;
  /** Time: the year of the calendar, with its fraction. There is a year 0, which is 1 BC. */
  readonly year: number;
  /** Complexity: what the view is held on. In the universe it has the name that it has on the mini-map. */
  readonly object: string;
  /**
   * The middle of the view. On an object that has ground it is in degrees. On the map of the mind it is from -1 to 1
   * across and down.
   */
  readonly at: LonLat;
  /** The asset that the view goes along with, such as a person on their way through a life. */
  readonly track?: string;
  readonly running: boolean;
}

/**
 * Everything that decides what a reader sees. Its own view is that of the universe, and `mind` is that of the mind. The
 * pictures, the mini-map and the side page all read this and keep no state of their own.
 */
export interface State extends View {
  readonly mind: View;
  /** Which of the two worlds are on the page. */
  readonly shown: 'universe' | 'mind' | 'both';
  /** The concept that the reader is with, if any. This is what joins the two worlds: each shows it in its own way. */
  readonly picked?: string;
  /** The page that is open beside them: the name of an asset, or of anything else that somebody wrote about. */
  readonly page?: string;
  readonly lens: string;
}
/** What there has to be at the beginning. The mind is looked at as a whole, if nothing is said about it. */
export type Start = Omit<State, 'mind' | 'shown'> & Partial<Pick<State, 'mind' | 'shown'>>;

type Wish<T> = { readonly [K in keyof T]?: T[K] | (undefined extends T[K] ? null : never) };
/** What somebody would like a view to be. What is left out stays as it is, and `null` lets go. */
export type ViewGoal = Wish<View>;
/** The same for the whole state. */
export type Goal = Wish<Omit<State, 'mind'>> & { readonly mind?: ViewGoal };

const TRAVEL = ['object', 'across', 'year', 'at'] as const;
/** The part of a goal that takes a journey, and whether time should run at the end of it. The rest can be done at once. */
export type Journey = Pick<ViewGoal, (typeof TRAVEL)[number] | 'running'>;

export function journeyIn(goal: ViewGoal): Journey | undefined {
  if (!TRAVEL.some((k) => goal[k] !== undefined)) return undefined;
  const parts = [...TRAVEL, 'running' as const].filter((k) => goal[k] !== undefined).map((k) => [k, goal[k]]);
  return Object.fromEntries(parts) as Journey;
}

function put<T>(is: T, goal: object): T {
  const next = { ...is } as Record<string, unknown>;
  for (const [k, v] of Object.entries(goal)) {
    if (v === null) delete next[k];
    else if (v !== undefined) next[k] = v;
  }
  return next as T;
}
export function changed(state: State, { mind, ...goal }: Goal): State {
  const next = put(state, goal);
  return mind ? { ...next, mind: put(state.mind, mind) } : next;
}
