import { ease, mix, type Pen, type View } from '@hkp/engine';
import { past } from '../_shared/coming.ts';
import { disc, turned } from '../_shared/marks.ts';
import { type Corner, NAMES, name, namesReach, signs, signsAt } from './letters.ts';
import { CONSTANTS, countAt, THEORIES } from './theories.ts';

/** From the middle of the cube to the middle of a face. */
const HALF = 0.315;
/** How far we look down on it, in radians. */
const ABOVE = 0.4;
/** How far it is turned when it rests, with no edge or corner in front of another. */
const REST = 0.57;
const QUARTER = Math.PI / 2;
/** How large a corner is, and how much larger the one that nobody has reached. */
const [RADIUS, OPEN] = [0.036, 1.35];

interface Cube {
  readonly px: number;
  readonly presence: number;
  /** 1 while it rests, and 0 while it turns. The names are only there while it rests, or they would run into each other. */
  readonly still: number;
  readonly corners: readonly Corner[];
  /** The corner behind all the others. The three edges that meet there are behind the other edges. */
  readonly hidden: number;
  /** How far to the side a corner can be. */
  readonly reach: number;
}

/** It begins with the theory in which none of the constants count, and from there it takes in one more at a time. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  // it draws in to make room for the names
  const half = mix(HALF, (0.49 - namesReach(px)) / Math.SQRT2, ease(px, 220, NAMES));
  // It turns a quarter at a time and lingers in between, so that it can be read.
  const turning = seconds * 0.22 - 0.24 * Math.sin(seconds * 0.88);
  const still = 1 - ease(Math.abs(turning - Math.round(turning / QUARTER) * QUARTER), 0.32, 0.48);
  const corners = THEORIES.map((_, i): Corner => {
    const side = (bit: number): number => (i & bit ? half : -half);
    return turned([side(1), -side(2), side(4)], REST + turning, -ABOVE);
  });
  const hidden = corners.reduce((far, corner, i) => (corner[2] < corners[far]![2] ? i : far), 0);
  const cube: Cube = { px, presence, still, corners, hidden, reach: half * Math.SQRT2 };

  edges(pen, cube, 'behind');
  corner(pen, cube, hidden);
  edges(pen, cube, 'before');
  signs(pen, corners, px, ease(presence, 0.2, 0.4));
  for (let i = 0; i < corners.length; i++) if (i !== hidden) corner(pen, cube, i);
}

/** The three edges from the first corner are heavier. They are the directions in which the constants are taken in. */
function edges(pen: Pen, { presence, corners, hidden }: Cube, which: 'behind' | 'before'): void {
  const behind = which === 'behind';
  for (let from = 0; from < corners.length; from++) {
    const grown = ease(presence, countAt(from) * 0.24, countAt(from) * 0.24 + 0.28);
    for (const { bit } of CONSTANTS) {
      const to = from | bit;
      if (to === from || grown === 0 || (from === hidden || to === hidden) !== behind) continue;
      const [[x0, y0], [x1, y1]] = [corners[from]!, corners[to]!];
      const weight = (from === 0 ? 1.9 : 0.95) * (behind ? 0.8 : 1);
      pen.ink(
        (on) => {
          on.moveTo(x0, y0);
          on.lineTo(mix(x0, x1, grown), mix(y0, y1, grown));
        },
        { weight, ink: behind && from !== 0 ? 'rule2' : 'ink' },
      );
    }
  }
}

/** Those where one constant counts come after the first, then those with two, and then the last. That one is a question. */
function corner(pen: Pen, { px, presence, still, corners, reach }: Cube, i: number): void {
  const begins = countAt(i) * 0.24;
  const grown = i === 0 ? ease(presence, 0, 0.1) : past(ease(presence, begins + 0.02, begins + 0.24));
  if (grown === 0) return;
  const [x, y] = corners[i]!;
  const asked = THEORIES[i]!.open ? signsAt(px) : 0;
  const radius = RADIUS * grown * mix(1, OPEN, asked);
  pen.clear(disc(x, y, radius));
  pen.ink(disc(x, y, radius), { weight: 1.05, ...(asked > 0 ? { dash: [2.6, 3.2 * asked] } : {}) });
  if (asked > 0) pen.letters('?', x, y, { size: 1.3 * radius * asked, face: 'ui' });
  name(pen, i, { px, x, y, side: x / reach, radius, grown: Math.min(grown, still) });
}
