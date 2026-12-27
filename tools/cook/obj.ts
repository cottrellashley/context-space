/**
 * Reads models in OBJ, with the colours of the `.mtl` file that they name.
 *
 * OBJ says little about itself. It is taken here the way most programs mean it: colours are as in a picture (sRGB), and
 * 0, 0 of a picture is its bottom left. It has no unit either, so whoever runs the tool has to know it.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { type Model, type Piece, severalPictures, toLight } from './model.ts';

export const readObj = (path: string): Model => {
  const [at, tint, uv, normal]: [number[], number[], number[], number[]] = [[], [], [], []];
  const notes = new Set<string>();
  /** The faces of each material, as three numbers for each corner: its place, its spot in the picture, its normal. */
  const parts = new Map<string, number[]>();
  const paints = new Map<string, Paint>();
  let part: number[] | undefined;

  // a line that ends with a backslash goes on in the next one
  for (const line of readFileSync(path, 'utf8')
    .replaceAll(/\\\r?\n/g, ' ')
    .split('\n')) {
    const [word, ...rest] = line.trim().split(/\s+/);
    if (word === 'v') {
      const [x, y, z, r, g, b] = rest.map(Number);
      at.push(x!, y!, z!);
      if (b !== undefined) {
        // the colours begin at the first corner that has one
        while (tint.length < at.length - 3) tint.push(1);
        tint.push(toLight(r!), toLight(g!), toLight(b));
      } else if (tint.length) tint.push(1, 1, 1);
    } else if (word === 'vt') {
      uv.push(Number(rest[0]), 1 - Number(rest[1] ?? 0));
    } else if (word === 'vn') {
      normal.push(Number(rest[0]), Number(rest[1]), Number(rest[2]));
    } else if (word === 'f') {
      if (!part) {
        part = [];
        parts.set('', part);
      }
      const corners = rest.map((corner) => {
        const [v, t, n] = corner.split('/');
        return [placeIn(v, at.length / 3), placeIn(t, uv.length / 2), placeIn(n, normal.length / 3)] as const;
      });
      for (const i of cut(corners.map(([v]) => v * 3).map((v) => [at[v]!, at[v + 1]!, at[v + 2]!]))) {
        part.push(...corners[i]!);
      }
    } else if (word === 'usemtl') {
      const name = rest.join(' ');
      part = parts.get(name) ?? [];
      parts.set(name, part);
    } else if (word === 'mtllib') {
      const whole = join(dirname(path), rest.join(' '));
      for (const file of existsSync(whole) ? [whole] : rest.map((name) => join(dirname(path), name))) {
        if (existsSync(file)) readPaints(file, paints);
        else notes.add(`Its colours are missing, because the file ${file} is not there.`);
      }
    } else if (word === 'l' || word === 'p') {
      notes.add('Its points and lines were left out. Only faces are kept.');
    }
  }

  const pieces: Piece[] = [];
  const pictures = new Set<string>();
  for (const [name, corners] of parts) {
    if (!corners.length) continue;
    const paint = paints.get(name);
    if (paint?.picture) pictures.add(paint.picture);
    pieces.push(pieceOf(corners, { at, tint, uv, normal }, paint));
  }
  if (pictures.size > 1) notes.add(severalPictures(pictures.size));
  return { pieces, notes: [...notes] };
};

/** The rows of numbers of the whole file, that the faces point into. */
interface Rows {
  readonly at: readonly number[];
  readonly tint: readonly number[];
  readonly uv: readonly number[];
  readonly normal: readonly number[];
}

/** Every corner of every face gets numbers of its own. Those that turn out the same are joined later. */
const pieceOf = (corners: readonly number[], rows: Rows, paint: Paint | undefined): Piece => {
  const count = corners.length / 3;
  /** So many numbers for each corner, from the row that its `which`-th number points into. */
  const pick = (row: readonly number[], each: number, which: number): Float64Array =>
    Float64Array.from({ length: count * each }, (_, i) => {
      const from = corners[Math.floor(i / each) * 3 + which]!;
      return from < 0 ? 0 : (row[from * each + (i % each)] ?? 0);
    });
  const has = (which: number) => corners.some((v, i) => i % 3 === which && v >= 0);
  const plain = !rows.tint.length && (!paint || paint.colour.every((v) => v === 1));
  const tint = rows.tint.length ? pick(rows.tint, 3, 0) : undefined;
  return {
    at: pick(rows.at, 3, 0),
    faces: Uint32Array.from({ length: count }, (_, i) => i),
    ...(has(1) && { uv: Float32Array.from(pick(rows.uv, 2, 1)) }),
    ...(has(2) && { normal: Float32Array.from(pick(rows.normal, 3, 2)) }),
    ...(!plain && {
      colour: Float32Array.from({ length: count * 4 }, (_, i) => {
        const k = i % 4;
        const own = tint && k < 3 ? tint[((i - k) / 4) * 3 + k]! : 1;
        return own * (paint?.colour[k] ?? 1);
      }),
    }),
  };
};

/** Numbers in a face count from 1, or back from the last one so far. Here they count from 0, and -1 stands for none. */
const placeIn = (text: string | undefined, count: number): number => {
  const i = Number(text || 0);
  return i > 0 ? i - 1 : i < 0 ? count + i : -1;
};

/**
 * Cuts a face with many corners into triangles, and gives three places in its row of corners for each. The face may
 * bend inwards, and need not be quite flat.
 */
export const cut = (points: readonly (readonly number[])[]): readonly number[] => {
  const n = points.length;
  if (n < 4) return n === 3 ? [0, 1, 2] : [];
  // the way it faces (Newell), and then the two axes that show most of it
  const facing = [0, 1, 2].map((k) => {
    const [a, b] = [(k + 1) % 3, (k + 2) % 3];
    return points.reduce((sum, p, i) => {
      const next = points[(i + 1) % n]!;
      return sum + (p[a]! - next[a]!) * (p[b]! + next[b]!);
    }, 0);
  });
  const most = facing.map(Math.abs).indexOf(Math.max(...facing.map(Math.abs)));
  const [a, b, way] = [(most + 1) % 3, (most + 2) % 3, facing[most]! < 0 ? -1 : 1];
  /** Twice the size of a triangle, and less than 0 if it goes the wrong way round. */
  const size = (i: number, j: number, k: number): number => {
    const [p, q, r] = [points[i]!, points[j]!, points[k]!];
    return way * ((q[a]! - p[a]!) * (r[b]! - p[b]!) - (q[b]! - p[b]!) * (r[a]! - p[a]!));
  };
  const apart = (i: number, j: number): number =>
    (points[i]![a]! - points[j]![a]!) ** 2 + (points[i]![b]! - points[j]![b]!) ** 2;

  const left = points.map((_, i) => i);
  const out: number[] = [];
  while (left.length > 3) {
    // cut off the corner that makes the fullest triangle, and has no other corner in it
    let [best, fullest] = [0, 0];
    left.forEach((j, at) => {
      const [i, k] = [left.at(at - 1)!, left[(at + 1) % left.length]!];
      const full = size(i, j, k) / (apart(i, j) + apart(j, k) + apart(k, i));
      if (!(full > fullest)) return;
      const within = left.some(
        (p) =>
          size(i, j, p) >= 0 &&
          size(j, k, p) >= 0 &&
          size(k, i, p) >= 0 &&
          apart(p, i) > 0 &&
          apart(p, j) > 0 &&
          apart(p, k) > 0,
      );
      if (!within) [best, fullest] = [at, full];
    });
    out.push(left.at(best - 1)!, left[best]!, left[(best + 1) % left.length]!);
    left.splice(best, 1);
  }
  return [...out, ...left];
};

// ---- colours

interface Paint {
  /** Red, green, blue and how solid it is, in linear light. */
  colour: number[];
  picture?: string;
}

const readPaints = (path: string, paints: Map<string, Paint>): void => {
  let paint: Paint = { colour: [1, 1, 1, 1] };
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const [word, ...rest] = line.trim().split(/\s+/);
    const first = Number(rest[0]);
    if (word === 'newmtl') {
      paint = { colour: [1, 1, 1, 1] };
      paints.set(rest.join(' '), paint);
    } else if (word === 'Kd' && !Number.isNaN(first)) {
      // one number alone stands for all three
      for (let k = 0; k < 3; k++) paint.colour[k] = toLight(Number(rest[k] ?? first));
    } else if (word === 'd' && !Number.isNaN(first)) paint.colour[3] = first;
    else if (word === 'Tr' && !Number.isNaN(first)) paint.colour[3] = 1 - first;
    else if (word === 'map_Kd') paint.picture = rest.join(' ');
  }
};
