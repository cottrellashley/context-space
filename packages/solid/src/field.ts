/**
 * How a field trembles. The graphics chip does the same for the sheet itself (`HEAVE` in `engraver.ts`), and here it is worked
 * out for the few things that lie on the sheet.
 */

/** Between which sizes a tremble is seen, in page heights: where it comes in, and where it is too large to be told. */
export const SEEN = [0.03, 0.11, 1.6, 5] as const;
/** It trembles over so many doublings of the length that it trembles by. */
export const DOUBLINGS = 13;

/** Chance for three whole numbers, from 0 up to 1. */
function rolled(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ b;
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35) ^ c;
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 16)) >>> 8) / 2 ** 24;
}
const soft = (u: number): number => u * u * (3 - 2 * u);
const step = (a: number, b: number, x: number): number => soft(Math.min(1, Math.max(0, (x - a) / (b - a))));

/** How high it is at a place, in page heights. `tall` is the page in the lengths by which it trembles. */
export function heave(x: number, y: number, tall: number, sec: number): number {
  let sum = 0;
  for (let j = 0; j < DOUBLINGS; j++) {
    const wide = 2 ** j;
    const on = wide / tall;
    const seen = step(SEEN[0], SEEN[1], on) * (1 - step(SEEN[2], SEEN[3], on));
    if (seen <= 0) continue;
    const a = j * 0.7 + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [u, v] = [(c * x + s * y) / on, (c * y - s * x) / on];
    const t = (sec * 1.1) / wide ** 0.25;
    const [i, k, n] = [Math.floor(u), Math.floor(v), Math.floor(t)];
    const now = soft(t - n);
    const at = (p: number, q: number): number => {
      const was = rolled(i + p, k + q, n * 7919 + j * 31);
      return was + (rolled(i + p, k + q, (n + 1) * 7919 + j * 31) - was) * now;
    };
    const [f, g] = [soft(u - i), soft(v - k)];
    const low = at(0, 0) + (at(1, 0) - at(0, 0)) * f;
    const top = at(0, 1) + (at(1, 1) - at(0, 1)) * f;
    sum += ((seen * Math.min(0.62, 0.2 + 0.2 * j)) / tall) * ((low + (top - low) * g) * 2 - 1);
  }
  return sum;
}
