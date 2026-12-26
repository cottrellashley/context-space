import { ease, mix, type Pen, type View } from '@hkp/engine';
import { bloom } from '../_shared/coming.ts';
import type { cell } from './facts.ts';
import { guests, taking } from './guests.ts';
import { loose, ribosomes } from './ribosomes.ts';
import { NUCLEUS, nucleus, skins } from './rooms.ts';
import { edge, skin } from './skin.ts';
import { thread } from './thread.ts';

export function draw(pen: Pen, { px, seconds, presence, now }: View<typeof cell.values>): void {
  const { rooms } = now;
  /** From close to, a line is seen to be a sac, and a dot to be a thing. */
  const open = ease(px, 240, 520);
  /** How much is left of what a small cell without rooms has in it. */
  const left = 1 - ease(rooms, 0, 0.7);
  const guest = taking(rooms, seconds);
  const body = (): void => skin(pen, seconds, open * ease(rooms, 0.8, 1));
  const all = (): void => {
    // it is open where it is taking in a guest
    if (guest) pen.within(guest.hollow, body, 'outside');
    else body();
    if (left > 0) {
      loose(pen, px, left);
      // beside all of this a small cell is a tenth as tall as the one that it becomes
      const place = { x: NUCLEUS.x * (1 - left), y: NUCLEUS.y * (1 - left), size: mix(0.35, 1, left) };
      pen.at(place, () => thread(pen, px, seconds));
    }
    if (guest) {
      pen.within(edge(seconds), () => {
        pen.clear(guest.hollow);
        pen.ink(guest.hollow, { weight: guest.weight });
      });
    }
    nucleus(pen, ease(rooms, 0.25, 0.75), open);
    skins(pen, ease(rooms, 0.6, 1), open);
    ribosomes(pen, px, ease(rooms, 0.8, 1));
    guests(pen, px, seconds, rooms, open);
  };
  bloom(pen, presence, all, 0.5);
}
