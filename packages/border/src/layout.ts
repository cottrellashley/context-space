export type Point = readonly [number, number];

/** The whole shape on one page, in pixels: two large ends, and a short join between them. */
export interface Layout {
  /** The middle and size of the end that holds the universe, and of the ball inside it. */
  readonly universe: Point;
  readonly mind: Point;
  readonly end: number;
  readonly ball: number;
  /** The middle of the join, for a touch. */
  readonly gate: Point;
  /** The eye, how large it is, and which way the join runs: from the universe to the mind. */
  readonly eye: Point;
  readonly r: number;
  readonly along: number;
  readonly stacked: boolean;
}
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** As much of the page for each end as there is, side by side on a wide page and one above the other on a tall one. */
export function layOut(b: Box): Layout {
  const stacked = b.h > b.w * 1.1;
  // how much of an end is left between the two of them
  const gap = stacked ? 0.26 : 0.2;
  const lean = 0.36;
  const end = stacked
    ? Math.min(b.w / (2 + lean * 1.5), b.h / (2 + Math.sqrt((2 + gap) ** 2 - (lean * 1.5) ** 2)))
    : Math.min(b.w / (4 + gap), b.h / 2);
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const half = (end * (2 + gap)) / 2;
  const over = stacked ? (end * lean * 1.5) / 2 : half;
  const down = stacked ? Math.sqrt(half * half - over * over) : 0;
  const universe: Point = [cx - over, cy - down];
  const mind: Point = [cx + over, cy + down];
  const r = end * (stacked ? 0.36 : 0.3);
  const along = stacked ? Math.atan2(down, over) : 0;
  const gate: Point = stacked ? [cx, cy] : [cx, cy + end * 0.34];
  return {
    universe,
    mind,
    end,
    ball: end * 0.93,
    gate,
    // seen from the side, all that shows of an eye is in front of the middle of the ball
    eye: [gate[0] + Math.cos(along) * r * 0.68, gate[1] + Math.sin(along) * r * 0.68],
    r,
    along,
    stacked,
  };
}
