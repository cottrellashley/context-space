/**
 * Reads pictures into plain numbers, and makes them smaller.
 *
 * `sharp` opens the files. It knows png, jpg and webp in all their kinds: 8 bits and 16, grey, turned photographs, and
 * colours that are told in another way than sRGB.
 */
import sharp from 'sharp';
import { fromLight, toLight } from './model.ts';

/** What the numbers in a picture are. That decides how they are averaged, and how they are kept. */
export type Kind = 'colour' | 'plain' | 'normal' | 'height';
/** What is beyond the edge: nothing, or the same picture again. */
export type Edge = 'stop' | 'repeat';

/**
 * A picture in numbers that can be averaged.
 *
 * - `colour` has four: red, green and blue in linear light, each times how solid the pixel is, and how solid it is.
 * - `plain` has four, as they are in the file, from 0 to 1.
 * - `normal` has three: x, y and z.
 * - `height` has one, from 0 to 1.
 */
export interface Pixels {
  readonly width: number;
  readonly height: number;
  /** How many numbers a pixel has. */
  readonly each: number;
  /** The numbers of a row, counted from the top. They are good until the next one is asked for. */
  readonly row: (y: number) => Float32Array;
}

/** Opens a file. */
export const readPixels = async (path: string, kind: Kind): Promise<Pixels> => {
  // numbers that are not colours are left as they are, whatever the file says about its colours
  const file = sharp(path, { ignoreIcc: kind !== 'colour', limitInputPixels: false });
  const deep = (await file.metadata()).depth !== 'uchar';
  const { data, info } = await (deep ? file.toColourspace('rgb16') : file)
    .autoOrient()
    .ensureAlpha()
    .raw({ depth: deep ? 'ushort' : 'uchar' })
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const from = deep ? new Uint16Array(data.buffer, data.byteOffset, data.length / 2) : data;
  const most = deep ? 0xffff : 0xff;
  const part = 1 / most;

  const each = { colour: 4, plain: 4, normal: 3, height: 1 }[kind];
  const row = new Float32Array(width * each);
  const light = Float32Array.from({ length: kind === 'colour' ? most + 1 : 0 }, (_, i) => toLight(i * part));
  const flat = kind === 'normal' && hasNoDepth(from);
  const open: { readonly [kind in Kind]: (at: number, i: number) => void } = {
    colour: (at, i) => {
      const solid = from[at + 3]! * part;
      for (let k = 0; k < 3; k++) row[i + k] = light[from[at + k]!]! * solid;
      row[i + 3] = solid;
    },
    plain: (at, i) => {
      for (let k = 0; k < 4; k++) row[i + k] = from[at + k]! * part;
    },
    normal: (at, i) => {
      const [x, y] = [from[at]! * part * 2 - 1, from[at + 1]! * part * 2 - 1];
      const z = flat ? Math.sqrt(Math.max(0, 1 - x * x - y * y)) : from[at + 2]! * part * 2 - 1;
      const long = Math.hypot(x, y, z) || 1;
      row[i] = x / long;
      row[i + 1] = y / long;
      row[i + 2] = z / long;
    },
    height: (at, i) => {
      row[i] = from[at]! * part;
    },
  };
  return {
    width,
    height,
    each,
    row: (y) => {
      for (let x = 0; x < width; x++) open[kind]((y * width + x) * 4, x * each);
      return row;
    },
  };
};

/** Whether a picture of normals leaves z out. The blue is then the same all over. */
const hasNoDepth = (from: Uint8Array | Uint16Array): boolean => {
  for (let i = 2; i < from.length; i += 4) if (from[i] !== from[2]) return false;
  return true;
};

/**
 * The same picture in another size.
 *
 * Each new pixel is an average of the old ones around its place, weighed with the curve of Catmull and Rom. Of the
 * curves that were tried it came as near as the best to what a picture looks like from far away, and sharper ones make
 * a sky full of stars too bright.
 */
export const resize = (picture: Pixels, width: number, height: number, edge: Edge): Pixels => {
  const { each } = picture;
  const across = sharesOf(picture.width, width, edge);
  const down = sharesOf(picture.height, height, edge);
  const wide = width * each;
  const at = new Float32Array(wide * height);
  const narrow = new Float32Array(wide);
  let next = 0;
  for (let y = 0; y < picture.height; y++) {
    const row = picture.row(y);
    narrow.fill(0);
    for (let i = 0; i < across.much.length; i++) {
      const much = across.much[i]!;
      const from = across.from[i]! * each;
      const to = across.to[i]! * each;
      for (let k = 0; k < each; k++) narrow[to + k]! += row[from + k]! * much;
    }
    for (; down.from[next] === y; next++) {
      const much = down.much[next]!;
      const to = down.to[next]! * wide;
      for (let k = 0; k < wide; k++) at[to + k]! += narrow[k]! * much;
    }
  }
  return { width, height, each, row: (y) => at.subarray(y * wide, (y + 1) * wide) };
};

/** Which pixels of a row go into which of another row, and how much of each. They are in the order of `from`. */
interface Shares {
  readonly from: Int32Array;
  readonly to: Int32Array;
  readonly much: Float32Array;
}

const sharesOf = (count: number, wanted: number, edge: Edge): Shares => {
  const reach = Math.max(1, count / wanted);
  const all: { from: number; to: number; much: number }[] = [];
  for (let to = 0; to < wanted; to++) {
    const middle = ((to + 0.5) * count) / wanted - 0.5;
    const first = all.length;
    let sum = 0;
    for (let i = Math.ceil(middle - 2 * reach); i <= middle + 2 * reach; i++) {
      const much = curve(Math.abs(i - middle) / reach);
      sum += much;
      if (much) all.push({ from: inside(i, count, edge), to, much });
    }
    for (let i = first; i < all.length; i++) all[i]!.much /= sum;
  }
  all.sort((a, b) => a.from - b.from);
  return {
    from: Int32Array.from(all, ({ from }) => from),
    to: Int32Array.from(all, ({ to }) => to),
    much: Float32Array.from(all, ({ much }) => much),
  };
};

/** How much a pixel counts that lies `x` away, where 1 is the width of a new pixel. */
const curve = (x: number): number =>
  x < 1 ? 1 - 2.5 * x ** 2 + 1.5 * x ** 3 : x < 2 ? 2 - 4 * x + 2.5 * x ** 2 - 0.5 * x ** 3 : 0;

/**
 * Which pixel stands for one beyond the edge. Where a picture stops it is the one in the mirror, so that every pixel
 * counts as much as every other, and a smaller picture is as bright as the whole.
 */
const inside = (i: number, count: number, edge: Edge): number => {
  if (edge === 'repeat') return ((i % count) + count) % count;
  const at = ((i % (2 * count)) + 2 * count) % (2 * count);
  return at < count ? at : 2 * count - 1 - at;
};

/** A picture and all the smaller ones that go with it, down to a single pixel. */
export const levelsOf = (picture: Pixels, edge: Edge): Pixels[] => {
  const { width, height } = picture;
  const levels = [picture];
  for (let i = 1; Math.max(width, height) >> i; i++) {
    // the one three before is eight times as wide, which is as good as the whole picture, and quicker
    const from = levels[Math.max(0, i - 3)]!;
    levels.push(resize(from, Math.max(1, width >> i), Math.max(1, height >> i), edge));
  }
  return levels;
};

/** Four bytes for each pixel, as they are in a picture: red, green and blue in sRGB, and how solid it is. */
export const coloursOf = (levels: readonly Pixels[]): Uint8Array[] => {
  const kept: Uint8Array[] = [];
  // the smallest first, because what is clear takes its colour from there
  for (const [i, { width, height, row }] of [...levels.entries()].reverse()) {
    const out = new Uint8Array(width * height * 4);
    const [above, smaller] = [levels[i + 1], kept[0]];
    for (let y = 0; y < height; y++) {
      const from = row(y);
      for (let x = 0; x < width; x++) {
        const [at, to] = [x * 4, (y * width + x) * 4];
        const solid = byte(from[at + 3]!);
        out[to + 3] = solid;
        if (solid) for (let k = 0; k < 3; k++) out[to + k] = shade(from[at + k]! / from[at + 3]!);
        else if (above && smaller) {
          // a clear pixel has no colour of its own, but the chip blends it with its neighbours
          const near = Math.min(above.height - 1, y >> 1) * above.width + Math.min(above.width - 1, x >> 1);
          for (let k = 0; k < 3; k++) out[to + k] = smaller[near * 4 + k]!;
        }
      }
    }
    kept.unshift(out);
  }
  return kept;
};

/** Four bytes for each pixel, 255 for 1. */
export const bytesOf = ({ width, height, each, row }: Pixels): Uint8Array => {
  const out = new Uint8Array(width * height * each);
  for (let y = 0; y < height; y++) out.set(Uint8Array.from(row(y), byte), y * width * each);
  return out;
};

/** x and y of each normal, from 0 to 1 where they were from -1 to 1. Every normal is 1 long again. */
export const normalsOf = ({ width, height, row }: Pixels): Float32Array => {
  const out = new Float32Array(width * height * 2);
  for (let y = 0; y < height; y++) {
    const from = row(y);
    for (let x = 0; x < width; x++) {
      const [a, b, c] = [from[x * 3]!, from[x * 3 + 1]!, from[x * 3 + 2]!];
      const long = Math.hypot(a, b, c) || 1;
      out[(y * width + x) * 2] = a / long / 2 + 0.5;
      out[(y * width + x) * 2 + 1] = b / long / 2 + 0.5;
    }
  }
  return out;
};

/** The numbers in 16 bits, as graphics chips keep them. Between 1/2 and 1 they go in steps of 1/2048, below in finer ones. */
export const halvesOf = ({ width, height, row }: Pixels): Uint8Array => {
  const out = new Uint16Array(width * height);
  for (let y = 0; y < height; y++) out.set(Uint16Array.from(row(y), half), y * width);
  return new Uint8Array(out.buffer);
};

const byte = (x: number): number => Math.round(Math.min(1, Math.max(0, x)) * 255);

/** The byte for a colour, from its light. Looked up, because there are many. */
const shade = (light: number): number => SHADES[Math.round(Math.min(1, Math.max(0, light)) * 0xffff)]!;
const SHADES = Uint8Array.from({ length: 0x10000 }, (_, i) => byte(fromLight(i / 0xffff)));

/** A number from 0 to 1 as a half float: five bits say between which powers of 2 it is, ten bits where between them. */
const half = (x: number): number => {
  const least = 2 ** -14;
  if (x < least) return Math.round((Math.max(0, x) / least) * 1024);
  const power = Math.floor(Math.log2(Math.min(1, x)));
  return ((power + 15) << 10) + Math.round((Math.min(1, x) / 2 ** power - 1) * 1024);
};
