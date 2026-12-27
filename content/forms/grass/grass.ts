/**
 * Tufts of dry grass. A tuft is 1 wide and 1 high, and stands on the ground. Where tufts stand is worked out while they
 * are drawn, so there is no list of them.
 */

export interface Tuft {
  /** Where the blade grows, which way it leans, how far along the blade, and across it: 8 numbers. */
  corners: Float32Array<ArrayBuffer>;
  threes: Uint32Array<ArrayBuffer>;
}

/** `blades` is how many a tuft has, `wide` how wide each is, and `bends` in how many pieces it is drawn. */
export function tuft(blades: number, wide: number, bends: number): Tuft {
  const corners: number[] = [];
  const threes: number[] = [];
  let seed = 12345;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < blades; i++) {
    const a = i * 2.39996 + random();
    const r = Math.sqrt((i + 0.5) / blades) * 0.5;
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    const turn = a + (random() - 0.5) * 2.4;
    const lean = 0.15 + 0.75 * random() * (0.4 + r);
    const tall = 0.5 + 0.5 * random();
    const first = corners.length / 8;
    for (let k = 0; k <= bends; k++) {
      const t = k / bends;
      const across = (wide / 2) * (1 - t);
      for (const side of k === bends ? [0] : [-1, 1])
        corners.push(x, y, turn, lean, t, side * across, tall, random());
    }
    for (let k = 0; k < bends; k++) {
      const n = first + k * 2;
      threes.push(n, n + 1, n + 2);
      if (k < bends - 1) threes.push(n + 1, n + 3, n + 2);
    }
  }
  return { corners: new Float32Array(corners), threes: new Uint32Array(threes) };
}
