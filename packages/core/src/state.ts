import type { LonLat } from '@hkp/finder';

/**
 * Everything that decides what a reader sees. The first four are what they set. The picture, the mini-map, the side page
 * and the border to the mind all read this and keep no state of their own.
 */
export interface State {
  /** Scale: how wide the view is, in metres, along the shorter side of the part of the page that is left for the universe. */
  readonly across: number;
  /** Time: the year of the calendar, with its fraction. There is a year 0, which is 1 BC. */
  readonly year: number;
  /** Complexity: the object that the view is held on. It has the name that it has on the mini-map. */
  readonly object: string;
  readonly lens: string;
  /** The middle of the view, in degrees, on an object that has ground. */
  readonly at: LonLat;
  /** The asset that was picked, if any. */
  readonly picked?: string;
  /** The page that is open beside the universe: the name of an asset, or of anything else that somebody wrote about. */
  readonly page?: string;
  /** The asset that the view goes along with, such as a person on their way through a life. */
  readonly track?: string;
  /** The idea that the reader is inside, in the world of the mind, and the one who held it and let them in. */
  readonly mind?: { readonly idea: string; readonly by: string };
  readonly running: boolean;
}

/** What somebody would like the state to be. What is left out stays as it is, and `null` closes or lets go. */
export type Goal = {
  readonly [K in keyof State]?: State[K] | (undefined extends State[K] ? null : never);
};

const TRAVEL = ['object', 'across', 'year', 'at'] as const;
/** The part of a goal that takes a journey, and whether time should run at the end of it. The rest can be done at once. */
export type Journey = Pick<Goal, (typeof TRAVEL)[number] | 'running'>;

export function journeyIn(goal: Goal): Journey | undefined {
  if (!TRAVEL.some((k) => goal[k] !== undefined)) return undefined;
  const parts = [...TRAVEL, 'running' as const].filter((k) => goal[k] !== undefined).map((k) => [k, goal[k]]);
  return Object.fromEntries(parts) as Journey;
}

export function changed(state: State, goal: Goal): State {
  const next = { ...state } as Record<string, unknown>;
  for (const [k, v] of Object.entries(goal)) {
    if (v === null) delete next[k];
    else if (v !== undefined) next[k] = v;
  }
  return next as unknown as State;
}
