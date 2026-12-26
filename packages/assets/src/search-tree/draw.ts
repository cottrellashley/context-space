import { clamp, ease, type Pen, type Trace, type View } from '@hkp/engine';
import { about, nth, past } from '../_shared/coming.ts';
import { between, type Dot, disc, poly } from '../_shared/marks.ts';

interface Fork {
  readonly at: Dot;
  /** How many steps down it is. */
  readonly down: number;
  /** What is kept here. All that is smaller is below it to the left, and all that is larger to the right. */
  readonly key: number;
  /** The one above it, by its place in the list. */
  readonly above: number;
}
const FORKS: readonly Fork[] = [
  { at: [0, -0.38], down: 0, key: 4, above: 0 },
  { at: [-0.29, -0.06], down: 1, key: 2, above: 0 },
  { at: [0.29, -0.06], down: 1, key: 6, above: 0 },
  { at: [-0.44, 0.3], down: 2, key: 1, above: 1 },
  { at: [-0.15, 0.3], down: 2, key: 3, above: 1 },
  { at: [0.15, 0.3], down: 2, key: 5, above: 2 },
  { at: [0.44, 0.3], down: 2, key: 7, above: 2 },
];
const RADIUS = 0.088;

/** One search after another, each by its way down. */
const SEARCHES = [
  [0, 1, 4],
  [0, 2, 6],
  [0, 1, 3],
  [0, 2, 5],
];
/** How many seconds there are from one search to the next. */
const EVERY = 3.6;

/** The part of a way that is marked, in steps from the top. */
interface Marked {
  readonly way: readonly number[];
  readonly from: number;
  readonly to: number;
}

/** A search leaves a mark on its way down. The mark goes after it when the next one begins. */
function marks(seconds: number): readonly Marked[] {
  const turn = seconds / EVERY + 0.36;
  const now = Math.floor(turn);
  const way = (search: number): readonly number[] => SEARCHES[(search + SEARCHES.length) % SEARCHES.length]!;
  return [
    { way: way(now - 1), from: 2 * ease(turn - now, 0, 0.3), to: 2 },
    { way: way(now), from: 0, to: 2 * ease(turn - now, 0.02, 0.32) },
  ];
}

/** How far a place in the tree is marked, from 0 to 1. */
const markedAt = (place: number, { way, from, to }: Marked): number => {
  const step = way.indexOf(place);
  return step < 0 ? 0 : ease(to, step - 0.25, step) * (1 - ease(from, step - 0.25, step));
};

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  // first the tree, step by step down, and then the first search
  const tree = (i: number): number => nth(presence / 0.8, i, 5, 1.4);
  const begun = clamp((presence - 0.8) / 0.2);
  const marked = marks(seconds).map((mark) => ({ ...mark, to: Math.min(mark.to, 2 * begun) }));

  const lines: Trace = (to) => {
    for (const { at, down, above } of FORKS) {
      if (down > 0) poly(to, between([FORKS[above]!.at, at], 0, tree(2 * down - 1)), false);
    }
  };
  pen.ink(lines, { weight: 0.8, ink: 'mind' });
  for (const { way, from, to } of marked) {
    const points = way.map((i) => FORKS[i]!.at);
    pen.ink((sheet) => poly(sheet, between(points, from / 2, to / 2), false), { weight: 1.6, ink: 'mind' });
  }

  // a dot shows the way while it is small, and when it is large there is room for what is kept in the tree
  const dotted = 1 - ease(px, 100, 130);
  const written = ease(px, 130, 165);
  FORKS.forEach(({ at: [x, y], down, key }, i) => {
    const on = i === 0 ? ease(begun, 0, 0.2) : Math.max(...marked.map((mark) => markedAt(i, mark)));
    about(pen, x, y, past(tree(2 * down)), () => {
      const ring = disc(x, y, RADIUS);
      pen.clear(ring);
      if (on > 0) pen.wash(disc(x, y, RADIUS * on), 'mind', { shift: 0 });
      pen.ink(ring, { ink: 'mind' });
      if (on * dotted > 0) pen.fill(disc(x, y, 0.36 * RADIUS * on * dotted), 'mind');
      if (written > 0) pen.letters(String(key), x, y, { size: 0.12 * written, face: 'body', ink: 'mind' });
    });
  });
}
