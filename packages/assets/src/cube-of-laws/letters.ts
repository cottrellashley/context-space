import { ease, mix, type Pen } from '@hkp/engine';
import { disc } from '../_shared/marks.ts';
import { CONSTANTS, THEORIES } from './theories.ts';

/** Where a corner is on the page, and how near it is to us. */
export type Corner = readonly [x: number, y: number, nearness: number];

/** How tall the cube has to be before there is room for the signs of the constants, and then for the names. In pixels. */
const SIGNS = 150;
export const NAMES = 300;
/** They grow in just before that, so that nothing appears at once while somebody comes nearer. */
export const signsAt = (px: number): number => ease(px, 0.93 * SIGNS, SIGNS);
const namesAt = (px: number): number => ease(px, 0.95 * NAMES, NAMES);

/** How wide a letter is for its height, more or less. The pen cannot say, and it is only needed for leaving room. */
const LETTER = 0.46;
const LONGEST = Math.max(...THEORIES.flatMap(({ name }) => name.map((line) => line.length)));
const nameSize = (px: number): number => mix(12, 24, ease(px, NAMES, 1000)) / Math.max(px, NAMES);
/** Half the width of a name. */
const half = (letters: number, size: number): number => (letters * LETTER * size) / 2;
/** A name is moved out from the middle of the cube by so much of that, so that it stands clear of the edges. */
const OUT = 0.8;

/** How far the names reach to the side of the outermost corners. */
export const namesReach = (px: number): number => (1 + OUT) * half(LONGEST, nameSize(px));

/** The sign of a constant stands about half way along its edge, and the edge is broken for it. */
export function signs(pen: Pen, corners: readonly Corner[], px: number, grown: number): void {
  const usual = (mix(15, 34, ease(px, SIGNS, 1000)) / px) * grown * signsAt(px);
  if (usual === 0) return;
  const [x0, y0, near0] = corners[0]!;
  for (const { bit, sign } of CONSTANTS) {
    const [x1, y1, near1] = corners[bit]!;
    // while its edge is seen nearly end on there is no room for it
    const size = usual * ease(Math.hypot(x1 - x0, y1 - y0), 2.4 * usual, 4 * usual);
    if (size === 0) continue;
    // a little towards the nearer end, away from the name that is inside the cube
    const along = 0.5 + 0.2 * (near1 - near0);
    const [x, y] = [mix(x0, x1, along), mix(y0, y1, along)];
    pen.clear(disc(x, y, size * 0.6));
    pen.letters(sign, x, y, { size, face: 'italic' });
  }
}

interface Beside {
  readonly px: number;
  readonly x: number;
  readonly y: number;
  /** From -1 on the far left of the cube to 1 on the far right. */
  readonly side: number;
  readonly radius: number;
  readonly grown: number;
}

/** The name of one of the upper corners stands above it, and that of one of the lower corners below. */
export function name(pen: Pen, corner: number, { px, x, y, side, radius, grown }: Beside): void {
  const size = nameSize(px) * Math.min(1, grown) * namesAt(px);
  if (size === 0) return;
  const lines = THEORIES[corner]!.name;
  const above = (corner & 2) !== 0;
  const middle = x + side * OUT * half(Math.max(...lines.map((line) => line.length)), size);
  lines.forEach((line, i) => {
    const row = radius + size * (0.75 + 1.1 * (above ? lines.length - 1 - i : i));
    const at = above ? y - row : y + row;
    const wide = half(line.length, size) + 0.25 * size;
    pen.clear((to) => to.rect(middle - wide, at - size * 0.5, 2 * wide, size));
    pen.letters(line, middle, at, { size, face: 'ui' });
  });
}
