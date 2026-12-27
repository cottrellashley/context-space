/**
 * Models that are ready for the graphics chip, in files that end in `.mesh`. `tools/cook` makes them.
 *
 * One file holds one model in several grades, from the finest to the coarsest, so that a model that is small on the
 * screen can be drawn with few faces. Nothing is left to work out in the browser. The rows of numbers are copied to the
 * chip as they are.
 *
 * - Bytes 0 to 3 are the letters `mesh`.
 * - Bytes 4 to 7 say how many bytes of words follow.
 * - The words are JSON, filled up with spaces to a multiple of 4. They say what each row is and where it starts.
 * - The rows follow. Each starts at a multiple of 4, counted from the end of the words, and is filled up with zeros.
 *
 * The lowest byte of a number comes first. Grades that share a row name the same place. The rows of the coarsest grade
 * come first, so that it can be shown while the others are still on their way.
 */
import type { Vec3 } from './place.ts';

/** A model as it is in a file. */
export interface MeshFile {
  /** A ball that holds every grade of it, in the axes and the unit of the model. */
  readonly middle: Vec3;
  readonly radius: number;
  /** The finest comes first. */
  readonly grades: readonly Grade[];
  /** All rows of all grades in one piece, to copy at once. A row starts at its own `byteOffset` less that of this one. */
  readonly rows: Uint8Array;
}

/** The whole model, drawn with so many faces. */
export interface Grade {
  /**
   * How far its faces may lie from the true ones, in the unit of the model. Where a thin part is gone, its thickness
   * counts. The finest is the true one, and has 0.
   */
  readonly error: number;
  readonly corners: number;
  /** How many triangles. */
  readonly faces: number;
  /** Three for each corner. */
  readonly at: Float32Array;
  /** Four for each corner. 127 stands for 1, and the fourth is always 0. */
  readonly normal: Int8Array;
  /** Two for each corner. 0, 0 is the top left of the picture. */
  readonly uv?: Float32Array;
  /**
   * Four for each corner: red, green, blue and how solid it is. 255 stands for 1. **The three colours are sRGB**, as in
   * a picture, because plain numbers of 8 bits are too coarse for what is dark. A shader turns them into light.
   */
  readonly colour?: Uint8Array;
  /** Three for each triangle: the numbers of its corners, anticlockwise when seen from the front. */
  readonly index: Uint16Array | Uint32Array;
}

/** What a file is written from. Corners and faces are counted. Grades may share a row, or the first part of one. */
export interface MeshToWrite {
  readonly middle: Vec3;
  readonly radius: number;
  readonly grades: readonly Omit<Grade, 'corners' | 'faces'>[];
}

/** What the words of a file say. */
interface Words {
  readonly middle: Vec3;
  readonly radius: number;
  readonly grades: readonly {
    readonly error: number;
    readonly corners: number;
    readonly faces: number;
    readonly arrays: { readonly [name in Name]?: readonly [from: number, kind: Kind] };
  }[];
}

type Name = 'at' | 'normal' | 'uv' | 'colour' | 'index';
type Kind = keyof typeof KINDS;
type Row = Float32Array | Int8Array | Uint8Array | Uint16Array | Uint32Array;

/** Each kind of row, and how many numbers it has for each corner. A row of kind `u16` or `u32` has three for each face. */
const KINDS = {
  f32x3: [Float32Array, 3],
  s8x4: [Int8Array, 4],
  f32x2: [Float32Array, 2],
  u8x4: [Uint8Array, 4],
  u16: [Uint16Array, 3],
  u32: [Uint32Array, 3],
} as const;

const LETTERS = 'mesh';
/** Where the words start. */
const HEAD = 8;

const filled = (bytes: number): number => Math.ceil(bytes / 4) * 4;

/** Reads a file. The rows are views of the bytes, and nothing is copied. */
export const readMesh = (bytes: ArrayBuffer): MeshFile => {
  const text = (from: number, end: number): string =>
    new TextDecoder().decode(new Uint8Array(bytes).subarray(from, end));
  if (text(0, 4) !== LETTERS) throw new Error('This is not a .mesh file.');
  const cutShort = 'This .mesh file is cut short.';
  if (bytes.byteLength < HEAD) throw new Error(cutShort);
  const end = HEAD + new DataView(bytes).getUint32(4, true);
  const start = filled(end);
  if (start > bytes.byteLength) throw new Error(cutShort);
  const { middle, radius, grades } = JSON.parse(text(HEAD, end)) as Words;

  return {
    middle,
    radius,
    grades: grades.map(({ error, corners, faces, arrays }) => {
      const row = (name: Name, count: number): Row => {
        const [from, kind] = arrays[name]!;
        const [Kind, each] = KINDS[kind];
        if (start + from + count * each * Kind.BYTES_PER_ELEMENT > bytes.byteLength)
          throw new Error(cutShort);
        return new Kind(bytes, start + from, count * each);
      };
      return {
        error,
        corners,
        faces,
        at: row('at', corners) as Float32Array,
        normal: row('normal', corners) as Int8Array,
        ...(arrays.uv && { uv: row('uv', corners) as Float32Array }),
        ...(arrays.colour && { colour: row('colour', corners) as Uint8Array }),
        index: row('index', faces) as Uint16Array | Uint32Array,
      };
    }),
    rows: new Uint8Array(bytes, start),
  };
};

/** Makes the bytes of a file. */
export const writeMesh = ({ middle, radius, grades }: MeshToWrite): ArrayBuffer => {
  /** Every row once. Where grades share the beginning of one, this is the longest. */
  const rows: { row: Row; from: number }[] = [];
  const find = (row: Row) =>
    rows.find(({ row: other }) => other.buffer === row.buffer && other.byteOffset === row.byteOffset);
  for (const { at, normal, uv, colour, index } of grades.toReversed()) {
    for (const row of [at, normal, uv, colour, index]) {
      if (!row) continue;
      const found = find(row);
      if (!found) rows.push({ row, from: 0 });
      else if (found.row.length < row.length) found.row = row;
    }
  }
  let size = 0;
  for (const each of rows) {
    each.from = size;
    size += filled(each.row.byteLength);
  }

  const words: Words = {
    middle,
    radius,
    grades: grades.map(({ error, at, normal, uv, colour, index }) => {
      const [corners, faces] = [at.length / 3, index.length / 3];
      const place = (row: Row, kind: Kind, count: number): readonly [number, Kind] => {
        if (row.length !== count * KINDS[kind][1] || !Number.isInteger(count)) {
          throw new Error(
            `A grade with ${corners} corners and ${faces} faces has ${row.length} numbers of ${kind}.`,
          );
        }
        return [find(row)!.from, kind];
      };
      return {
        error,
        corners,
        faces,
        arrays: {
          at: place(at, 'f32x3', corners),
          normal: place(normal, 's8x4', corners),
          ...(uv && { uv: place(uv, 'f32x2', corners) }),
          ...(colour && { colour: place(colour, 'u8x4', corners) }),
          index: place(index, index instanceof Uint16Array ? 'u16' : 'u32', faces),
        },
      };
    }),
  };

  const text = new TextEncoder().encode(JSON.stringify(words));
  const start = HEAD + filled(text.length);
  const out = new Uint8Array(start + size);
  out.set(new TextEncoder().encode(LETTERS));
  new DataView(out.buffer).setUint32(4, start - HEAD, true);
  out.fill(0x20, HEAD, start);
  out.set(text, HEAD);
  for (const { row, from } of rows) {
    out.set(new Uint8Array(row.buffer, row.byteOffset, row.byteLength), start + from);
  }
  return out.buffer;
};
