import { asset, contour, ease, easeLog, mix, type Pen, type Trace, type View } from '@hkp/engine';
import { disc } from '../_shared/marks.ts';
import { drawBalls } from '../_shared/water/balls.ts';
import { ATOMS_FROM, HYDROGENS, OXYGEN, OXYGEN_BALL, TALL } from '../_shared/water/parts.ts';
import { waterMolecule } from './facts.ts';

/** How far the colour of an atom reaches when the molecule is one cloud: a hydrogen, and the oxygen. */
const [NEAR, FAR] = [0.65e-10 / TALL, 1e-10 / TALL];

function draw(pen: Pen, { now, px, presence }: View<typeof waterMolecule.values>): void {
  if (px >= ATOMS_FROM) {
    colour(pen, now.cloud, presence);
    return;
  }
  // the lines come to be as fine as those of the atoms, by the time that these draw themselves
  const fine = ease(px, 80, ATOMS_FROM);
  const line = (size: number): number => 1 + fine * (contour(size * px) / contour(px) - 1);
  // it comes about as it does in the drop: first the oxygen, and then the hydrogens come out from behind it
  const [wide, out] = [ease(presence, 0, 0.5), ease(presence, 0.4, 1)];
  drawBalls(pen, { wide, out, lines: [line(OXYGEN.size), line(HYDROGENS[0].size)] });
}

/**
 * The colour under the dots, which the atoms draw. It runs over from the oxygen into the hydrogens, because they share
 * their electrons. As the reader goes in it draws back from each nucleus, and in the end there is nothing but paper.
 */
function colour(pen: Pen, cloud: number, presence: number): void {
  const near = NEAR * ease(cloud, 0.2, 0.75) * presence;
  const far = mix(OXYGEN.size * OXYGEN_BALL, FAR, ease(cloud, 0.1, 0.8)) * presence;
  const all: Trace = (to) => {
    disc(OXYGEN.x, OXYGEN.y, far)(to);
    if (near > 0) for (const { x, y } of HYDROGENS) disc(x, y, near)(to);
  };
  const gone = easeLog(pen.px, 630, 3600);
  // where there is no outline any more there is nothing that it could be out of register with
  let paint = (): void => pen.wash(all, 'sea', { shift: 0.0084 * (1 - ease(cloud, 0, 0.4)) });
  if (gone > 0) {
    for (const { x, y } of [...HYDROGENS, OXYGEN]) {
      const [inner, hole] = [paint, disc(x, y, gone)];
      paint = () => pen.within(hole, inner, 'outside');
    }
  }
  if (gone < 1) paint();
}

export default asset(waterMolecule, { draw });
