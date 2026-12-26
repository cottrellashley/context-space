/** One mitochondrion, or the small cell that the first of them was. */
import { ease, mix, type Pen, type Sheet, type Trace } from '@hkp/engine';
import { type Dot, poly } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';

const [LONG, HIGH] = [0.078, 0.036];

export interface Guest {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  readonly size: number;
}

/** Its outline, or one so much further out. */
export const body = ({ x, y, turn, size }: Guest, room = 0): Trace =>
  oval(x, y, LONG * size + room, HIGH * size + room, turn);

/** Where its folds are, along it, and how far down they come. */
const FOLDS = [-2, -1, 0, 1, 2].map((i) => i * 0.024);
const DEEP = 0.018;

/** The inner one of its two skins, which is folded, so that there is more of it to burn the food on. */
function folded(open: number, much: number): Dot[] {
  const [rx, ry, half] = [LONG - 0.0075 * open, HIGH - 0.0075 * open, 0.0055 * open];
  const top = (x: number): number => -ry * Math.sqrt(1 - (x / rx) ** 2);
  const upper = FOLDS.flatMap((x, i): Dot[] => {
    const before = i === 0 ? -rx : FOLDS[i - 1]! + half;
    const roof = Array.from({ length: 8 }, (_, k): Dot => {
      const at = mix(before, x - half, i === 0 ? (k / 8) ** 2 : k / 8);
      return [at, top(at)];
    });
    const deep = mix(top(x), DEEP - half, much);
    const turn = Array.from({ length: 9 }, (_, k): Dot => {
      const a = Math.PI * (1 - k / 8);
      return [x + half * Math.cos(a), deep + half * Math.sin(a)];
    });
    return [...roof, [x - half, top(x - half)], ...turn, [x + half, top(x + half)]];
  });
  const last = Math.acos((FOLDS.at(-1)! + half) / rx);
  const rest = Array.from({ length: 33 }, (_, k): Dot => {
    const a = mix(-last, Math.PI, k / 32);
    return [rx * Math.cos(a), ry * Math.sin(a)];
  });
  return [...upper, ...rest];
}

/** What it is like within, about 0, 0. As a cell of its own it has a thread of its own. Later it is full of folds. */
export function within(pen: Pen, px: number, rooms: number, open: number): void {
  const loops = ease(px, 60, 110) * (1 - ease(rooms, 0.4, 0.55));
  if (loops > 0) {
    const thread = Array.from({ length: 41 }, (_, i): Dot => {
      const a = 0.75 * i;
      return [loops * (mix(-0.046, 0.046, i / 40) + 0.011 * Math.cos(a)), loops * 0.015 * Math.sin(a)];
    });
    pen.ink((to) => poly(to, thread, false), { weight: 0.5 });
  }
  const much = ease(px, 36, 56) * ease(rooms, 0.55, 0.75);
  if (much === 0) return;
  const lines = (to: Sheet): void => {
    // from further off a fold is a line, and at first it does not reach the wall
    const near = ease(px, 100, 240);
    for (const x of FOLDS) {
      const top = mix(-0.026, -HIGH * Math.sqrt(1 - (x / LONG) ** 2), near);
      poly(
        to,
        [
          [x, top],
          [x, mix(top, DEEP, much)],
        ],
        false,
      );
    }
  };
  pen.ink(open > 0 ? (to) => poly(to, folded(open, much)) : lines, { weight: 0.5 });
}
