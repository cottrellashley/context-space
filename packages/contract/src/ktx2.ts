/**
 * Pictures that are ready for the graphics chip, in files that end in `.ktx2`. `tools/cook` makes them.
 *
 * KTX2 is an open format by the Khronos Group. A file holds a picture in several levels, each half as wide and half as
 * high as the one before, so that a picture that is small on the screen stays calm. Most are packed in blocks of 4 by 4
 * pixels, which the chip opens by itself wherever it looks. Nothing is left to work out in the browser.
 *
 * This reads the files that can be copied to the chip as they are. The sizes and rows of a level are those that WebGPU
 * asks for:
 *
 *     const { format, size: [width, height, depth], layers, levels } = readKtx2(bytes);
 *     const texture = device.createTexture({
 *       format, size: [width, height, depth * layers], mipLevelCount: levels.length, usage, dimension,
 *     });
 *     levels.forEach(({ size, bytes, ...rows }, mipLevel) => {
 *       device.queue.writeTexture({ texture, mipLevel }, bytes, rows, size);
 *     });
 */

/** A picture as it is in a file. */
export interface Ktx2 {
  /** Its name in WebGPU. Those that begin with `bc` need the feature `texture-compression-bc`. */
  readonly format: Ktx2Format;
  readonly shape: 'flat' | 'solid' | 'cube' | 'stack';
  /** Of the finest level. The depth is 1 unless the picture is solid. */
  readonly size: readonly [width: number, height: number, depth: number];
  /** How many pictures of that size there are. A cube counts as six. */
  readonly layers: number;
  /** The finest comes first. */
  readonly levels: readonly Ktx2Level[];
}

export interface Ktx2Level {
  /** What there is to copy: width, height, and the depth or the layers. A small level is rounded up to whole blocks. */
  readonly size: readonly [width: number, height: number, deep: number];
  readonly bytesPerRow: number;
  /** Rows of blocks, where there are blocks. */
  readonly rowsPerImage: number;
  /** A view of the file. The layers follow one another, each from the top left. */
  readonly bytes: Uint8Array;
}

export type Ktx2Format = (typeof FORMATS)[keyof typeof FORMATS][0];

/** The formats it knows, under their numbers in Vulkan. Then how many pixels wide and high a block is, and its bytes. */
const FORMATS = {
  9: ['r8unorm', 1, 1],
  16: ['rg8unorm', 1, 2],
  37: ['rgba8unorm', 1, 4],
  43: ['rgba8unorm-srgb', 1, 4],
  76: ['r16float', 1, 2],
  83: ['rg16float', 1, 4],
  97: ['rgba16float', 1, 8],
  100: ['r32float', 1, 4],
  133: ['bc1-rgba-unorm', 4, 8],
  134: ['bc1-rgba-unorm-srgb', 4, 8],
  137: ['bc3-rgba-unorm', 4, 16],
  138: ['bc3-rgba-unorm-srgb', 4, 16],
  139: ['bc4-r-unorm', 4, 8],
  141: ['bc5-rg-unorm', 4, 16],
  143: ['bc6h-rgb-ufloat', 4, 16],
  145: ['bc7-rgba-unorm', 4, 16],
  146: ['bc7-rgba-unorm-srgb', 4, 16],
} as const;

/** The first twelve bytes of every file. */
const LETTERS = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a];
/** Where the list of levels starts. */
const HEAD = 80;

/** Reads a file. The levels are views of the bytes, and nothing is copied. */
export const readKtx2 = (bytes: ArrayBuffer): Ktx2 => {
  const all = new Uint8Array(bytes);
  if (LETTERS.some((letter, i) => all[i] !== letter)) throw new Error('This is not a .ktx2 file.');
  const cutShort = 'This .ktx2 file is cut short.';
  if (bytes.byteLength < HEAD) throw new Error(cutShort);
  const view = new DataView(bytes);
  const [number, , width, height, depth, stack, sides, count, packed] = Array.from({ length: 9 }, (_, i) =>
    view.getUint32(12 + 4 * i, true),
  ) as [number, number, number, number, number, number, number, number, number];
  const known = FORMATS[number as keyof typeof FORMATS];
  if (packed) throw new Error('This .ktx2 file is packed a second time. A chip cannot take it as it is.');
  if (!known) throw new Error(`This .ktx2 file is in format ${number}, which is not one of those read here.`);
  const [format, side, each] = known;

  // A 0 stands for something that the picture does not have
  const size = [width, Math.max(1, height), Math.max(1, depth)] as const;
  const layers = Math.max(1, stack) * sides;
  if (bytes.byteLength < HEAD + 24 * Math.max(1, count)) throw new Error(cutShort);
  const levels = Array.from({ length: Math.max(1, count) }, (_, level): Ktx2Level => {
    const [wide, high, deep] = size.map((whole) => Math.max(1, whole >> level)) as [number, number, number];
    const [across, down] = [Math.ceil(wide / side), Math.ceil(high / side)];
    const from = Number(view.getBigUint64(HEAD + 24 * level, true));
    const long = across * down * each * deep * layers;
    if (from + long > bytes.byteLength) throw new Error(cutShort);
    return {
      size: [across * side, down * side, deep * layers],
      bytesPerRow: across * each,
      rowsPerImage: down,
      bytes: all.subarray(from, from + long),
    };
  });
  const shape = depth ? 'solid' : sides === 6 ? 'cube' : stack ? 'stack' : 'flat';
  return { format, shape, size, layers, levels };
};
