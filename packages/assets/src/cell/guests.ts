/**
 * Mitochondria, which burn the food. The first of them was a small cell of another kind that was taken in and went on
 * living inside. All the others come out of it by dividing, and there is no other way for one to come about.
 */
import { ease, mix, type Pen, TAU, type Trace } from '@hkp/engine';
import { type Dot, poly } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';

/** Where they are at home, and how they lie. The first is the one that the others come from. */
const HOMES = [
  [0.36, -0.16, 0.5],
  [0.33, 0.21, -0.5],
  [-0.3, -0.27, -0.45],
  [-0.12, 0.33, 0.15],
] as const;
/** For each of the others, which one it comes out of, and when. */
const OUT_OF = [
  [0, 0.6, 0.84],
  [0, 0.68, 0.95],
  [1, 0.8, 1],
] as const;
/** The corner beside the cell where the first of them was. */
const [FAR_X, FAR_Y] = [0.525, -0.415];
const [LONG, HIGH] = [0.078, 0.036];

interface Guest {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  readonly size: number;
}

const body = ({ x, y, turn, size }: Guest, room = 0): Trace =>
  oval(x, y, LONG * size + room, HIGH * size + room, turn);

const restless = (i: number, seconds: number): number => 0.1 * Math.sin(seconds + 9 * HOMES[i]![0]);

/** How far the first has come in, from beside the cell to its home. */
const inside = (rooms: number): number => ease(rooms, 0.1, 0.6);

function first(rooms: number, seconds: number): Guest {
  const [x, y, turn] = HOMES[0];
  const u = inside(rooms);
  return {
    x: mix(FAR_X, x, u),
    y: mix(FAR_Y, y, u),
    turn: turn + restless(0, seconds),
    // beside a cell that is still small it is larger than it is later on
    size: ease(rooms, 0, 0.1) * mix(1.35, 1, u),
  };
}

/** The room that the cell makes for the first as it folds in round it. It ends by closing on it like a skin. */
export function taking(rooms: number, seconds: number): { hollow: Trace; weight: number } | undefined {
  const u = inside(rooms);
  if (rooms === 0 || u === 1) return undefined;
  return {
    hollow: body(first(rooms, seconds), 0.045 * (1 - ease(u, 0.75, 1))),
    weight: mix(1.15, 0.7, ease(u, 0.6, 0.8)),
  };
}

/** What it is like within. As a cell of its own it has a thread of its own. Later it is full of folds. */
function within(pen: Pen, px: number, rooms: number): void {
  const loops = ease(px, 60, 110) * (1 - ease(rooms, 0.4, 0.55));
  if (loops > 0) {
    const thread = Array.from({ length: 41 }, (_, i): Dot => {
      const a = 0.75 * i;
      return [loops * (mix(-0.046, 0.046, i / 40) + 0.011 * Math.cos(a)), loops * 0.015 * Math.sin(a)];
    });
    pen.ink((to) => poly(to, thread, false), { weight: 0.5 });
  }
  const long = 0.044 * ease(px, 36, 56) * ease(rooms, 0.55, 0.75);
  if (long > 0) {
    pen.ink(
      (to) => {
        for (let i = -2; i <= 2; i++) {
          to.moveTo(i * 0.024, -0.026);
          to.lineTo(i * 0.024, long - 0.026);
        }
      },
      { weight: 0.5 },
    );
  }
}

export function guests(pen: Pen, px: number, seconds: number, rooms: number): void {
  if (rooms === 0) return;
  const all = [first(rooms, seconds)];
  const show = (guest: Guest): void => {
    pen.ink(body(guest), { weight: 0.7 });
    pen.at(guest, () => within(pen, px, rooms));
  };
  // until it is in, it has a colour of its own
  if (inside(rooms) < 1) pen.wash(body(all[0]!), 'life', { shift: 0 });
  show(all[0]!);
  OUT_OF.forEach(([parent, from, to], i) => {
    const u = ease(rooms, from, to);
    if (u === 0) return;
    const [x, y, turn] = HOMES[i + 1]!;
    const old = all[parent]!;
    const guest: Guest = {
      x: mix(old.x, x, u),
      // over the top of what is in the way
      y: mix(old.y, y, u) - 0.05 * Math.sin((u * TAU) / 2),
      turn: mix(old.turn, turn + restless(i + 1, seconds), u),
      size: 1,
    };
    all.push(guest);
    if (u === 1) show(guest);
    else pen.within(body(old), () => show(guest), 'outside');
  });
}
