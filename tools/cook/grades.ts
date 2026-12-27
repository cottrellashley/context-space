/**
 * Makes coarser and coarser grades of a model, each with about half the faces of the one before.
 *
 * meshoptimizer takes away the faces that are missed least. Each grade is made from the one before, so that little
 * changes from one to the next. The corners that stay may move to where they fit best, so every grade has rows of its
 * own. A file is then about twice as large as its finest grade. If the grades shared their corners it would be a third
 * smaller, and they would look clearly worse.
 */
import type { MeshToWrite } from '@hkp/contract';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { differenceFrom } from './distance.ts';
import { ballOf, inBytes, pick, type Rows } from './whole.ts';

/** A grade with no more faces than this is the last. The next would have half as many. */
const FEW = 150;
/** A grade that keeps more than this part of the faces is not worth having. The simplifier has come to its end. */
const STUCK = 0.75;
/** No grade is off by more than this part of the radius. Where that is a pixel, the whole model is only eight wide. */
const FARTHEST = 1 / 4;

/**
 * What the simplifier takes a change for, beside a move of the surface: how much a normal, a colour or a place in the
 * picture has changed, times the size of the spot where it has. These gave the truest pictures of the models they were
 * tried on.
 */
const WEIGHT = { normal: 0.15, uv: 1, colour: 0.3 };

export const gradesOf = async (whole: Rows): Promise<MeshToWrite['grades']> => {
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  const difference = differenceFrom(whole);
  const weights = weightsOf(whole);
  const { radius } = ballOf([whole.at]);

  let last = ordered(soften(whole));
  let error = 0;
  const grades = [{ error, ...harden(last, whole) }];
  while (last.index.length > FEW * 3) {
    const [at, more, index] = [last.at.slice(), last.more.slice(), last.index.slice()];
    const [left, says] = MeshoptSimplifier.simplifyWithUpdate(
      index,
      at,
      3,
      more,
      weights.length,
      weights,
      null,
      Math.floor(index.length / 6) * 3,
      radius * FARTHEST,
      // small loose parts may go, and corners may join where the normal or the picture jumps
      ['ErrorAbsolute', 'Prune', 'Permissive'],
    );
    if (!left || left > index.length * STUCK) break;
    last = ordered({ at, more, index: index.slice(0, left) });
    // what the simplifier says is an estimate that takes in the normals and the colours, so the larger one counts
    error = difference(last, Math.max(error, says));
    grades.push({ error, ...harden(last, whole) });
  }
  return grades;
};

/** A mesh as the simplifier wants it. `more` is all that a corner has beside its place: normal, uv and colour. */
interface Soft {
  readonly at: Float32Array;
  readonly more: Float32Array;
  readonly index: Uint32Array;
}

const soften = ({ at, normal, uv, colour, index }: Rows): Soft => {
  const more: number[] = [];
  for (let i = 0; i < at.length / 3; i++) {
    const [x, y, z] = [normal[i * 4]!, normal[i * 4 + 1]!, normal[i * 4 + 2]!];
    const long = Math.hypot(x, y, z);
    more.push(x / long, y / long, z / long);
    if (uv) more.push(uv[i * 2]!, uv[i * 2 + 1]!);
    if (colour) for (let k = 0; k < 4; k++) more.push(colour[i * 4 + k]! / 255);
  }
  return { at, more: Float32Array.from(more), index: Uint32Array.from(index) };
};

/** The other way round. The rows of `like` say what the corners have. */
const harden = ({ at, more, index }: Soft, like: Rows): Rows => {
  const count = at.length / 3;
  const each = more.length / count;
  const row = (from: number, parts: number): Float32Array =>
    Float32Array.from(
      { length: count * parts },
      (_, i) => more[Math.floor(i / parts) * each + from + (i % parts)]!,
    );
  const normal = new Int8Array(count * 4);
  for (let i = 0; i < count; i++) {
    normal.set(inBytes(more[i * each]!, more[i * each + 1]!, more[i * each + 2]!), i * 4);
  }
  return {
    at,
    normal,
    ...(like.uv && { uv: row(3, 2) }),
    // colours may have gone a little beyond their ends
    ...(like.colour && { colour: new Uint8Array(Uint8ClampedArray.from(row(each - 4, 4), (v) => v * 255)) }),
    index: count > 65_536 ? index : Uint16Array.from(index),
  };
};

/** Puts the faces in the order that suits the chip, and the corners in the order in which the faces come to them. */
const ordered = ({ at, more, index }: Soft): Soft => {
  const inOrder = index.slice();
  const [places, count] = MeshoptEncoder.reorderMesh(inOrder, true, false);
  const from = new Uint32Array(count);
  places.forEach((place, corner) => {
    // a corner that no face uses has no place
    if (place < count) from[place] = corner;
  });
  return { at: pick(at, 3, from), more: pick(more, more.length / (at.length / 3), from), index: inOrder };
};

/** One weight for each number of `more`. */
const weightsOf = ({ at, uv, colour, index }: Rows): number[] => {
  const weights = [WEIGHT.normal, WEIGHT.normal, WEIGHT.normal];
  if (uv) {
    // a picture counts by how far it shifts on the surface, and so by how large it is laid out there
    const large = Math.sqrt(areaOf(at, 3, index) / areaOf(uv, 2, index)) / MeshoptSimplifier.getScale(at, 3);
    const weight = WEIGHT.uv * Math.min(large, 100);
    weights.push(weight, weight);
  }
  if (colour) weights.push(...Array<number>(4).fill(WEIGHT.colour));
  return weights;
};

/** How large all faces are together, in space or in the picture. */
const areaOf = (row: Float32Array, each: 2 | 3, index: ArrayLike<number>): number => {
  let sum = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * each, index[i + 1]! * each, index[i + 2]! * each];
    const side = (to: number, k: number): number => (k < each ? row[to + k]! - row[a + k]! : 0);
    const part = (k: number, l: number): number => side(b, k) * side(c, l) - side(b, l) * side(c, k);
    sum += Math.hypot(part(0, 1), part(1, 2), part(2, 0)) / 2;
  }
  return sum;
};
