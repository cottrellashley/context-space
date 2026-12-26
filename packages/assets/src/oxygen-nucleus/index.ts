import { asset, contour, ease, mix, type Pen, type View } from '@hkp/engine';
import { disc } from '../_shared/marks.ts';
import { drawNucleon } from '../_shared/water/nucleon.ts';
import { CLUSTER, SIZE } from './cluster.ts';
import { OPENS, oxygenNucleus } from './facts.ts';

function draw(pen: Pen, { now, seconds, turn, presence, px }: View<typeof oxygenNucleus.values>): void {
  if (px < OPENS) {
    // lines as heavy as they are on one of them that is drawn by itself
    const line = contour(px * SIZE) / contour(px);
    // to begin with they lie close together behind the speck, and then they come out from behind it on all sides
    const far = mix(0.62, 1, now.out);
    for (const { kind, at } of CLUSTER) {
      const look = { inside: 0, seconds, turn: turn + at.turn!, presence, line };
      pen.at({ ...at, x: at.x * far, y: at.y * far }, () => drawNucleon(pen, kind, look));
    }
  }
  const speck = 1 - ease(now.out, 0, 0.8);
  if (speck > 0) pen.fill(disc(0, 0, 0.5 * speck * presence), 'ochre');
}

export default asset(oxygenNucleus, { draw, rate: (px) => (px > 20 && px < OPENS ? 30 : 0) });
