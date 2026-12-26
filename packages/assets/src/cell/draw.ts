import { ease, mix, type Pen, seeded, TAU, type Trace, type View } from '@hkp/engine';
import { bloom, nth } from '../_shared/coming.ts';
import { type Dot, disc, flow, solid } from '../_shared/marks.ts';
import type { cell } from './facts.ts';
import { guests, taking } from './guests.ts';
import { NUCLEUS, nucleus, skins } from './rooms.ts';
import { thread } from './thread.ts';

/** Its edge, which is never quite still. */
function edge(seconds: number, size: number): Trace {
  const points = Array.from({ length: 12 }, (_, i): Dot => {
    const a = (i / 12) * TAU;
    const far = 1 + 0.05 * Math.sin(3 * a + 0.8 * seconds) + 0.03 * Math.sin(5 * a - 0.6 * seconds);
    return [0.58 * size * far * Math.cos(a), 0.47 * size * far * Math.sin(a)];
  });
  return (to) => flow(to, points, true);
}

/** Ribosomes, which make everything else. They lie all round the thread, as close as each other everywhere. */
const RIBOSOMES: readonly Dot[] = (() => {
  const chance = seeded(3);
  const all: Dot[] = [];
  for (let i = 0; i < 110; i++) {
    const a = 2.39996 * i + 0.5 * chance();
    const far = 0.83 * Math.sqrt((i + chance()) / 110);
    if (far > 0.56) all.push([0.58 * far * Math.cos(a), 0.47 * far * Math.sin(a)]);
  }
  return all;
})();

/** Its two skins and what is between them. They are open where it is taking in a guest. */
function skin(pen: Pen, seconds: number, hollow: Trace | undefined): void {
  const all = (): void => {
    solid(pen, edge(seconds, 1), 'life');
    pen.ink(edge(seconds, 1), { weight: 1.15 });
    pen.ink(edge(seconds, 0.92), { weight: 0.5 });
  };
  if (hollow) pen.within(hollow, all, 'outside');
  else all();
}

/** What a small cell without rooms has in it. Beside all of this it is a tenth as tall as the one it becomes. */
function loose(pen: Pen, px: number, seconds: number, rooms: number): void {
  const left = 1 - ease(rooms, 0, 0.7);
  if (left === 0) return;
  const dot = 0.0085 * ease(px, 40, 70);
  // each is made of two pieces, a larger and a smaller
  const second = 0.7 * ease(px, 240, 400);
  if (dot > 0) {
    pen.fill((to) => {
      RIBOSOMES.forEach(([x, y], i) => {
        const size = dot * nth(left, (i * 29) % RIBOSOMES.length, RIBOSOMES.length, 6);
        if (size === 0) return;
        disc(x, y, size)(to);
        const apart = 1.35 * size * second;
        if (second > 0) disc(x + apart * Math.cos(5 * i), y + apart * Math.sin(5 * i), size * second)(to);
      });
    });
  }
  const { x, y } = NUCLEUS;
  pen.at({ x: x * (1 - left), y: y * (1 - left), size: mix(0.35, 1, left) }, () => thread(pen, px, seconds));
}

export function draw(pen: Pen, { px, seconds, presence, now }: View<typeof cell.values>): void {
  const { rooms } = now;
  const guest = taking(rooms, seconds);
  const all = (): void => {
    skin(pen, seconds, guest?.hollow);
    loose(pen, px, seconds, rooms);
    if (guest) {
      pen.within(edge(seconds, 1), () => {
        pen.clear(guest.hollow);
        pen.ink(guest.hollow, { weight: guest.weight });
      });
    }
    nucleus(pen, ease(rooms, 0.25, 0.75));
    skins(pen, ease(rooms, 0.6, 1));
    guests(pen, px, seconds, rooms);
  };
  bloom(pen, presence, all, 0.5);
}
