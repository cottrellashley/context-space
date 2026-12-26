/** The inside of the drop, where it is drawn at the size of its molecules. */
import { contour, ease, mix, type Pen, type Trace } from '@hkp/engine';
import { disc, flow } from '../_shared/marks.ts';
import { drawBalls } from '../_shared/water/balls.ts';
import { HYDROGEN_BALL, HYDROGENS, OXYGEN, OXYGEN_BALL } from '../_shared/water/parts.ts';
import { bondsAt } from './bonds.ts';
import { atoms, crowd, crowdAt, SIZE } from './crowd.ts';
import { CUT } from './cut.ts';

export const inside: Trace = (to) => flow(to, CUT, true);

/** The radius of the oxygen in a molecule, in units of the drop. */
const ROUND = OXYGEN.size * OXYGEN_BALL * SIZE;
/** How far the colour of a molecule reaches to begin with, against that. */
const FAR = 11.6;
/** From here on it reaches so little that no two are over each other. */
const PARTED = 0.45;

/**
 * The water comes apart. To begin with the colour of each molecule reaches so far that together they are one flat
 * wash. Then it draws in to the oxygen, everywhere at once, and the hydrogens come out from behind it. When the
 * molecules have come so near that each is a drawing of its own, all that is left to do here is what holds them.
 */
export function drawCrowd(pen: Pen, seconds: number, apart: number, molecules: boolean): void {
  // lines as heavy as they are on a molecule of this height that is drawn by itself
  const line = contour(SIZE * pen.px) / contour(pen.px);
  // what holds them is drawn from ball to ball, and it goes when the balls turn into clouds
  drawBonds(pen, seconds, line * ease(apart, 0.85, 1) * (1 - ease(SIZE * pen.px, 116, 160)));
  if (!molecules) return;
  const { places } = crowdAt(seconds);
  const wide = FAR ** (1 - ease(apart, 0, 0.6) ** 0.5);
  if (apart < PARTED) {
    const all: Trace = (to) => {
      for (const [x, y] of atoms(places, OXYGEN)) disc(x, y, ROUND * wide)(to);
    };
    pen.wash(all, 'sea', { shift: 0 });
    return;
  }
  const heavy = line * ease(apart, PARTED, 0.66);
  const balls = { wide, out: ease(apart, 0.52, 0.95), lines: [heavy, heavy] } as const;
  crowd().forEach(({ turn }, i) => {
    pen.at({ x: places[2 * i]!, y: places[2 * i + 1]!, size: SIZE, turn }, () => drawBalls(pen, balls));
  });
}

/** A line lighter than this would be grey, and not a line. */
const FINEST = 0.25;
/** How far from the middle of the hydrogen and of the oxygen the line begins and ends, a little off their balls. */
const [NEAR, OVER] = [1.35 * HYDROGENS[0].size * HYDROGEN_BALL * SIZE, 1.2 * ROUND];

/** Three short cuts from one molecule to the next, finer the less well it holds. */
function drawBonds(pen: Pen, seconds: number, line: number): void {
  if (line < FINEST) return;
  for (const { from, to, holds } of bondsAt(seconds)) {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (line * holds < FINEST || long < NEAR + OVER) continue;
    const at = (u: number): [number, number] => {
      const way = mix(NEAR / long, 1 - OVER / long, u);
      return [mix(from[0], to[0], way), mix(from[1], to[1], way)];
    };
    const cuts: Trace = (sheet) => {
      for (const u of [0, 1, 2]) {
        sheet.moveTo(...at((u + 0.2) / 3));
        sheet.lineTo(...at((u + 0.8) / 3));
      }
    };
    pen.ink(cuts, { weight: line * holds });
  }
}
