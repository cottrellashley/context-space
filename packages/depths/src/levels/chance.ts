/** A number from 0 up to 1 that is always the same for the same whole numbers. */
export function roll(a: number, b = 0, c = 0): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ b;
  h = Math.imul(h ^ (h >>> 15), 0xc2b2ae35) ^ c;
  h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 16)) >>> 0) / 2 ** 32;
}
/** From 0 to 1 while `x` goes from `a` to `b`, by its powers of ten, whichever of them is larger. */
export function grows(a: number, b: number, x: number): number {
  const u = Math.min(1, Math.max(0, Math.log(x / a) / Math.log(b / a)));
  return u * u * (3 - 2 * u);
}
/** A direction with nothing to prefer, from two numbers from 0 to 1. */
export function anywhere(a: number, b: number): [number, number, number] {
  const y = a * 2 - 1;
  const r = Math.sqrt(1 - y * y);
  return [Math.cos(b * 2 * Math.PI) * r, y, Math.sin(b * 2 * Math.PI) * r];
}
