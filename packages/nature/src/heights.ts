/** What `heights.json` says about the picture of the heights. See tools/nature/heights.py. */
export interface Scale {
  readonly cell: number;
  readonly wide: number;
  readonly high: number;
  /** What the lightest grey stands for in each half, in metres. */
  readonly most: { readonly height: number; readonly rough: number };
}
/** A place with its longitude and latitude, and how high the snow stays all year there, or the last trees stand, in metres. */
export type Line = readonly [name: string, lon: number, lat: number, high: number];
export interface Lines {
  readonly snow: readonly Line[];
  readonly trees: readonly Line[];
}

/** A picture of one grey, as it comes out of a file. A canvas would change the greys by the colours of the screen. */
export async function greyOf(
  file: Uint8Array<ArrayBuffer>,
): Promise<{ wide: number; high: number; grey: Uint8Array }> {
  const at = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let [wide, high] = [0, 0];
  const parts: Uint8Array<ArrayBuffer>[] = [];
  for (let k = 8; k < file.length; ) {
    const long = at.getUint32(k);
    const name = String.fromCharCode(...file.subarray(k + 4, k + 8));
    const body = file.subarray(k + 8, k + 8 + long);
    if (name === 'IHDR') {
      [wide, high] = [at.getUint32(k + 8), at.getUint32(k + 12)];
      const [deep, sort, , , laced] = body.subarray(8);
      if (deep !== 8 || sort !== 0 || laced) throw new Error('A picture of heights has one grey of 8 bits');
    } else if (name === 'IDAT') parts.push(body);
    k += 12 + long;
  }
  const flat = new Blob(parts).stream().pipeThrough(new DecompressionStream('deflate'));
  const raw = new Uint8Array(await new Response(flat).arrayBuffer());
  const grey = new Uint8Array(wide * high);
  // each row begins with how it was written: as it is, or by what lies to the left, above, or both
  for (let y = 0; y < high; y++) {
    const how = raw[y * (wide + 1)]!;
    for (let x = 0; x < wide; x++) {
      const k = y * wide + x;
      const left = x ? grey[k - 1]! : 0;
      const up = y ? grey[k - wide]! : 0;
      const both = x && y ? grey[k - wide - 1]! : 0;
      const guess = [0, left, up, (left + up) >> 1, how === 4 ? paeth(left, up, both) : 0][how]!;
      grey[k] = raw[y * (wide + 1) + 1 + x]! + guess;
    }
  }
  return { wide, high, grey };
}
function paeth(a: number, b: number, c: number): number {
  const [p, q, r] = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
  return p <= q && p <= r ? a : q <= r ? b : c;
}

/** From a few places to a map of the whole Earth, in cells of so many degrees. What is near counts most, and most of all by latitude. */
const COARSE = 5;
function spread(lines: readonly Line[]): Float32Array {
  const [wide, tall] = [360 / COARSE, 180 / COARSE];
  return Float32Array.from({ length: wide * tall }, (_, k) => {
    const lon = ((k % wide) + 0.5) * COARSE - 180;
    const lat = 90 - (Math.floor(k / wide) + 0.5) * COARSE;
    let [sum, all] = [0, 0];
    for (const [, x, y, high] of lines) {
      const over = (((((x - lon) % 360) + 540) % 360) - 180) * Math.cos(((lat + y) / 2) * (Math.PI / 180));
      const near = 1 / (((y - lat) * 3) ** 2 + over ** 2 + 12) ** 1.5;
      sum += high * near;
      all += near;
    }
    return sum / all;
  });
}

/** Today's mountains and plains hold for the time that they have had this shape, in years, and it took so long until they had it. */
const [SHAPED, ROSE] = [-10e6, 30e6];
/** From how far up between the last trees and the snow there is little more than rock. */
const BARE = 0.55;

/** How high the land lies, in the form that @hkp/grow takes, with rock above the trees and snow on the tops. */
export function heightsOf({ cell, wide, high, most }: Scale, grey: Uint8Array, { snow, trees }: Lines) {
  const many = wide * high;
  if (grey.length !== many * 2) throw new Error('The picture of heights is not as large as it says');
  const metres = (from: number, all: number): Float32Array =>
    Float32Array.from({ length: many }, (_, k) => (grey[from + k]! / 255) ** 2 * all);
  const [white, green] = [spread(snow), spread(trees)];
  // where a place has snow but no trees for a long way, the trees still end below it
  const last = green.map((g, k) => Math.min(g, white[k]! * 0.9));
  return {
    ...{ cell, mean: metres(0, most.height), rough: metres(many, most.rough), from: SHAPED, comes: ROSE },
    above: [
      {
        name: 'grass above the trees',
        cell: COARSE,
        from: last,
        made: 'soil',
        over: ['wood', 'field', 'town'],
      },
      {
        ...{ name: 'bare rock', cell: COARSE, like: 'rock' as const, made: 'granite' },
        from: last.map((g, k) => g + (white[k]! - g) * BARE),
      },
      { name: 'snow that stays all year', cell: COARSE, from: white, like: 'ice', made: 'snow' },
    ],
  } as const;
}
