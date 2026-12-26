export const TAU = Math.PI * 2;

export const clamp = (x: number, low = 0, high = 1): number => Math.min(Math.max(x, low), high);

export const mix = (a: number, b: number, u: number): number => a + (b - a) * u;

/** How far x has got from a to b, held at 0 and 1 outside them. */
export const part = (x: number, a: number, b: number): number =>
  a === b ? (x < a ? 0 : 1) : clamp((x - a) / (b - a));

/** The same, setting off and arriving gently. */
export const ease = (x: number, a = 0, b = 1): number => {
  const u = part(x, a, b);
  return u * u * (3 - 2 * u);
};

/** `part` for quantities that run over many powers of ten, such as a size. */
export const partLog = (x: number, a: number, b: number): number =>
  part(Math.log(x), Math.log(a), Math.log(b));

/** `ease` for quantities that run over many powers of ten. */
export const easeLog = (x: number, a: number, b: number): number =>
  ease(Math.log(x), Math.log(a), Math.log(b));

/** Numbers that look random and are the same every time, so a drawing made with them never flickers. */
export function seeded(seed: number): () => number {
  let n = seed | 0;
  return () => {
    n = (n + 0x6d2b79f5) | 0;
    let t = Math.imul(n ^ (n >>> 15), 1 | n);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Work a thing out the first time it is asked for, and keep it. */
export function once<T>(make: () => T): () => T {
  let made: { value: T } | undefined;
  return () => {
    made ??= { value: make() };
    return made.value;
  };
}
