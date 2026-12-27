/**
 * Writes pictures into `.ktx2` files. The contract reads them, with `readKtx2`.
 *
 * What each byte is for stands in https://registry.khronos.org/KTX/specs/2.0/ktxspec.v2.html. A file also tells other
 * programs what its pixels are made of, in numbers from https://registry.khronos.org/DataFormat/specs/1.4/.
 */

export interface PictureToWrite {
  readonly format: keyof typeof KINDS;
  readonly width: number;
  readonly height: number;
  /** How many pictures lie on top of one another. A flat one leaves this out. */
  readonly layers?: number;
  /** The bytes of each level, the finest first. The layers of a level follow one another. */
  readonly levels: readonly Uint8Array[];
}

/** What a file says about its pixels. */
interface Kind {
  /** The number of the format in Vulkan. */
  readonly number: number;
  /** How the pixels are packed: 1 for plain numbers, 132 for BC5 and 134 for BC7. */
  readonly model: number;
  /** How many pixels wide and high a block is, and its bytes. A plain pixel is a block by itself. */
  readonly side: number;
  readonly each: number;
  /** The numbers in a block, one after another: how many bits, what they are, and the least and the most they say. */
  readonly holds: readonly (readonly [bits: number, what: number, least: number, most: number])[];
}

const KINDS = {
  'bc7-rgba-unorm-srgb': { number: 146, model: 134, side: 4, each: 16, holds: [[128, 0, 0, 0xffffffff]] },
  'bc7-rgba-unorm': { number: 145, model: 134, side: 4, each: 16, holds: [[128, 0, 0, 0xffffffff]] },
  'bc5-rg-unorm': {
    ...{ number: 141, model: 132, side: 4, each: 16 },
    holds: [
      [64, 0, 0, 0xffffffff],
      [64, 1, 0, 0xffffffff],
    ],
  },
  // red, with a sign and a point. The least and the most are -1 and 1 in 32 bits
  r16float: { number: 76, model: 1, side: 1, each: 2, holds: [[16, 0xc0, 0xbf800000, 0x3f800000]] },
} as const satisfies { readonly [format: string]: Kind };

/** The first twelve bytes of every file. */
const LETTERS = [0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a];
/** Where the list of levels starts, and how long each entry is. */
const [HEAD, ENTRY] = [80, 24];

export const writeKtx2 = ({ format, width, height, layers = 0, levels }: PictureToWrite): ArrayBuffer => {
  const { number, side, each } = KINDS[format];
  const pixels = aboutPixels(format);
  // `rd` says that rows go to the right, and the next ones are further down
  const words = aboutFile({ KTXorientation: 'rd', KTXwriter: 'tools/cook' });
  const first = HEAD + ENTRY * levels.length;
  const second = first + pixels.byteLength;

  // The smallest level comes first, so that it can be shown while the others are still on their way
  const step = Math.max(4, each);
  let size = second + words.length;
  const from: number[] = [];
  for (const level of levels.toReversed()) {
    size = Math.ceil(size / step) * step;
    from.unshift(size);
    size += level.length;
  }

  const out = new Uint8Array(size);
  const view = new DataView(out.buffer);
  out.set(LETTERS);
  const [depth, sides, packed] = [0, 1, 0];
  const word = side === 1 ? each : 1;
  const head = [
    ...[number, word, width, height, depth, layers, sides, levels.length, packed],
    ...[first, pixels.byteLength, second, words.length],
  ];
  for (const [i, value] of head.entries()) view.setUint32(12 + 4 * i, value, true);
  out.set(new Uint8Array(pixels.buffer), first);
  out.set(words, second);
  for (const [i, bytes] of levels.entries()) {
    const entry = [from[i]!, bytes.length, bytes.length];
    for (const [k, value] of entry.entries()) {
      view.setBigUint64(HEAD + ENTRY * i + 8 * k, BigInt(value), true);
    }
    out.set(bytes, from[i]);
  }
  return out.buffer;
};

/** The part that tells other programs what is in a pixel. */
const aboutPixels = (format: keyof typeof KINDS): Uint32Array => {
  const { model, side, each, holds }: Kind = KINDS[format];
  const size = 24 + 16 * holds.length;
  // the colours of sRGB, and whether they are written as in a picture (2) or are plain numbers (1)
  const [colours, light] = [1, format.endsWith('-srgb') ? 2 : 1];
  const out = [4 + size, 0, 2 + (size << 16), model + (colours << 8) + (light << 16)];
  out.push(side - 1 + ((side - 1) << 8), each, 0);
  let at = 0;
  for (const [bits, what, least, most] of holds) {
    out.push(at + ((bits - 1) << 16) + what * 2 ** 24, 0, least, most);
    at += bits;
  }
  return Uint32Array.from(out);
};

/** Words about the whole file: a name and what it says, each with a zero after it, filled up to a multiple of 4. */
const aboutFile = (words: { readonly [name: string]: string }): Uint8Array => {
  const out: number[] = [];
  for (const [name, says] of Object.entries(words)) {
    const text = new TextEncoder().encode(`${name}\0${says}\0`);
    out.push(...new Uint8Array(Uint32Array.of(text.length).buffer), ...text);
    while (out.length % 4) out.push(0);
  }
  return Uint8Array.from(out);
};
