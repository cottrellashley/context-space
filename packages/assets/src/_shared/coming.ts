/**
 * Ways for a thing to come about. Each takes how much of it there is, from 0 to 1, and what draws it. A thing that is
 * made of parts should come part by part, with `nth`. The others are for things that are not. Nothing here is ever half
 * transparent: ink is there or it is not.
 */
import { clamp, ease, mix, type Pen } from '@hkp/engine';

/** How far the i-th of n parts has come, one after another, while the whole goes from 0 to 1. */
export const nth = (much: number, i: number, n: number, soft = 2): number =>
  clamp((much * (n - 1 + soft) - i) / soft);

/** Fast at first, and then it settles. */
export const slow = (u: number): number => 1 - (1 - clamp(u)) ** 3;

/** A little past the mark, and back to it. */
export const past = (u: number): number =>
  u >= 1 ? 1 : u <= 0 ? 0 : 1 + 2.3 * (u - 1) ** 3 + 1.3 * (u - 1) ** 2;

/** Dropped, and it bounces three times. */
export function bounce(u: number): number {
  const n = 7.5625;
  const d = 2.75;
  if (u < 1 / d) return n * u * u;
  if (u < 2 / d) return n * (u - 1.5 / d) ** 2 + 0.75;
  if (u < 2.5 / d) return n * (u - 2.25 / d) ** 2 + 0.9375;
  return n * (u - 2.625 / d) ** 2 + 0.984375;
}

/** Draw something larger or smaller, and turned, about a point of its own. */
export function about(pen: Pen, x: number, y: number, size: number, draw: () => void, turn = 0): void {
  if (size === 1 && turn === 0) draw();
  else if (size > 1e-3) pen.at({ x, y, size, turn }, () => pen.at({ x: -x, y: -y, size: 1 }, draw));
}

/** It opens from its middle, turning. */
export function bloom(pen: Pen, much: number, draw: () => void, spin = 0.6): void {
  about(pen, 0, 0, past(much), draw, -spin * (1 - slow(much)));
}

/** It falls, and bounces. */
export function drop(pen: Pen, much: number, draw: () => void, from = 0.8): void {
  const size = past(clamp(much / 0.22));
  if (size > 1e-3) pen.at({ x: 0, y: -from * (1 - bounce(clamp(much))), size }, draw);
}

/** It comes from a way off, growing on the point it stands on. */
export function nearer(pen: Pen, much: number, draw: () => void, dx: number, dy = 0, x = 0, y = 0.47): void {
  const u = slow(much);
  if (u > 1e-3) {
    pen.at({ x: dx * (1 - u), y: dy * (1 - u), size: 1 }, () =>
      about(pen, x, y, Math.min(1, u * 1.04), draw),
    );
  }
}

/** It swings in about a point it hangs from or stands on. */
export function swing(pen: Pen, much: number, draw: () => void, turn: number, x: number, y: number): void {
  about(pen, x, y, slow(much * 1.2), draw, turn * (1 - past(much)));
}

/** It grows out of a point, straightening as it does. */
export function sprout(pen: Pen, much: number, draw: () => void, x: number, y: number, turn = -0.7): void {
  about(pen, x, y, past(much), draw, turn * (1 - slow(much)));
}

/** It goes up from its foot. */
export function built(pen: Pen, much: number, draw: () => void, top: number, foot: number): void {
  if (much >= 1) draw();
  else if (much > 0) {
    const y = mix(foot, top, ease(much));
    pen.within((to) => to.rect(-3, y, 6, foot - y), draw);
  }
}

/** It is opened, as a book is. */
export function opened(pen: Pen, much: number, draw: () => void): void {
  if (much >= 1) draw();
  else if (much > 0) pen.stretch(past(much), 0.86 + 0.14 * slow(much), draw);
}
