/** Ribosomes, which make everything else. */
import { ease, mix, type Pen, seeded } from '@hkp/engine';
import { nth } from '../_shared/coming.ts';
import { type Dot, disc } from '../_shared/marks.ts';
import { HOMES } from './guests.ts';
import { BUBBLES, NUCLEUS, round, SKINS } from './rooms.ts';

/** Those of a small cell lie all round its thread, as close as each other everywhere. */
const LOOSE: readonly Dot[] = (() => {
  const chance = seeded(3);
  const all: Dot[] = [];
  for (let i = 0; i < 110; i++) {
    const a = 2.39996 * i + 0.5 * chance();
    const far = 0.83 * Math.sqrt((i + chance()) / 110);
    if (far > 0.56) all.push([0.58 * far * Math.cos(a), 0.47 * far * Math.sin(a)]);
  }
  return all;
})();

/** Beside a small cell they are large, and from close to each is seen to be two pieces, a larger and a smaller. */
export function loose(pen: Pen, px: number, left: number): void {
  const dot = 0.0085 * ease(px, 40, 70);
  if (dot === 0) return;
  const second = 0.7 * ease(px, 240, 400);
  pen.fill((to) => {
    LOOSE.forEach(([x, y], i) => {
      const size = dot * nth(left, (i * 29) % LOOSE.length, LOOSE.length, 6);
      if (size === 0) return;
      disc(x, y, size)(to);
      const apart = 1.35 * size * second;
      if (second > 0) disc(x + apart * Math.cos(5 * i), y + apart * Math.sin(5 * i), size * second)(to);
    });
  });
}

/** Whether there is room for some of them at a place in a large cell. */
function free([x, y]: Dot): boolean {
  if (Math.hypot(x / 0.58, y / 0.47) > 0.84) return false;
  const [across, down] = [x - NUCLEUS.x, y - NUCLEUS.y];
  const far = Math.hypot(across / NUCLEUS.rx, down / NUCLEUS.ry);
  if (far < 1.2 || (far < 1.95 && Math.abs(Math.atan2(down, across)) < 1.1)) return false;
  if (BUBBLES.some(([a, b]) => Math.hypot(x - a, y - b) < 0.045)) return false;
  return HOMES.every(([a, b]) => Math.hypot(x - a, y - b) > 0.1);
}

/** Those of a large one. Some float about, one by one or in strings that are all at work on the same thing. */
const FLOATING: readonly Dot[] = (() => {
  const chance = seeded(8);
  const all: Dot[] = [];
  for (let i = 0; i < 900; i++) {
    const string: Dot[] = [[1.16 * (chance() - 0.5), 0.94 * (chance() - 0.5)]];
    const [turn, long] = [1.5 * (chance() - 0.5), Math.floor(1 + 6 * chance())];
    for (let way = 7 * chance(); string.length < long; way += turn) {
      const [x, y] = string.at(-1)!;
      string.push([x + 0.0115 * Math.cos(way), y + 0.0115 * Math.sin(way)]);
    }
    const alone = ([x, y]: Dot): boolean => all.every(([a, b]) => Math.hypot(x - a, y - b) > 0.034);
    if (string.every((dot) => free(dot) && alone(dot))) all.push(...string);
  }
  return all;
})();

/** The others sit on the outside of the sacs, and what they make goes in. */
const SITTING: readonly Dot[] = SKINS.flatMap(([far, from, to]) =>
  [-0.0125, 0.0125].flatMap((more) => {
    const count = Math.round(((to - from) * far * NUCLEUS.rx) / 0.0135);
    return Array.from({ length: count }, (_, i) => round(mix(from, to, (i + 0.5) / count), far, more));
  }),
);

/** They are drawn about twice as large as they are, or nobody could see them. */
export function ribosomes(pen: Pen, px: number, much: number): void {
  const more = much * ease(px, 280, 720);
  if (more === 0) return;
  pen.fill((to) => {
    for (const all of [SITTING, FLOATING]) {
      all.forEach(([x, y], i) => {
        const size = nth(more, (i * 61) % all.length, all.length, 30);
        if (size > 0) disc(x, y, 0.0022 * size)(to);
      });
    }
  });
}
