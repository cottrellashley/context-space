import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Ktx2, readKtx2 } from '@hkp/contract';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pack, packAll } from './blocks.ts';
import { writeKtx2 } from './ktx2.ts';
import { cookPicture } from './picture.ts';
import { levelsOf, type Pixels, readPixels } from './pixels.ts';

let folder = '';
beforeAll(() => {
  folder = mkdtempSync(join(tmpdir(), 'cook-'));
});
afterAll(() => rmSync(folder, { recursive: true }));

// ---- pictures made in code

type Paint = (x: number, y: number) => readonly number[];

/** Makes a png in a folder that goes away afterwards, and gives its path. */
const png = async (name: string, width: number, height: number, paint: Paint): Promise<string> => {
  const path = join(folder, name);
  const pixels = Array.from({ length: width * height }, (_, i) => paint(i % width, Math.floor(i / width)));
  const channels = pixels[0]!.length as 1 | 3 | 4;
  await sharp(Uint8Array.from(pixels.flat()), { raw: { width, height, channels } }).png().toFile(path);
  return path;
};

/** Goes the whole way, into the bytes of a file and out again. */
const cooked = async (path: string | readonly string[], wishes = {}): Promise<Ktx2> =>
  readKtx2(writeKtx2((await cookPicture([path].flat(), wishes)).picture));

// ---- blocks opened again

let basis: any;
beforeAll(async () => {
  const require = createRequire(import.meta.url);
  basis = await require('@babylonjs/ktx2encoder/wasm/basis_encoder.js')({ print: () => {} });
  basis.initializeBasis();
});

/** BC7 is opened by the package that packed it, which wants a DDS file for that. Four bytes for each pixel. */
const openColours = (picture: Ktx2, level: number): Uint8Array => {
  const { size, bytes } = picture.levels[level]!;
  const [width, height] = size;
  const file = new Uint8Array(148 + bytes.length);
  const head = new DataView(file.buffer);
  const words = {
    0: 0x20534444,
    4: 124,
    8: 0x1007,
    12: height,
    16: width,
    28: 1,
    76: 32,
    80: 4,
    84: 0x30315844,
  };
  for (const [at, word] of Object.entries({ ...words, 108: 0x1000, 128: 98, 132: 3, 140: 1 })) {
    head.setUint32(Number(at), word, true);
  }
  file.set(bytes, 148);
  const dds = new basis.DDSFile(file);
  dds.startTranscoding();
  const out = new Uint8Array(width * height * 4);
  // 13 stands for four bytes, one for each colour and one for how solid it is
  expect(dds.transcodeImage(out, 0, 0, 0, 13, 0, 0)).toBeTruthy();
  dds.delete();
  return out;
};

/** Opens one block of BC5 by the book: x and y of its sixteen pixels. */
const openPairs = (bytes: Uint8Array, block = 0): readonly [x: number, y: number][] => {
  const [xs, ys] = [0, 8].map((start) => {
    const [first, second, ...rest] = bytes.subarray(block * 16 + start, block * 16 + start + 8);
    const [a, b] = [first!, second!];
    // where the first end is not the higher one, a chip takes the steps for something else
    expect(a).toBeGreaterThan(b);
    const steps = [a, b, ...[1, 2, 3, 4, 5, 6].map((k) => ((7 - k) * a + k * b) / 7)];
    const bits = rest.reduce((sum, byte, i) => sum + (BigInt(byte) << BigInt(8 * i)), 0n);
    return Array.from({ length: 16 }, (_, i) => steps[Number((bits >> BigInt(3 * i)) & 7n)]! / 255);
  }) as [number[], number[]];
  return xs.map((x, i) => [x, ys[i]!]);
};

/** Numbers from half floats. */
const openHalves = (bytes: Uint8Array): number[] =>
  Array.from(new Uint16Array(bytes.slice().buffer), (bits) =>
    bits >> 10 ? 2 ** ((bits >> 10) - 15) * (1 + (bits & 1023) / 1024) : (bits / 1024) * 2 ** -14,
  );

describe('the levels of a picture', () => {
  it('are averaged as light', async () => {
    // seen from far away, half black and half white is a grey of 188, because a picture does not count light evenly
    const path = await png('board.png', 32, 16, (x, y) => [((x + y) % 2) * 255]);
    const board = await cooked(path, { edge: 'repeat' });
    expect(board.levels.map(({ size }) => size[0])).toEqual([32, 16, 8, 4, 4, 4]);
    for (const level of [1, 2, 3, 4, 5]) {
      for (const [i, byte] of openColours(board, level).entries()) {
        if (i % 4 < 3) expect(Math.abs(byte - 188)).toBeLessThanOrEqual(2);
      }
    }
  });

  it('are averaged as they are, if they are plain numbers', async () => {
    const path = await png('plain.png', 32, 16, (x, y) => [((x + y) % 2) * 255]);
    const board = await cooked(path, { kind: 'plain', edge: 'repeat' });
    expect(board.format).toBe('bc7-rgba-unorm');
    expect(Math.abs(openColours(board, 2)[0]! - 127.5)).toBeLessThan(2);
  });

  it('are as bright as the whole', async () => {
    const path = await png('noise.png', 48, 32, (x, y) => [(x * x * 7 + y * y * 13 + x * y * 5) % 256]);
    const bright = ({ width, height, row }: Pixels): number => {
      let sum = 0;
      for (let y = 0; y < height; y++) for (const v of row(y)) sum += v;
      return sum / width / height;
    };
    const whole = await readPixels(path, 'height');
    for (const edge of ['stop', 'repeat'] as const) {
      const levels = levelsOf(whole, edge);
      expect(levels.length).toBe(6);
      // down to 3 by 2, because a row of three does not go evenly into one
      for (const level of levels.slice(1, 5)) expect(bright(level)).toBeCloseTo(bright(whole), 5);
    }
  });

  it('see round the edge if the picture repeats, and stop there if not', async () => {
    const ramp = await readPixels(await png('ramp.png', 32, 4, (x) => [x * 8]), 'height');
    const [stop, repeat] = (['stop', 'repeat'] as const).map((edge) => levelsOf(ramp, edge)[1]!.row(0)[0]!);
    expect(stop).toBeCloseTo((0.5 * 8) / 255, 1);
    // the curve goes a little below zero, so what is bright on the other side makes it darker
    expect(Math.abs(repeat! - stop!)).toBeGreaterThan(0.01);
  });
});

describe('a picture in colours', () => {
  it('comes out of its blocks nearly as it went in', async () => {
    const paint: Paint = (x, y) => [40 + 3 * x, 200 - 2 * y, 90 + x + y];
    const picture = await cooked(await png('soft.png', 64, 32, paint));
    expect(picture).toMatchObject({ format: 'bc7-rgba-unorm-srgb', shape: 'flat', size: [64, 32, 1] });
    const out = openColours(picture, 0);
    let miss = 0;
    for (let i = 0; i < 64 * 32; i++) {
      const want = [...paint(i % 64, i >> 6), 255];
      want.forEach((value, k) => {
        miss += (out[i * 4 + k]! - value) ** 2 / (64 * 32 * 4);
      });
    }
    expect(Math.sqrt(miss)).toBeLessThan(1.5);
  });

  it('takes nothing from the colour of what is clear', async () => {
    // red leaves on a green that nobody is meant to see
    const leaves: Paint = (x, y) => ((x >> 2) % 2 && (y >> 1) % 2 ? [200, 0, 0, 255] : [0, 255, 0, 0]);
    const picture = await cooked(await png('leaves.png', 32, 32, leaves));
    for (const level of [0, 1, 2, 3, 4, 5]) {
      const out = openColours(picture, level);
      for (let i = 0; i < out.length; i += 4) {
        expect(out[i]).toBeGreaterThan(190);
        expect(out[i + 1]).toBeLessThan(8);
      }
      const solid = out.filter((_, i) => i % 4 === 3);
      if (level > 2) expect(solid.reduce((sum, v) => sum + v, 0) / solid.length / 255).toBeCloseTo(0.25, 1);
    }
  });
});

describe('a picture of normals', () => {
  /** Grooves: every other column leans to the left, and the others to the right. */
  const grooves =
    (blue: number): Paint =>
    (x) => [x % 2 ? 51 : 204, 128, blue];

  it('keeps x and y, and its normals stay 1 long', async () => {
    const path = await png('grooves.png', 16, 16, grooves(230));
    const picture = await cooked(path, { kind: 'normal', edge: 'repeat' });
    expect(picture.format).toBe('bc5-rg-unorm');
    // 204 and 230 are 0.6 and 0.8
    openPairs(picture.levels[0]!.bytes).forEach(([x, y], i) => {
      expect(x).toBeCloseTo(i % 2 ? 0.2 : 0.8, 2);
      expect(y).toBeCloseTo(0.5, 2);
    });
    // from far away the ground is even
    for (const { bytes } of picture.levels.slice(1)) {
      for (const [x, y] of openPairs(bytes))
        expect([x, y].map((v) => Math.abs(v - 0.5) < 0.005)).toEqual([true, true]);
    }
  });

  it('finds z by itself if the picture leaves it out', async () => {
    const [whole, without] = await Promise.all(
      [230, 0].map(async (blue) => {
        // one groove is wider than the other, so that they do not cancel each other
        const path = await png(`wide-${blue}.png`, 16, 16, (x) => grooves(blue)(x % 4 ? 0 : 1, 0));
        return openPairs((await cooked(path, { kind: 'normal', edge: 'repeat' })).levels[2]!.bytes);
      }),
    );
    // a mean of 0.3 and 0.8, made 1 long
    const x = 0.3 / Math.hypot(0.3, 0.8) / 2 + 0.5;
    for (const pairs of [whole!, without!]) for (const pair of pairs) expect(pair[0]).toBeCloseTo(x, 1.7);
  });
});

describe('a picture of heights', () => {
  it('runs in finer steps than bytes can tell', async () => {
    const path = join(folder, 'slope.png');
    const slope = Uint16Array.from({ length: 64 }, (_, i) => 20000 + i * 20);
    await sharp(slope, { raw: { width: 8, height: 8, channels: 1 } })
      .toColourspace('grey16')
      .png()
      .toFile(path);
    const { format, levels } = await cooked(path, { kind: 'height' });
    expect(format).toBe('r16float');
    expect(levels[0]).toMatchObject({ size: [8, 8, 1], bytesPerRow: 16, rowsPerImage: 8 });
    openHalves(levels[0]!.bytes).forEach((height, i) => {
      expect(Math.abs(height - slope[i]! / 65535)).toBeLessThan(1 / 8192);
    });
    const mean = slope.reduce((sum, v) => sum + v, 0) / 64 / 65535;
    expect(openHalves(levels[3]!.bytes)[0]).toBeCloseTo(mean, 3);
  });
});

describe('the size of a picture', () => {
  it('is made to fit whole blocks', async () => {
    const path = await png('odd.png', 13, 7, (x, y) => [x * 19, y * 36, 0]);
    const { picture, notes } = await cookPicture([path]);
    expect([picture.width, picture.height, picture.levels.length]).toEqual([12, 8, 4]);
    expect(notes).toEqual(['odd.png had 13 by 7 pixels, and has 12 by 8 now. Blocks are 4 pixels wide.']);
    // plain heights have no blocks
    const heights = await cookPicture([path], { kind: 'height' });
    expect([heights.picture.width, heights.picture.height, heights.notes]).toEqual([13, 7, []]);
  });

  it('is no larger than it may be', async () => {
    const { picture, notes } = await cookPicture([await png('large.png', 64, 32, (x) => [x])], { most: 16 });
    expect([picture.width, picture.height]).toEqual([16, 8]);
    expect(notes[0]).toContain('No side may be longer than 16.');
  });
});

describe('several pictures', () => {
  it('become the layers of a stack', async () => {
    const paths = await Promise.all(
      [30, 220].map((red) => png(`layer-${red}.png`, 8, 8, (x) => [red, x * 9, 0])),
    );
    const stack = await cooked(paths);
    const alone = await cooked(paths[1]!);
    expect([stack.shape, stack.layers, stack.levels.length]).toEqual(['stack', 2, 4]);
    for (const [i, { bytes, size }] of stack.levels.entries()) {
      expect(size[2]).toBe(2);
      expect([...bytes.subarray(bytes.length / 2)]).toEqual([...alone.levels[i]!.bytes]);
    }
    const other = await png('other.png', 16, 8, () => [0]);
    await expect(cookPicture([paths[0]!, other])).rejects.toThrow('have to be of one size');
  });
});

describe('a file', () => {
  it('describes its pixels as the library of Khronos does', () => {
    const about = {
      'bc7-rgba-unorm-srgb':
        '2c000000 00000000 02002800 86010200 03030000 10000000 00000000 00007f00 00000000 00000000 ffffffff',
      'bc7-rgba-unorm':
        '2c000000 00000000 02002800 86010100 03030000 10000000 00000000 00007f00 00000000 00000000 ffffffff',
      'bc5-rg-unorm':
        '3c000000 00000000 02003800 84010100 03030000 10000000 00000000 00003f00 00000000 00000000 ffffffff 40003f01 00000000 00000000 ffffffff',
      r16float:
        '2c000000 00000000 02002800 01010100 00000000 02000000 00000000 00000fc0 00000000 000080bf 0000803f',
    } as const;
    for (const [format, words] of Object.entries(about)) {
      const levels = [new Uint8Array(format === 'r16float' ? 32 : 16)];
      const file = writeKtx2({ format: format as keyof typeof about, width: 4, height: 4, levels });
      const view = new DataView(file);
      const [from, long] = [view.getUint32(48, true), view.getUint32(52, true)];
      expect(Buffer.from(file, from, long).toString('hex')).toBe(words.replaceAll(' ', ''));
      expect(readKtx2(file).format).toBe(format);
    }
  });

  it('has its smallest level first, and each where the rules want it', () => {
    const levels = [64, 16, 16].map((long, i) => new Uint8Array(long).fill(i + 1));
    const file = writeKtx2({ format: 'bc7-rgba-unorm', width: 8, height: 8, levels });
    const from = levels.map((_, i) => Number(new DataView(file).getBigUint64(80 + 24 * i, true)));
    expect(from).toEqual(from.toSorted((a, b) => b - a));
    for (const at of from) expect(at % 16).toBe(0);
    expect(readKtx2(file).levels.map(({ bytes }) => bytes)).toEqual(levels);
  });
});

describe('packing', () => {
  it('gives the same blocks on many threads as on one', async () => {
    const [width, height] = [256, 200];
    const pixels = Float32Array.from({ length: width * height * 2 }, (_, i) => 0.5 + 0.4 * Math.sin(i * i));
    const picture = { format: 'bc5-rg-unorm', width, height, pixels } as const;
    const [many] = await packAll([picture]);
    expect(Buffer.compare(many!, await pack(picture))).toBe(0);
  });
});

describe('the command', () => {
  const command = join(import.meta.dirname, 'picture.ts');

  it('writes the file and says what is in it', async () => {
    const [from, to] = [
      await png('given.png', 20, 12, (x, y) => [x * 9, y * 9, 99]),
      join(folder, 'made.ktx2'),
    ];
    const said = execFileSync(process.execPath, [command, from, to, '--kind', 'plain'], { encoding: 'utf8' });
    const { buffer, byteOffset, byteLength } = readFileSync(to);
    const { format, size } = readKtx2(buffer.slice(byteOffset, byteOffset + byteLength) as ArrayBuffer);
    expect([format, ...size]).toEqual(['bc7-rgba-unorm', 20, 12, 1]);
    expect(said).toBe('made.ktx2: 20 by 12 pixels in 5 levels, bc7-rgba-unorm, 1 KB.\n');
  });

  it('writes over nothing but its own files', async () => {
    const from = await png('dear.png', 4, 4, () => [1]);
    const before = readFileSync(from);
    const { status, stderr } = spawnSync(process.execPath, [command, from, from], { encoding: 'utf8' });
    expect([status, stderr.split('<')[0]]).toEqual([1, 'Use it like this: node tools/cook/picture.ts ']);
    expect(readFileSync(from).equals(before)).toBe(true);
  });
});
