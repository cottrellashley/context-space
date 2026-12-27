/**
 * Makes one mesh out of all the pieces of a model. It has our axes and its true size. Every corner has a normal, and no
 * corner is there twice.
 */
import type { Grade, Vec3 } from '@hkp/contract';
import { MeshoptTangents } from 'meshoptimizer/tangents';
import { fromLight, type Piece } from './model.ts';

/** The rows of a mesh, as they go into a file. */
export type Rows = Omit<Grade, 'error' | 'corners' | 'faces'>;

export interface Wishes {
  /** Which way is up in the file. */
  readonly up: 'y' | 'z';
  /** How many metres one of its units is. */
  readonly scale: number;
  /** Where two faces meet more sharply than this, in degrees, the edge between them stays sharp. */
  readonly crease: number;
}

export const wholeOf = async (pieces: readonly Piece[], { up, scale, crease }: Wishes): Promise<Rows> => {
  const loose = gathered(pieces, up, scale);
  const { uv, colour, ...rows } = joined(loose, await normalsOf(loose, crease));
  if (!rows.index.length) throw new Error('There are no faces in it.');
  return {
    ...rows,
    ...(pieces.some((piece) => piece.uv) && { uv }),
    ...(pieces.some((piece) => piece.colour) && { colour }),
  };
};

/** The corners of all pieces, one piece after another. */
interface Loose {
  readonly at: Float32Array;
  /** 0, 0, 0 where a corner came without one. */
  readonly normal: Float32Array;
  readonly uv: Float32Array;
  readonly colour: Uint8Array;
  readonly index: Uint32Array;
}

const gathered = (pieces: readonly Piece[], up: 'y' | 'z', scale: number): Loose => {
  const corners = pieces.reduce((sum, { at }) => sum + at.length / 3, 0);
  const at = new Float32Array(corners * 3);
  const normal = new Float32Array(corners * 3);
  const uv = new Float32Array(corners * 2);
  const colour = new Uint8Array(corners * 4).fill(255);
  const index = new Uint32Array(pieces.reduce((sum, { faces }) => sum + faces.length, 0));
  let [corner, face] = [0, 0];
  for (const piece of pieces) {
    at.set(standing(piece.at, up, scale), corner * 3);
    if (piece.normal) normal.set(standing(piece.normal, up, 1), corner * 3);
    if (piece.uv) uv.set(piece.uv, corner * 2);
    piece.colour?.forEach((v, i) => {
      // the colours as in a picture, but how solid it is as a plain number
      const c = i % 4 < 3 ? fromLight(v) : v;
      colour[corner * 4 + i] = Math.round(255 * Math.min(1, Math.max(0, c)));
    });
    piece.faces.forEach((c, i) => {
      index[face + i] = corner + c;
    });
    corner += piece.at.length / 3;
    face += piece.faces.length;
  }
  return { at, normal, uv, colour, index };
};

/** The same numbers in our axes, where z is up. The front of a glTF model, which is z, then looks along -y. */
const standing = (row: Float64Array | Float32Array, up: 'y' | 'z', scale: number): Float32Array => {
  const out = new Float32Array(row.length);
  for (let i = 0; i < row.length; i += 3) {
    const [x, y, z] = [row[i]! * scale, row[i + 1]! * scale, row[i + 2]! * scale];
    // 0 and -0 are one place
    out.set(
      (up === 'y' ? [x, -z, y] : [x, y, z]).map((v) => v || 0),
      i,
    );
  }
  return out;
};

/** A normal for each corner of each face, in bytes: the one it came with, or one made from the faces around it. */
const normalsOf = async ({ at, normal, index }: Loose, crease: number): Promise<Int8Array> => {
  await MeshoptTangents.ready;
  const has = (c: number): boolean =>
    normal[c * 3] !== 0 || normal[c * 3 + 1] !== 0 || normal[c * 3 + 2] !== 0;
  const made = index.every(has)
    ? normal
    : MeshoptTangents.generateNormals(index, at, 3, (crease * Math.PI) / 180);
  const out = new Int8Array(index.length * 4);
  index.forEach((c, i) => {
    const [row, from] = has(c) ? [normal, c * 3] : [made, i * 3];
    out.set(inBytes(row[from]!, row[from + 1]!, row[from + 2]!), i * 4);
  });
  return out;
};

/** Corners that are the same in everything become one, and faces that have come to nothing are left out. */
const joined = ({ at, uv, colour, index }: Loose, normal: Int8Array): Required<Rows> => {
  // all that one corner has, side by side, and the same bytes as the letters of a word
  const bytes = new ArrayBuffer(28);
  const where = new Float32Array(bytes, 0, 3);
  const facing = new Int8Array(bytes, 12, 4);
  const spot = new Float32Array(bytes, 16, 2);
  const tint = new Uint8Array(bytes, 24, 4);
  const letters = new Uint16Array(bytes);
  const known = new Map<string, number>();
  /** For each corner that stays, the first corner of a face that has it. */
  const first: number[] = [];
  const which = index.map((c, i) => {
    where.set(at.subarray(c * 3, c * 3 + 3));
    facing.set(normal.subarray(i * 4, i * 4 + 4));
    spot.set(uv.subarray(c * 2, c * 2 + 2));
    tint.set(colour.subarray(c * 4, c * 4 + 4));
    const word = String.fromCharCode(...letters);
    let found = known.get(word);
    if (found === undefined) {
      found = first.push(i) - 1;
      known.set(word, found);
    }
    return found;
  });

  const source = first.map((i) => index[i]!);
  const kept = pick(at, 3, source);
  const together = (a: number, b: number): boolean =>
    kept[a * 3] === kept[b * 3] && kept[a * 3 + 1] === kept[b * 3 + 1] && kept[a * 3 + 2] === kept[b * 3 + 2];
  const faces: number[] = [];
  for (let i = 0; i < which.length; i += 3) {
    const [a, b, c] = [which[i]!, which[i + 1]!, which[i + 2]!];
    if (!together(a, b) && !together(b, c) && !together(c, a)) faces.push(a, b, c);
  }
  return {
    at: kept,
    normal: pick(normal, 4, first),
    uv: pick(uv, 2, source),
    colour: pick(colour, 4, source),
    index: Uint32Array.from(faces),
  };
};

/** The entries of a row that are asked for, in that order. */
export const pick = <T extends Float32Array | Int8Array | Uint8Array>(
  row: T,
  each: number,
  which: ArrayLike<number>,
): T => {
  const out = new (row.constructor as new (size: number) => T)(which.length * each);
  for (let i = 0; i < out.length; i++) out[i] = row[which[Math.floor(i / each)]! * each + (i % each)]!;
  return out;
};

/**
 * A normal in bytes. Only its direction counts, so of several lengths the one is taken that points most truly. It is
 * then off by a third of what it would be, which shows on things that are smooth and shiny.
 */
export const inBytes = (x: number, y: number, z: number): readonly [number, number, number] => {
  const long = Math.hypot(x, y, z);
  // a face without any size faces no way at all
  if (!long) return [0, 0, 127];
  let best: readonly [number, number, number] = [0, 0, 127];
  let truest = -1;
  for (let size = 127; size >= 112; size--) {
    const [a, b, c] = [x, y, z].map((v) => Math.round((v / long) * size)) as [number, number, number];
    const same = (a * x + b * y + c * z) / Math.hypot(a, b, c);
    if (same > truest) [best, truest] = [[a, b, c], same];
  }
  return best;
};

/** A small ball that holds the corners of every row. The first row says where its middle is. */
export const ballOf = (rows: readonly Float32Array[]): { readonly middle: Vec3; readonly radius: number } => {
  let middle: Vec3 = [0, 0, 0];
  const farthest = (at: Float32Array): { readonly distance: number; readonly corner: Vec3 } => {
    let [distance, i] = [0, 0];
    for (let k = 0; k < at.length; k += 3) {
      const d = Math.hypot(at[k]! - middle[0], at[k + 1]! - middle[1], at[k + 2]! - middle[2]);
      if (d > distance) [distance, i] = [d, k];
    }
    return { distance, corner: [at[i]!, at[i + 1]!, at[i + 2]!] };
  };
  // it goes towards the corner that is farthest away, by a half, a third, a quarter and so on
  for (let step = 1; step < 300; step++) {
    const { corner } = farthest(rows[0]!);
    const go = (k: 0 | 1 | 2): number => middle[k] + (corner[k] - middle[k]) / step;
    middle = [go(0), go(1), go(2)];
  }
  // a hair larger, for the rounding on the chip
  return { middle, radius: Math.max(...rows.map((at) => farthest(at).distance)) * 1.000001 };
};
