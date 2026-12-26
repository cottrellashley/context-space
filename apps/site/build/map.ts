import type { Id, Idea, IdeaMap, Place } from '@hkp/knowledge';
import { type Arrow, arrowOf, DISC } from './arrows.ts';
import { type Stream, streamsOf } from './streams.ts';

/** How far apart the lines of a name are, and how far below its top the first of them stands. */
const LINE = 16;
const STANDS = 12;

export interface Name {
  readonly lines: readonly string[];
  /** Whether it begins, ends or has its middle at `x`. */
  readonly anchor: string;
  /** Where its first line stands, from the middle of the disc. */
  readonly x: number;
  readonly y: number;
}

/** Where the name of an idea goes: on one side of its disc, and moved from there to keep clear of an arrow. */
export function nameOf({ lines, side, nudge: [right, down] = [0, 0] }: Place): Name {
  const tall = LINE * lines.length;
  const sides = {
    below: { anchor: 'middle', x: 0, top: DISC + 6 },
    above: { anchor: 'middle', x: 0, top: 3 - DISC - 6 - tall },
    right: { anchor: 'start', x: DISC + 8, top: 1 - tall / 2 },
    left: { anchor: 'end', x: -DISC - 8, top: 1 - tall / 2 },
  };
  const { anchor, x, top } = sides[side ?? 'below'];
  return { lines, anchor, x: x + right, y: top + STANDS + down };
}

export interface Drawn {
  readonly arrows: readonly (Arrow & { readonly from: Id; readonly to: Id })[];
  readonly streams: readonly Stream[];
}

/** A map as it is drawn. Its ideas say where they are and what they need, and everything else follows from that. */
export function drawn(size: NonNullable<IdeaMap['size']>, ideas: readonly Idea[]): Drawn {
  const places = new Map(ideas.map((idea) => [idea.id, idea.place]));
  const arrows = ideas.flatMap(({ id, needs, place }) =>
    needs.flatMap((from) => {
      // what it needs from another map has no arrow here
      const start = places.get(from)?.at;
      return start ? [{ from, to: id, ...arrowOf(start, place.at, place.bends?.[from]) }] : [];
    }),
  );
  const discs = ideas.map((idea) => idea.place.at);
  return { arrows, streams: streamsOf(size, discs, arrows) };
}
