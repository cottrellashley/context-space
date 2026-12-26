/**
 * What there is on the chip itself. A block of a chip is made of smaller blocks, those are made of smaller ones again,
 * and so on down, further than anybody can see. So there is always more to see for whoever comes nearer. What is here
 * goes down far enough for a chip as large as a screen. It is made up, and it is of no chip in particular.
 */
import { seeded } from '@hkp/engine';

/** Half the width of the chip. */
export const CHIP = 0.155;
/** Where the block on the left ends and the two on the right begin, which lie one above the other. */
export const MIDDLE = 0.012;
/**
 * From one row to the next in the blocks that are made of rows. It goes five times into half the chip, so that the last
 * row ends at the edge of the chip and not beside it.
 */
export const ROW = CHIP / 5;

/** A line between two parts of a block, and how wide the narrower of the two is. */
export interface Cut {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
  readonly part: number;
}

const random = seeded(12);

/** A block cut in two, and each part of it cut in two, and so on, always across its longer side. */
function halved(x: number, y: number, wide: number, tall: number, times: number): Cut[] {
  if (times === 0) return [];
  const share = 0.34 + 0.32 * random();
  const less = Math.min(share, 1 - share);
  if (wide > tall) {
    const left = share * wide;
    return [
      { x: x + left, y, dx: 0, dy: tall, part: less * wide },
      ...halved(x, y, left, tall, times - 1),
      ...halved(x + left, y, wide - left, tall, times - 1),
    ];
  }
  const upper = share * tall;
  return [
    { x, y: y + upper, dx: wide, dy: 0, part: less * tall },
    ...halved(x, y, wide, upper, times - 1),
    ...halved(x, y + upper, wide, tall - upper, times - 1),
  ];
}

/** Upright strips, cut here and there. */
function strips(): Cut[] {
  const cuts: Cut[] = [];
  for (let i = 0; i < 5; i++) {
    const left = Math.max(MIDDLE, i * ROW);
    for (let y = 0.006 + random() * 0.02; y < CHIP; y += 0.008 + random() * 0.03) {
      cuts.push({ x: left, y, dx: (i + 1) * ROW - left, dy: 0, part: 0.018 });
    }
  }
  return cuts;
}

/** Rows and columns of squares, each of them made of four, and each of those of four. */
function squares(): Cut[] {
  const cuts: Cut[] = [];
  for (const [times, step] of [1, 2, 4].map((times) => [times, ROW / times] as const)) {
    for (let i = 1 - 5 * times; i < 5 * times; i++) {
      // every other line is there already
      if (times > 1 && i % 2 === 0) continue;
      if (i * step < MIDDLE) cuts.push({ x: i * step, y: -CHIP, dx: 0, dy: 2 * CHIP, part: step });
      cuts.push({ x: -CHIP, y: i * step, dx: MIDDLE + CHIP, dy: 0, part: step });
    }
  }
  return cuts;
}

export const CUTS: readonly Cut[] = [
  ...squares(),
  ...halved(MIDDLE, -CHIP, CHIP - MIDDLE, CHIP, 7),
  ...strips(),
];
