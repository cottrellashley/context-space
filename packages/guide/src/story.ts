import type { Aim } from './stage.ts';

/** Metres to the east and to the north of the middle of the scene. North is away from the reader. */
export type Spot = readonly [east: number, north: number];

/** Somebody or something in a story. It is an example of its kind, and never a real person. */
export interface Actor {
  readonly id: string;
  /** Which form it has, from those that belong to the place and the date. */
  readonly form: string;
  /** What to call it, such as "a worker". */
  readonly name?: string;
}
/** Where somebody is in a scene. With one place they stand there, and with more they go from one to the next. */
export interface Move {
  readonly who: string;
  readonly path: readonly Spot[];
  /** When they set out and when they are there, in seconds of the scene. Left out, it is the whole scene. */
  readonly from?: number;
  readonly to?: number;
  /** Whom they turn to while they stand, by id, or `reader`. */
  readonly faces?: string;
  /** Or which way they face then, in degrees: 0 is east, to the right, and 90 is north, away from the reader. */
  readonly turn?: number;
}
export interface Scene {
  readonly view: Aim;
  /** In seconds. Left out, it is as long as its words take to read. */
  readonly lasts?: number;
  readonly say: string;
  /** The records that the words come from, by id. */
  readonly from?: readonly string[];
  /** The words are the agent's own: an explanation, a comparison or something made up. */
  readonly own?: boolean;
  /** What to point at: records that are in view, or actors. */
  readonly points?: readonly string[];
  readonly moves?: readonly Move[];
}
/** A story is data and nothing else, so it can be kept, sent and told again without any agent. */
export interface Story {
  readonly title: string;
  readonly cast?: readonly Actor[];
  readonly scenes: readonly Scene[];
}

/** An actor at one moment. */
export interface Player extends Actor {
  readonly at: Spot;
  /** Which way it faces: 0 is east, and it goes against the clock as seen from above. */
  readonly turn: number;
  /** How far it has walked, in metres, and how fast it is going, in metres a second. */
  readonly gone: number;
  readonly pace: number;
}
export interface Moment {
  readonly title: string;
  readonly scene: number;
  readonly of: number;
  readonly say: string;
  readonly from: readonly string[];
  readonly own: boolean;
  /** Whether anybody in it is made up. */
  readonly acted: boolean;
  readonly points: readonly string[];
  readonly players: readonly Player[];
}

/** So many seconds a reader needs for some words, with a moment to look round first. */
export const reading = (say: string): number => Math.max(4, 2.5 + say.split(/\s+/).length / 2.6);
export const lasts = (s: Scene): number => s.lasts ?? reading(s.say);

/** Whoever faces the reader looks south. */
const READER = -Math.PI / 2;
const far = (a: Spot, b: Spot): number => Math.hypot(b[0] - a[0], b[1] - a[1]);
const way = (a: Spot, b: Spot): number => Math.atan2(b[1] - a[1], b[0] - a[0]);

/** Where somebody is on their path after a share of it, and which way that part leads. */
function along(path: readonly Spot[], u: number): { at: Spot; turn: number | undefined; gone: number } {
  const all = path.slice(1).map((p, i) => far(path[i]!, p));
  const gone = all.reduce((a, b) => a + b, 0) * u;
  let left = gone;
  let turn: number | undefined;
  for (let i = 0; i < all.length; i++) {
    const [a, b] = [path[i]!, path[i + 1]!];
    const long = all[i]!;
    if (!long) continue;
    turn = way(a, b);
    if (left <= long) {
      const k = left / long;
      return { at: [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], turn, gone };
    }
    left -= long;
  }
  return { at: path.at(-1)!, turn, gone };
}

/** One moment of a story. The same second always gives the same picture, so a story can go back as well as on. */
export function momentOf(story: Story, scene: number, sec: number): Moment {
  const s = story.scenes[scene]!;
  const cast = new Map((story.cast ?? []).map((a) => [a.id, a]));
  const long = lasts(s);
  const first = (s.moves ?? []).flatMap((m) => {
    const actor = cast.get(m.who);
    if (!actor || !m.path.length) return [];
    const [from, to] = [m.from ?? 0, m.to ?? long];
    const u = to > from ? Math.min(1, Math.max(0, (sec - from) / (to - from))) : sec >= to ? 1 : 0;
    const { at, turn, gone } = along(m.path, u);
    const goes = m.path.length > 1 && sec > from && sec < to;
    const whole = along(m.path, 1).gone;
    return [{ actor, m, at, turn, gone, goes, pace: goes ? whole / (to - from) : 0 }];
  });
  const players = first.map(({ actor, m, at, turn, gone, goes, pace }): Player => {
    const other = first.find((o) => o.actor.id === m.faces);
    const faces = other
      ? way(at, other.at)
      : m.faces === 'reader'
        ? READER
        : m.turn === undefined
          ? undefined
          : (m.turn * Math.PI) / 180;
    return { ...actor, at, turn: goes ? turn! : (faces ?? turn ?? 0), gone, pace };
  });
  return {
    ...{ title: story.title, scene, of: story.scenes.length, say: s.say, from: s.from ?? [] },
    ...{ own: !!s.own || !s.from?.length, acted: players.length > 0, points: s.points ?? [], players },
  };
}
