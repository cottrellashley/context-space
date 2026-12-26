import { clamp, ease, mix, type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { nth, opened } from '../_shared/coming.ts';
import { between, type Dot, flow, solid } from '../_shared/marks.ts';
import { setIn, TYPE, type Word } from './text.ts';

/** One long edge of a page, from the spine outwards: the four points that a curve is made with. */
type Edge = readonly [spine: Dot, near: Dot, far: Dot, end: Dot];
interface Page {
  readonly upper: Edge;
  readonly lower: Edge;
}

/** From the spine to the outer edge of a page. */
const WIDE = 0.61;
/** The pages under the open ones: how much lower the foot of each shows, from the cover up, and how heavy its line is. */
const UNDER = [
  [0.0915, 1.15],
  [0.061, 0.5],
  [0.0305, 0.5],
] as const;

/** Where a line of type begins and ends, as shares of the way from the spine to the outer edge. */
const [BEGIN, END] = [0.2, 0.9];
/** Where a line ends that has the great letter beside it, and where the last line of a chapter ends. */
const [BESIDE, LAST] = [0.515, 0.57];

/** A large page has this many lines, and a small one has room for only so many. */
const [MOST, FEWEST] = [9, 6];

/** A page is turned every so many seconds, and takes this long. */
const [EVERY, TURN] = [7.5, 1.4];

/**
 * A page that rises out of the spine and falls again to its outer edge. `across` is 1 for one that lies open on the
 * right and -1 for one on the left. On its way from the one to the other it is `up`, which is 1 when it stands
 * straight out of the book.
 */
const page = (across: number, up: number): Page => ({
  upper: [
    [0, -0.262],
    [0.2 * WIDE * across, -0.384 - 0.037 * up],
    [0.6 * WIDE * across, -0.366 - 0.122 * up],
    [WIDE * across, -0.287 - 0.159 * up],
  ],
  lower: [
    [0, 0.2745],
    [0.2 * WIDE * across, 0.1525 - 0.037 * up],
    [0.6 * WIDE * across, 0.171 - 0.122 * up],
    [WIDE * across, 0.25 - 0.159 * up],
  ],
});

/** The point a share of the way along an edge. */
function along([a, b, c, d]: Edge, u: number): Dot {
  const v = 1 - u;
  const [p, q, r, s] = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u];
  return [p * a[0] + q * b[0] + r * c[0] + s * d[0], p * a[1] + q * b[1] + r * c[1] + s * d[1]];
}

/** A point on a page: how far out from the spine, and how far down from the upper edge. */
function on({ upper, lower }: Page, out: number, down: number): Dot {
  const [x, top] = along(upper, out);
  return [x, mix(top, along(lower, out)[1], down)];
}

/** The points of a line of type, from its left to its right. */
function rule(leaf: Page, from: number, till: number, down: number): Dot[] {
  const [left, right] = leaf.upper[3][0] < 0 ? [till, from] : [from, till];
  return Array.from({ length: 13 }, (_, i) => on(leaf, mix(left, right, i / 12), down));
}

const lengthOf = (points: readonly Dot[]): number =>
  points.reduce(
    (sum, [x, y], i) => sum + (i ? Math.hypot(x - points[i - 1]![0], y - points[i - 1]![1]) : 0),
    0,
  );

/** What is written, on a left page and the right one beside it, and then on the next two, and so on round again. */
const WRITTEN = ((): Word[][][] => {
  const upTo = (till: number, lines: number): number[] =>
    Array(lines).fill(lengthOf(rule(page(1, 0), BEGIN, till, 0)));
  const lines = [...upTo(BESIDE, 4), ...upTo(END, MOST - 4), ...upTo(END, MOST - 1), ...upTo(LAST, 1)];
  return setIn(lines).flatMap((opening) => [opening.slice(0, MOST), opening.slice(MOST)]);
})();

/** Round a page, but for the side that is in the spine. */
const outline =
  ({ upper, lower }: Page, under = 0): Trace =>
  (to) => {
    const [, a, b, c] = upper;
    const [f, e, d, corner] = lower;
    to.moveTo(upper[0][0], upper[0][1]);
    to.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1]);
    to.lineTo(corner[0], corner[1] + under);
    to.bezierCurveTo(d[0], d[1] + under, e[0], e[1] + under, f[0], f[1] + under);
  };

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  // there is room for more lines on a larger page, and they come in at the foot of it
  const lines = mix(FEWEST, MOST, ease(px, 45, 75));
  // and from near they can be read
  const near = ease(px, 300, 400);
  opened(pen, presence, () => {
    for (const [under, weight] of UNDER) {
      for (const side of [-1, 1]) {
        const edge = outline(page(side, 0), under);
        pen.clear(edge);
        pen.ink(edge, { weight, ink: 'mind' });
      }
    }
    // it lies still for a while before a page is turned, so that nobody comes to it half way through one
    const turned = ((seconds % EVERY) - (EVERY - TURN)) / TURN;
    // the pages are counted from the first, two to an opening. The left one lies there and the right one is turned
    const left = 2 * Math.floor(seconds / EVERY);
    const text = (page: number): readonly Word[][] => WRITTEN[page % WRITTEN.length]!;
    leaf(pen, { across: -1, up: 0, lines, near, text: text(left) });
    leaf(pen, { across: 1, up: 0, lines, near, text: text(turned > 0 ? left + 3 : left + 1) });
    if (turned > 0) {
      const angle = (ease(turned) * TAU) / 2;
      const [across, up] = [Math.cos(angle), Math.sin(angle)];
      leaf(pen, { across, up, lines, near, text: text(across < 0 ? left + 2 : left + 1) });
    }

    pen.ink(
      (to) => {
        to.moveTo(0, -0.262);
        to.lineTo(0, 0.2745);
      },
      { ink: 'mind' },
    );
  });
}

interface Leaf {
  readonly across: number;
  readonly up: number;
  /** How many lines there is room for. */
  readonly lines: number;
  /** How far they have turned into words, from 0 to 1. */
  readonly near: number;
  readonly text: readonly Word[][];
}

/** A page and what is on it. A chapter begins on every left one, with a great letter, and ends on every right one. */
function leaf(pen: Pen, { across, up, lines, near, text }: Leaf): void {
  const isLeft = across < 0;
  const leaf = page(across, up);
  const edge = outline(leaf);
  solid(pen, edge, 'mind', 0.035 * Math.abs(across));
  if (!isLeft) {
    // it is darker where it goes down into the spine, but not so far out that it is in the way of the words
    pen.within(edge, () =>
      pen.hatch(box(0, -1, mix(0.0915, 0.075, near) * across, 2), {
        angle: 1.2,
        gap: 0.045,
        weight: 0.5,
        strength: 0.55,
        ink: 'mind',
      }),
    );
  }

  const write = (): void => {
    for (let row = 0; row < lines; row++) {
      const down = (row + 1) / (lines + 1);
      const end = isLeft ? endOnLeft(down, lines - row) : endOnRight(lines - row);
      // the first lines are the first that can be read
      type(pen, rule(leaf, BEGIN, end, down), text[row]!, nth(near, row, MOST));
    }
  };
  // on a page that stands nearly on its edge the ends of the words would stick out
  if (near > 0 && up > 0) pen.within(edge, write);
  else write();

  if (isLeft) {
    const [x, y] = on(leaf, 0.75, 0.265);
    pen.at({ x, y, size: 1 }, () =>
      pen.stretch(-across, 1, () => pen.letters('A', 0, 0, { size: 0.3, face: 'display', ink: 'mind' })),
    );
  }
  pen.ink(edge, { weight: 0.95, ink: 'mind' });
}

/** How far a line goes that is this far down a left page. `left` is how many lines there are from it to the last. */
function endOnLeft(down: number, left: number): number {
  const full = mix(BESIDE, END, ease(down, 0.43, 0.5));
  return mix(BEGIN, full, clamp(left));
}

/** The same on a right page, where the last line is a short one. */
const endOnRight = (left: number): number =>
  left < 1 ? mix(BEGIN, LAST, left) : mix(LAST, END, clamp(left - 1));

/** One line of type. From far away it is a line, and as one comes near its words stand up out of it. */
function type(pen: Pen, line: readonly Dot[], words: readonly Word[], near: number): void {
  const stroke = { weight: 0.62, ink: 'mind' };
  if (near === 0) {
    pen.ink((to) => flow(to, line), stroke);
    return;
  }
  words.forEach(({ text, wide, from, till }, i) => {
    const middle = (from + till) / 2;
    if (near < 1) {
      // what is left of the line under this word
      const start = i === 0 ? 0 : (words[i - 1]!.till + from) / 2;
      const end = i === words.length - 1 ? 1 : (till + words[i + 1]!.from) / 2;
      pen.ink((to) => flow(to, between(line, mix(start, middle, near), mix(end, middle, near))), stroke);
    }
    const [a, b] = [between(line, from, middle)[0]!, between(line, middle, till).at(-1)!];
    const place = {
      x: (a[0] + b[0]) / 2,
      y: (a[1] + b[1]) / 2,
      size: 1,
      turn: Math.atan2(b[1] - a[1], b[0] - a[0]),
    };
    pen.at(place, () =>
      // a page that is being turned is seen from its side, and so are the words on it
      pen.stretch(Math.hypot(b[0] - a[0], b[1] - a[1]) / wide, near, () =>
        pen.letters(text, 0, -0.306 * TYPE, { size: TYPE, face: 'body', ink: 'mind' }),
      ),
    );
  });
}
