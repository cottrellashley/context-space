/**
 * Packs pixels into blocks of 4 by 4, 16 bytes each. A graphics chip opens them by itself wherever it looks.
 *
 * Colours and plain numbers become BC7. The work is done by the slow and careful encoder of Basis Universal, called
 * `bc7e`. Babylon.js puts it on npm, ready for any computer. It came nearer to the pictures it was tried on than
 * `etcpak` and the encoder by Intel did, which are on PyPI.
 *
 * Normals become BC5, which keeps two numbers for each pixel and packs them apart from each other. That is little
 * enough to do here, and it starts from the exact numbers instead of from bytes.
 */
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

/** Some pixels to pack. */
export interface Piece {
  readonly format: 'bc7-rgba-unorm-srgb' | 'bc7-rgba-unorm' | 'bc5-rg-unorm';
  readonly width: number;
  readonly height: number;
  /** Four bytes for each pixel, or for BC5 two numbers from 0 to 1. */
  readonly pixels: Uint8Array | Float32Array;
}

/** So many pixels go to a thread at a time. It takes the better part of a second to pack them. */
const PIECE = 0x10000;

/** Packs pictures, with as many threads as there are. The answers are in the same order. */
export const packAll = async (pictures: readonly Piece[]): Promise<Uint8Array[]> => {
  const cut = pictures.map(cutUp);
  const pieces = cut.flat();
  const packed: Uint8Array[] = [];
  let next = 0;
  const work = async (): Promise<void> => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url));
    while (next < pieces.length) {
      const i = next++;
      worker.postMessage(pieces[i]);
      [packed[i]] = await once(worker, 'message');
    }
    await worker.terminate();
  };
  // a thread takes a moment to start, which is longer than a small picture needs
  if (pictures.reduce((sum, { width, height }) => sum + width * height, 0) > PIECE / 2) {
    await Promise.all(Array.from({ length: Math.min(pieces.length, availableParallelism()) }, work));
  } else for (const piece of pieces) packed.push(await pack(piece));
  return cut.map((own) => Buffer.concat(packed.splice(0, own.length)));
};

/** Cuts a picture into strips, and fills the last blocks up with the pixels at the edge. */
const cutUp = ({ format, width, height, pixels }: Piece): Piece[] => {
  const each = pixels.length / (width * height);
  const wide = Math.ceil(width / 4) * 4;
  const high = Math.ceil(PIECE / wide / 4) * 4;
  return Array.from({ length: Math.ceil(height / high) }, (_, i) => {
    const rows = Math.min(high, Math.ceil(height / 4) * 4 - i * high);
    const out =
      pixels instanceof Float32Array
        ? new Float32Array(wide * rows * each)
        : new Uint8Array(wide * rows * each);
    for (let y = 0; y < rows; y++) {
      const from = Math.min(height - 1, i * high + y) * width * each;
      out.set(pixels.subarray(from, from + width * each), y * wide * each);
      for (let x = width; x < wide; x++) {
        out.set(pixels.subarray(from + (width - 1) * each, from + width * each), (y * wide + x) * each);
      }
    }
    return { format, width: wide, height: rows, pixels: out };
  });
};

/** Packs one piece. Its width and its height are multiples of 4. */
export const pack = async (piece: Piece): Promise<Uint8Array> =>
  piece.format === 'bc5-rg-unorm' ? packPairs(piece) : packColours(piece);

/** The part of Basis Universal that is used here. */
interface Basis {
  initializeBasis(): void;
  readonly BasisEncoder: new () => BasisEncoder;
  readonly ldr_image_type: { readonly cRGBA32: { readonly value: number } };
  readonly dds_bc7_encoder: { readonly cDDSBC7Encoder_BC7E_Scalar: { readonly value: number } };
}

interface BasisEncoder {
  setStatusOutput(on: boolean): void;
  setSliceSourceImage(slice: number, bytes: Uint8Array, width: number, height: number, type: number): boolean;
  setDDSFormat(name: string): void;
  setDDSBC7Encoder(encoder: number): void;
  setDDSBC7EScalarLevel(level: number): void;
  setSRGBOptions(on: boolean): void;
  setLDRChannelWeights(red: number, green: number, blue: number, solid: number): void;
  setMipGen(on: boolean): void;
  encodeToDDS(out: Uint8Array): number;
  delete(): void;
}

const start = async (): Promise<Basis> => {
  const require = createRequire(import.meta.url);
  const folder = '@babylonjs/ktx2encoder/wasm/basis_encoder';
  const make = require(`${folder}.js`) as (settings: object) => Promise<Basis>;
  const basis = await make({ wasmBinary: readFileSync(require.resolve(`${folder}.wasm`)) });
  basis.initializeBasis();
  return basis;
};
let started: Promise<Basis> | undefined;

/** It gives its blocks in a DDS file, after a head of this many bytes. */
const DDS_HEAD = 148;

const packColours = async ({ format, width, height, pixels }: Piece): Promise<Uint8Array> => {
  started ??= start();
  const { BasisEncoder, ldr_image_type, dds_bc7_encoder } = await started;
  const encoder = new BasisEncoder();
  encoder.setStatusOutput(false);
  encoder.setSliceSourceImage(0, pixels as Uint8Array, width, height, ldr_image_type.cRGBA32.value);
  encoder.setDDSFormat('bc7');
  encoder.setDDSBC7Encoder(dds_bc7_encoder.cDDSBC7Encoder_BC7E_Scalar.value);
  // how hard it tries, from 0 to 6. The last takes a third longer, and comes no nearer to the picture
  encoder.setDDSBC7EScalarLevel(5);
  // in a picture that people look at, what is light and dark counts for more than the hue
  encoder.setSRGBOptions(format === 'bc7-rgba-unorm-srgb');
  encoder.setLDRChannelWeights(1, 1, 1, 1);
  encoder.setMipGen(false);
  const out = new Uint8Array(DDS_HEAD + width * height);
  const long = encoder.encodeToDDS(out);
  encoder.delete();
  if (long !== out.length) throw new Error(`A piece of ${width} by ${height} pixels could not be packed.`);
  return out.slice(DDS_HEAD);
};

const packPairs = ({ width, height, pixels }: Piece): Uint8Array => {
  const out = new Uint8Array(width * height);
  const sixteen = new Float64Array(16);
  let to = 0;
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      for (const k of [0, 1]) {
        for (let i = 0; i < 16; i++) {
          sixteen[i] = pixels[((y + (i >> 2)) * width + x + (i & 3)) * 2 + k]! * 255;
        }
        packSixteen(sixteen, out, to);
        to += 8;
      }
    }
  }
  return out;
};

/**
 * Packs sixteen numbers into 8 bytes: two ends, from 0 to 255, and for each number which of eight steps from one end to
 * the other is nearest to it.
 */
const packSixteen = (numbers: Float64Array, out: Uint8Array, to: number): void => {
  const [low, high] = bestEnds(numbers);
  out[to] = high;
  out[to + 1] = low;
  // three bits for each number, from the lowest bit up
  let [bits, room, at] = [0, 0, to + 2];
  for (const x of numbers) {
    const step = stepOf(x, low, high);
    // 0 stands for the high end and 1 for the low one, and 2 to 7 go from high to low
    bits |= (step === 7 ? 0 : step === 0 ? 1 : 8 - step) << room;
    room += 3;
    for (; room >= 8; room -= 8) {
      out[at++] = bits & 255;
      bits >>= 8;
    }
  }
};

/**
 * The two whole numbers that serve best as ends. It tries pairs near the lowest and the highest of the numbers, because
 * the best are often a little further in or out. The first end is always the higher one. A chip goes by that.
 */
const bestEnds = (numbers: Float64Array): [low: number, high: number] => {
  const [least, most] = [Math.min(...numbers), Math.max(...numbers)];
  const wide = most - least;
  let [low, high, miss] = [0, 255, Number.POSITIVE_INFINITY];
  const look = (lows: readonly [number, number], highs: readonly [number, number], stride: number): void => {
    for (let a = Math.max(0, lows[0]); a <= Math.min(254, lows[1]); a += stride) {
      for (let b = Math.min(255, highs[1]); b >= Math.max(a + 1, highs[0]); b -= stride) {
        const now = missOf(numbers, a, b, miss);
        if (now < miss) [low, high, miss] = [a, b, now];
      }
    }
  };
  // where the numbers lie far apart it goes in strides first, and then looks around the best
  const stride = 1 + Math.floor(wide / 32);
  const [out, into] = [2 + wide / 5, 2 + wide / 4];
  look([Math.floor(least - out), least + into], [most - into, Math.ceil(most + out)], stride);
  look([low - stride + 1, low + stride - 1], [high - stride + 1, high + stride - 1], 1);
  return [low, high];
};

/** How far the numbers are from their steps, squared and added up. It stops where that is `enough` to know better. */
const missOf = (numbers: Float64Array, low: number, high: number, enough: number): number => {
  let sum = 0;
  for (let i = 0; i < 16 && sum < enough; i++) {
    const x = numbers[i]!;
    sum += (low + ((high - low) * stepOf(x, low, high)) / 7 - x) ** 2;
  }
  return sum;
};

/** Which of the eight steps from `low` (0) to `high` (7) is nearest. */
const stepOf = (x: number, low: number, high: number): number =>
  Math.min(7, Math.max(0, Math.round(((x - low) / (high - low)) * 7)));
