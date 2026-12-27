/** How many dots the picture of chance is wide, and how many of its bumps lie side by side. */
const [WIDE, BUMPS] = [256, 64];

/** A whole number, thoroughly mixed. It is the same on every computer. */
const mixed = (x: number, y: number, z: number): number => {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(z, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca77);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae3d);
  return (h ^ (h >>> 16)) >>> 0;
};

/**
 * Four pictures of soft bumps in one, each from -1 to 1. They go on without a seam past every edge. All that no hand does
 * evenly is taken from here: how lines sway, how hard the pen is pressed, and how a wash dries.
 */
export const chanceOf = (): Int8Array => {
  const out = new Int8Array(WIDE * WIDE * 4);
  const lean = (i: number, j: number, k: number): readonly [number, number] => {
    const a =
      (mixed(((i % BUMPS) + BUMPS) % BUMPS, ((j % BUMPS) + BUMPS) % BUMPS, k) / 2 ** 32) * 2 * Math.PI;
    return [Math.cos(a), Math.sin(a)];
  };
  const soft = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
  for (let k = 0; k < 4; k++) {
    const leans = Array.from({ length: BUMPS * BUMPS }, (_, n) => lean(n % BUMPS, Math.floor(n / BUMPS), k));
    const at = (i: number, j: number): readonly [number, number] => leans[(j % BUMPS) * BUMPS + (i % BUMPS)]!;
    for (let y = 0; y < WIDE; y++)
      for (let x = 0; x < WIDE; x++) {
        const [u, v] = [((x + 0.5) * BUMPS) / WIDE, ((y + 0.5) * BUMPS) / WIDE];
        const [i, j] = [Math.floor(u), Math.floor(v)];
        const [a, b] = [u - i, v - j];
        const [s, t] = [soft(a), soft(b)];
        const one = (di: number, dj: number): number => {
          const [p, q] = at(i + di, j + dj);
          return p * (a - di) + q * (b - dj);
        };
        const top = one(0, 0) + (one(1, 0) - one(0, 0)) * s;
        const foot = one(0, 1) + (one(1, 1) - one(0, 1)) * s;
        // bumps of this kind reach about 0.7
        const value = (top + (foot - top) * t) * 1.5;
        out[(y * WIDE + x) * 4 + k] = Math.round(Math.max(-1, Math.min(1, value)) * 127);
      }
  }
  return out;
};

export const chanceOnChip = (device: GPUDevice): GPUTexture => {
  const texture = device.createTexture({
    ...{ size: [WIDE, WIDE], format: 'rgba8snorm' },
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  });
  device.queue.writeTexture({ texture }, chanceOf() as Int8Array<ArrayBuffer>, { bytesPerRow: WIDE * 4 }, [
    WIDE,
    WIDE,
  ]);
  return texture;
};

/**
 * Where the paper lies under a picture. Its grain is always about as coarse on the screen, whatever the scale, and it lies
 * still on the ground. When the view comes closer, one grain gives way to one that is twice as fine.
 *
 * `right` and `ahead` say where the top left corner of the picture is, in any measure that belongs to the ground, `pixel` how
 * wide a pixel is in it, and `coarse` how many pixels a bump should be wide.
 */
export const paperAt = (
  right: number,
  ahead: number,
  pixel: number,
  coarse: number,
): { readonly paper: readonly number[]; readonly finer: number; readonly paper_finer: readonly number[] } => {
  const exact = Math.log2(pixel * coarse * 2);
  const level = Math.ceil(exact);
  const all = 2 ** level * BUMPS;
  const left = (x: number, round: number): number => x / round - Math.floor(x / round);
  const t = Math.max(0, Math.min(1, (level - exact - 0.5) * 2));
  return {
    paper: [left(right, all), left(-ahead, all), pixel / all],
    finer: t * t * (3 - 2 * t),
    paper_finer: [left(right, all / 2), left(-ahead, all / 2)],
  };
};
