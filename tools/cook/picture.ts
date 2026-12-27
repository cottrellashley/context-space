/**
 * Makes a picture ready for the graphics chip, together with the smaller ones that are shown from far away.
 *
 *     node tools/cook/picture.ts <in.png|jpg|webp> <out.ktx2> [--kind colour|plain|normal|height]
 *       [--edge stop|repeat] [--most 8192]
 *
 * What the options mean, and what is in the file, is in the README beside this.
 */
import { statSync, writeFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { parseArgs } from 'node:util';
import { type Piece, packAll } from './blocks.ts';
import { type PictureToWrite, writeKtx2 } from './ktx2.ts';
import {
  bytesOf,
  coloursOf,
  type Edge,
  halvesOf,
  type Kind,
  levelsOf,
  normalsOf,
  type Pixels,
  readPixels,
  resize,
} from './pixels.ts';

export interface Wishes {
  /** What the numbers in the picture are. */
  readonly kind: Kind;
  /** Whether the picture stops at its edge, or is laid out again and again, like tiles. */
  readonly edge: Edge;
  /** How long a side may be, in pixels. It is a multiple of 4. Every chip that WebGPU runs on can hold 8192. */
  readonly most: number;
}

export interface CookedPicture {
  readonly picture: PictureToWrite;
  /** What was changed, in plain words. */
  readonly notes: readonly string[];
}

/** The format that serves each kind, and how its numbers are made ready for it. */
const KINDS = {
  colour: { format: 'bc7-rgba-unorm-srgb', ready: coloursOf },
  plain: { format: 'bc7-rgba-unorm', ready: (levels) => levels.map(bytesOf) },
  normal: { format: 'bc5-rg-unorm', ready: (levels) => levels.map(normalsOf) },
  height: { format: 'r16float', ready: (levels) => levels.map(halvesOf) },
} as const satisfies {
  readonly [kind in Kind]: {
    readonly format: PictureToWrite['format'];
    readonly ready: (levels: readonly Pixels[]) => (Uint8Array | Float32Array)[];
  };
};

/** Reads pictures and makes their levels. Several of them become the layers of one stack. */
export const cookPicture = async (
  paths: readonly string[],
  wishes: Partial<Wishes> = {},
): Promise<CookedPicture> => {
  const { kind, edge, most }: Wishes = { kind: 'colour', edge: 'stop', most: 8192, ...wishes };
  const { format, ready } = KINDS[kind];
  const notes: string[] = [];
  const pictures: Pixels[] = [];
  for (const path of paths) {
    const picture = await readPixels(path, kind);
    const [width, height] = sizeFor(picture, most, format === 'r16float' ? 1 : 4);
    const same = width === picture.width && height === picture.height;
    pictures.push(same ? picture : resize(picture, width, height, edge));
    if (same) continue;
    const why =
      width < picture.width - 2 ? `No side may be longer than ${most}.` : 'Blocks are 4 pixels wide.';
    notes.push(
      `${basename(path)} had ${picture.width} by ${picture.height} pixels, and has ${width} by ${height} now. ${why}`,
    );
  }
  const [{ width, height }] = pictures as [Pixels];
  if (pictures.some((other) => other.width !== width || other.height !== height)) {
    throw new Error('The pictures of a stack have to be of one size.');
  }

  const pieces = pictures.flatMap((picture) => {
    const levels = levelsOf(picture, edge);
    const pixels = ready(levels);
    return levels.map(({ width, height }, i) => ({ format, width, height, pixels: pixels[i]! }));
  });
  const packed =
    format === 'r16float'
      ? pieces.map(({ pixels }) => pixels as Uint8Array)
      : await packAll(pieces as Piece[]);
  const count = packed.length / pictures.length;
  const levels = Array.from({ length: count }, (_, level) =>
    Buffer.concat(packed.filter((_, i) => i % count === level)),
  );
  return {
    picture: { format, width, height, levels, ...(pictures.length > 1 && { layers: pictures.length }) },
    notes,
  };
};

/** The size to make a picture: no side longer than `most`, and each a multiple of `step`. */
const sizeFor = ({ width, height }: Pixels, most: number, step: number): [width: number, height: number] => {
  const part = Math.min(1, most / Math.max(width, height));
  const side = (long: number): number => Math.max(step, Math.round((long * part) / step) * step);
  return [side(width), side(height)];
};

const USAGE = `node tools/cook/picture.ts <in.png|jpg|webp> <out.ktx2> [--kind ${Object.keys(KINDS).join('|')}]
  [--edge stop|repeat] [--most 8192]`;

const run = async (): Promise<void> => {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { kind: { type: 'string' }, edge: { type: 'string' }, most: { type: 'string' } },
  });
  const from = positionals.slice(0, -1);
  const to = positionals.at(-1) ?? '';
  const { kind = 'colour', edge = 'stop' } = values;
  const most = Number(values.most ?? 8192);
  const right = kind in KINDS && (edge === 'stop' || edge === 'repeat') && most > 0 && most % 4 === 0;
  if (!from.length || extname(to) !== '.ktx2' || !right) throw new Error(`Use it like this: ${USAGE}`);

  const { picture, notes } = await cookPicture(from, { kind: kind as Kind, edge: edge as Edge, most });
  writeFileSync(to, new Uint8Array(writeKtx2(picture)));
  const { width, height, layers, levels, format } = picture;
  console.log(
    `${basename(to)}: ${width} by ${height} pixels in ${levels.length} levels${layers ? ` and ${layers} layers` : ''}, ${format}, ${Math.ceil(statSync(to).size / 1024)} KB.`,
  );
  for (const note of notes) console.log(note);
};

if (import.meta.main) {
  run().catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
