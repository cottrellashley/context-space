import { describe, expect, it } from 'vitest';
import { readKtx2 } from '../src/ktx2.ts';

interface Told {
  /** The number of the format in Vulkan. */
  readonly number: number;
  readonly width: number;
  readonly height?: number;
  readonly depth?: number;
  readonly stack?: number;
  readonly sides?: number;
  readonly packed?: number;
  /** How many bytes each level has, the finest first. */
  readonly levels: readonly number[];
}

/** A file made by hand, from the rules that Khronos wrote. The bytes of the finest level are all 1, then 2, and so on. */
const made = (told: Told): ArrayBuffer => {
  const { number, width, height = 0, depth = 0, stack = 0, sides = 1, packed = 0, levels } = told;
  const start = 80 + 24 * levels.length;
  const view = new DataView(new ArrayBuffer(start + levels.reduce((sum, long) => sum + long, 0)));
  const bytes = new Uint8Array(view.buffer);
  bytes.set([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const [i, value] of [number, 1, width, height, depth, stack, sides, levels.length, packed].entries()) {
    view.setUint32(12 + 4 * i, value, true);
  }
  let from = bytes.length;
  for (const [i, long] of levels.entries()) {
    // the finest is the last in the file
    from -= long;
    for (const [k, value] of [from, long, long].entries()) {
      view.setBigUint64(80 + 24 * i + 8 * k, BigInt(value), true);
    }
    bytes.fill(i + 1, from, from + long);
  }
  return view.buffer;
};

describe('a .ktx2 file', () => {
  it('gives its levels as they are copied to the chip, the finest first', () => {
    const file = made({ number: 16, width: 5, height: 3, levels: [30, 4, 2] });
    const { levels, ...rest } = readKtx2(file);
    expect(rest).toEqual({ format: 'rg8unorm', shape: 'flat', size: [5, 3, 1], layers: 1 });
    expect(levels).toEqual([
      { size: [5, 3, 1], bytesPerRow: 10, rowsPerImage: 3, bytes: new Uint8Array(30).fill(1) },
      { size: [2, 1, 1], bytesPerRow: 4, rowsPerImage: 1, bytes: new Uint8Array(4).fill(2) },
      { size: [1, 1, 1], bytesPerRow: 2, rowsPerImage: 1, bytes: new Uint8Array(2).fill(3) },
    ]);
    // they are views of the file, and not copies
    for (const { bytes } of levels) expect(bytes.buffer).toBe(file);
  });

  it('rounds small levels up to whole blocks', () => {
    const { format, size, levels } = readKtx2(
      made({ number: 146, width: 12, height: 8, levels: [96, 32, 16, 16] }),
    );
    expect(format).toBe('bc7-rgba-unorm-srgb');
    expect(size).toEqual([12, 8, 1]);
    expect(levels.map((level) => [...level.size, level.bytesPerRow, level.rowsPerImage])).toEqual([
      [12, 8, 1, 48, 2],
      [8, 4, 1, 32, 1],
      [4, 4, 1, 16, 1],
      [4, 4, 1, 16, 1],
    ]);
  });

  it('tells a flat picture, a stack, a cube and a solid one apart', () => {
    const [width, height] = [4, 4];
    const stack = readKtx2(made({ number: 9, width, height, stack: 3, levels: [48, 12] }));
    expect([stack.shape, stack.size, stack.layers]).toEqual(['stack', [4, 4, 1], 3]);
    expect(stack.levels.map((level) => level.size)).toEqual([
      [4, 4, 3],
      [2, 2, 3],
    ]);
    const cube = readKtx2(made({ number: 97, width, height, sides: 6, levels: [768] }));
    expect([cube.format, cube.shape, cube.layers]).toEqual(['rgba16float', 'cube', 6]);
    expect(cube.levels[0]!.size).toEqual([4, 4, 6]);
    const solid = readKtx2(made({ number: 76, width, height, depth: 4, levels: [128, 16] }));
    expect([solid.shape, solid.size, solid.layers]).toEqual(['solid', [4, 4, 4], 1]);
    // it gets thinner from level to level, and a stack does not
    expect(solid.levels[1]).toMatchObject({ size: [2, 2, 2], bytesPerRow: 4, rowsPerImage: 2 });
  });

  it('says what is wrong with a file that it cannot take', () => {
    const [width, height] = [4, 4];
    const file = made({ number: 145, width, height, levels: [16, 16] });
    expect(() => readKtx2(new ArrayBuffer(0))).toThrow('This is not a .ktx2 file.');
    expect(() => readKtx2(new TextEncoder().encode('mesh and more').buffer as ArrayBuffer)).toThrow('not a');
    for (const length of [12, 79, 100, file.byteLength - 1]) {
      expect(() => readKtx2(file.slice(0, length))).toThrow('cut short');
    }
    expect(() => readKtx2(made({ number: 145, width, height, packed: 2, levels: [16] }))).toThrow(
      'packed a second time',
    );
    // 0 is what files for Basis Universal say, which have to be opened first
    expect(() => readKtx2(made({ number: 0, width, height, levels: [16] }))).toThrow('in format 0');
  });
});
