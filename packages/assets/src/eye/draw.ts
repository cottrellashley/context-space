import { ease, mix, type Pen, type Sheet, type Trace, type View } from '@hkp/engine';
import { past, slow } from '../_shared/coming.ts';
import type { Dot } from '../_shared/marks.ts';
import { ruled } from '../_shared/ruled.ts';
import { iris } from './iris.ts';

/** A line between two ends, and two points that it leans towards on its way. */
type Arch = readonly [from: Dot, first: Dot, second: Dot, to: Dot];

const LEFT: Dot = [-0.632, 0.092];
const RIGHT: Dot = [0.612, 0.02];
const UPPER_LID = {
  open: [LEFT, [-0.408, -0.245], [0.163, -0.428], RIGHT],
  shut: [LEFT, [-0.408, 0.265], [0.163, 0.367], RIGHT],
} satisfies Record<string, Arch>;
const LOWER_LID: Arch = [RIGHT, [0.306, 0.306], [-0.286, 0.367], LEFT];
/** The upper lid throws a shadow on the eye. This is the lower edge of it. */
const SHADOW = {
  open: [RIGHT, [0.204, -0.275], [-0.347, -0.122], LEFT],
  shut: [RIGHT, [0.163, 0.367], [-0.408, 0.265], LEFT],
} satisfies Record<string, Arch>;
/** The crease above the upper lid goes with it, but not so far. */
const CREASE = {
  open: [
    [-0.51, -0.143],
    [-0.245, -0.388],
    [0.204, -0.469],
    [0.592, -0.122],
  ],
  shut: [
    [-0.51, -0.061],
    [-0.245, -0.245],
    [0.204, -0.306],
    [0.592, -0.061],
  ],
} satisfies Record<string, Arch>;

function part(shut: Arch, open: Arch, u: number): Arch {
  const at = (i: 0 | 1 | 2 | 3): Dot => [mix(shut[i][0], open[i][0], u), mix(shut[i][1], open[i][1], u)];
  return [at(0), at(1), at(2), at(3)];
}

const arch =
  ([from, first, second, end]: Arch): Trace =>
  (to) => {
    to.moveTo(...from);
    to.bezierCurveTo(...first, ...second, ...end);
  };

/** One line there and another back, with what is between them. */
const leaf =
  (there: Arch, [, first, second, end]: Arch): Trace =>
  (to: Sheet) => {
    arch(there)(to);
    to.bezierCurveTo(...first, ...second, ...end);
    to.closePath();
  };

/** It looks at one thing after another, and is still while it does. This is how far to the side the n-th of them is. */
const aside = (n: number): number => 0.03 + 0.0765 * Math.sin(2.6 * n + Math.sin(5.1 * n));
function gaze(seconds: number): Dot {
  const looks = seconds / 1.7;
  const n = Math.floor(looks);
  return [mix(aside(n - 1), aside(n), ease(looks - n, 0, 0.13)), -0.015];
}

/** From 0 to 1 and back in a quarter of a second, once every five. */
function blink(seconds: number): number {
  const since = (seconds + 1.4) % 5.1;
  return since < 0.26 ? Math.sin((since / 0.26) * Math.PI) : 0;
}

/** It opens, looks about, and blinks. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const open = past(ease(presence, 0.1, 0.9)) * (1 - 0.94 * blink(seconds));
  const lid = part(UPPER_LID.shut, UPPER_LID.open, open);
  const shadow = part(SHADOW.shut, SHADOW.open, open);
  const ink = 'mind';
  pen.stretch(slow(presence / 0.25), 1, () => {
    const opening = leaf(lid, LOWER_LID);
    pen.clear(opening);
    pen.within(opening, () => {
      iris(pen, gaze(seconds), px);
      ruled(pen, leaf(lid, shadow), { angle: -0.5, gap: 0.032, weight: 0.5, ink, strength: 0.8 });
    });
    pen.ink(opening, { weight: 0.8, ink });
    pen.ink(arch(lid), { weight: 1.5, ink });
    pen.ink(arch(part(CREASE.shut, CREASE.open, open)), { weight: 0.7, ink });
    pen.ink(
      (to) => {
        to.moveTo(-0.306, 0.337);
        to.quadraticCurveTo(0.082, 0.408, 0.408, 0.245);
      },
      { weight: 0.55, ink },
    );
  });
}
