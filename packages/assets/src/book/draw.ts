import { clamp, ease, mix, type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { opened } from '../_shared/coming.ts';
import { type Dot, flow, solid } from '../_shared/marks.ts';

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
  const lines = mix(6, 9, ease(px, 45, 75));
  opened(pen, presence, () => {
    for (const [under, weight] of UNDER) {
      for (const side of [-1, 1]) {
        const edge = outline(page(side, 0), under);
        pen.clear(edge);
        pen.ink(edge, { weight, ink: 'mind' });
      }
    }
    leaf(pen, -1, 0, lines);
    leaf(pen, 1, 0, lines);

    // it lies still for a while before a page is turned, so that nobody comes to it half way through one
    const turned = ((seconds % EVERY) - (EVERY - TURN)) / TURN;
    if (turned > 0) {
      const angle = (ease(turned) * TAU) / 2;
      leaf(pen, Math.cos(angle), Math.sin(angle), lines);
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

/** A page and what is on it. A chapter begins on every left one, with a great letter, and ends on every right one. */
function leaf(pen: Pen, across: number, up: number, lines: number): void {
  const isLeft = across < 0;
  const leaf = page(across, up);
  const edge = outline(leaf);
  solid(pen, edge, 'mind', 0.035 * Math.abs(across));
  if (!isLeft) {
    // it is darker where it goes down into the spine
    pen.within(edge, () =>
      pen.hatch(box(0, -1, 0.0915 * across, 2), {
        angle: 1.2,
        gap: 0.045,
        weight: 0.5,
        strength: 0.55,
        ink: 'mind',
      }),
    );
  }

  pen.ink(
    (to) => {
      for (let row = 0; row < lines; row++) {
        const down = (row + 1) / (lines + 1);
        const end = isLeft ? endOnLeft(down, lines - row) : endOnRight(lines - row);
        const points = Array.from({ length: 5 }, (_, i) => on(leaf, mix(BEGIN, end, i / 4), down));
        flow(to, points);
      }
    },
    { weight: 0.62, ink: 'mind' },
  );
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
