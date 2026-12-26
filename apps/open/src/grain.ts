/** How many cells go into the block along one side before it repeats, and how many points it is stored in. */
export const CELLS = 8;
export const SIDE = 96;
/**
 * A block of rock that fits on to itself on every side: how far from a crack, two kinds of unevenness, and which piece
 * of crust. It is read at many sizes at once, so there is detail at every distance and no large number is ever needed.
 */
export function block(): Uint8Array {
  const hash = (x: number, y: number, z: number, s: number): number => {
    let h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h = Math.imul(h ^ (h >>> 16), 0x5bd1e995);
    return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
  };
  const table = (n: number, s: number): Float32Array =>
    Float32Array.from({ length: n ** 3 }, (_, i) =>
      hash(i % n, Math.floor(i / n) % n, Math.floor(i / n / n), s),
    );
  const pts = [table(CELLS, 1), table(CELLS, 2), table(CELLS, 3), table(CELLS, 4)] as const;
  const value = (g: Float32Array, n: number, x: number, y: number, z: number): number => {
    const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
    const s = (t: number): number => t * t * (3 - 2 * t);
    const [u, v, w] = [s(x - i), s(y - j), s(z - k)];
    let o = 0;
    for (let c = 0; c < 8; c++) {
      const [a, b, d] = [c & 1, (c >> 1) & 1, c >> 2];
      o +=
        g[((i + a) % n) + ((j + b) % n) * n + ((k + d) % n) * n * n]! *
        (a ? u : 1 - u) *
        (b ? v : 1 - v) *
        (d ? w : 1 - w);
    }
    return o;
  };
  const octaves = [8, 16, 32].map((n, i) => ({
    n,
    a: table(n, 10 + i),
    b: table(n, 20 + i),
    k: [0.55, 0.29, 0.16][i]!,
  }));
  const out = new Uint8Array(SIDE ** 3 * 4);
  let q = 0;
  for (let z = 0; z < SIDE; z++)
    for (let y = 0; y < SIDE; y++)
      for (let x = 0; x < SIDE; x++) {
        const [X, Y, Z] = [(x / SIDE) * CELLS, (y / SIDE) * CELLS, (z / SIDE) * CELLS];
        const [i, j, k] = [Math.floor(X), Math.floor(Y), Math.floor(Z)];
        let [a, b, id] = [9, 9, 0];
        for (let c = 0; c < 27; c++) {
          const [p, r, s] = [i + (c % 3) - 1, j + (Math.floor(c / 3) % 3) - 1, k + Math.floor(c / 9) - 1];
          const h =
            ((p + CELLS) % CELLS) + ((r + CELLS) % CELLS) * CELLS + ((s + CELLS) % CELLS) * CELLS * CELLS;
          const d = (p + pts[0][h]! - X) ** 2 + (r + pts[1][h]! - Y) ** 2 + (s + pts[2][h]! - Z) ** 2;
          if (d < a) {
            b = a;
            a = d;
            id = pts[3][h]!;
          } else if (d < b) b = d;
        }
        let [g, m] = [0, 0];
        for (const o of octaves) {
          const s = o.n / SIDE;
          g += o.k * value(o.a, o.n, x * s, y * s, z * s);
          m += o.k * value(o.b, o.n, x * s, y * s, z * s);
        }
        out[q++] = Math.min(255, (Math.sqrt(b) - Math.sqrt(a)) * 255);
        out[q++] = g * 255;
        out[q++] = m * 255;
        out[q++] = id * 255;
      }
  return out;
}
