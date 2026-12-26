import type { Pen, Placement, View } from '@hkp/engine';
import { nearer, nth } from '../_shared/coming.ts';
import { GROUND, walker } from '../_shared/walker.ts';

/** On the ground, but smaller, because they are further away. */
const standing = (x: number, tall: number): Placement => ({ x, y: GROUND * (1 - tall), size: tall });

/** Those behind: where they are, and how many seconds they are ahead in their step. */
const BEHIND = [
  { place: standing(-0.3, 0.86), ahead: 0.7 },
  { place: standing(0.3, 0.9), ahead: 2 },
];

export function draw(pen: Pen, { seconds, presence, open }: View): void {
  const coming = (i: number, one: () => void): void => nearer(pen, nth(presence, i, 3), one, -0.2);

  BEHIND.forEach(({ place, ahead }, i) => {
    pen.at(place, () => coming(i, () => walker(seconds + ahead).draw(pen)));
  });

  // The one in front. Once the crowd has opened they are a part, which comes in its own time and is drawn over this.
  const front = walker(seconds);
  const apart = open > 0;
  // A line of bare paper goes round them where they cross somebody behind.
  for (const { place, ahead } of apart && presence < 1 ? [] : BEHIND) {
    const back = { x: -place.x / place.size, y: -place.y / place.size, size: 1 / place.size };
    pen.at(place, () =>
      walker(seconds + ahead).within(pen, () => pen.at(back, () => coming(2, () => front.rim(pen)))),
    );
  }
  if (!apart) coming(2, () => front.draw(pen));
}
