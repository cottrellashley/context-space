import { ease, type Pen, type View } from '@hkp/engine';
import { drawCrowd, inside } from './draw-crowd.ts';
import { body, outline, shine, tone, water } from './engrave.ts';
import { type drop, OPENS } from './facts.ts';
import { ledge } from './ledge.ts';
import { TOP } from './shape.ts';

/** When the water has come so far apart, none of the drop's own lines are left within the cut. */
const OPENED = 0.6;

export function draw(pen: Pen, view: View<typeof drop.values>): void {
  const { presence } = view;
  ledge(pen, ease(presence, 0, 0.6));
  // it comes about as a drop does: it swells out of the wet rock that it hangs from
  const grown = ease(presence, 0.25, 1);
  if (grown > 0) pen.at({ x: 0, y: TOP * (1 - grown), size: grown }, () => hanging(pen, view));
}

function hanging(pen: Pen, { now: { apart }, px, seconds }: View<typeof drop.values>): void {
  const shining = 1 - ease(apart, 0, 0.3);
  const outside = (): void => {
    water(pen);
    tone(pen, 1, apart > 0 ? 'ends' : 'whole');
    shine(pen, shining);
  };
  pen.within(body, () => (apart < OPENED ? outside() : pen.within(inside, outside, 'outside')));
  if (apart > 0) {
    pen.clear(inside);
    const crowd = (): void => {
      drawCrowd(pen, seconds, apart, px < OPENS);
      tone(pen, 1 - ease(apart, 0.05, OPENED));
      shine(pen, shining);
    };
    // later on none of the molecules reaches as far as the cut
    if (apart < OPENED) pen.within(inside, crowd);
    else crowd();
    pen.ink(inside, { weight: 0.7 * ease(apart, 0, 0.3) });
  }
  outline(pen);
}
