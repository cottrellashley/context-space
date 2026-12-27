/**
 * Two worlds that run into one another and melt.
 *
 * All of it was worked out beforehand: where the rock was, how hot it had become, and what its face looked like, for a row
 * of moments. The chip only finds the two moments round the hour, and draws what lies between them. A melted world is a
 * ball whose corners are moved in and out, and the arm that is torn from it is eight more. What has come loose is drawn as
 * the ways that it takes.
 */
import {
  form,
  type Mesh,
  type MomentText,
  moment,
  type Now,
  secondsBetween,
  type The,
  type Vec3,
} from '@hkp/contract';
import face from './face.wgsl?raw';
import { fallen } from './fall.ts';
import rock from './rock.wgsl?raw';
import spray from './spray.wgsl?raw';

/** How many moments were kept, and how many bits of rock whose ways are drawn. */
const MOMENTS = 66;
const BITS = 6000;
/** Directions each way for the Earth, and for the eight bodies that the smaller world becomes. */
const SIDES = [64, ...new Array<number>(8).fill(28)];
const TILES = SIDES.reduce((sum, n) => sum + n * n, 0);

/** Nine balls. Each is an octahedron whose sides are unfolded to a square, so that a corner has a number of its own. */
const balls = (): Mesh => {
  const at = new Float32Array(TILES * 3);
  const uv = new Float32Array(TILES * 2);
  const colour = new Uint8Array(TILES * 4);
  const faces: number[] = [];
  let first = 0;
  for (const [body, n] of SIDES.entries()) {
    for (let k = 0; k < n * n; k++) {
      const [i, j] = [k % n, Math.floor(k / n)];
      const [u, v] = [(i / (n - 1)) * 2 - 1, (j / (n - 1)) * 2 - 1];
      const z = 1 - Math.abs(u) - Math.abs(v);
      const [x, y] =
        z < 0 ? [(1 - Math.abs(v)) * (u >= 0 ? 1 : -1), (1 - Math.abs(u)) * (v >= 0 ? 1 : -1)] : [u, v];
      const long = Math.hypot(x, y, z);
      at.set([x / long, y / long, z / long], (first + k) * 3);
      uv.set([i / (n - 1), j / (n - 1)], (first + k) * 2);
      colour.set([body, 0, 0, 255], (first + k) * 4);
      if (i === n - 1 || j === n - 1) continue;
      const [a, b, c, d] = [first + k, first + k + 1, first + k + n, first + k + n + 1];
      // the fold of each quarter runs along its own diagonal
      if (i < (n - 1) / 2 === j < (n - 1) / 2) faces.push(a, b, c, b, d, c);
      else faces.push(a, b, d, a, d, c);
    }
    first += n * n;
  }
  return { at, normal: at, uv, colour, faces: Uint32Array.from(faces) };
};

/** When they touched, and where the smaller world was at hour 0 and how it moved, in radii of the Earth and hours. */
interface Fall {
  readonly touched: MomentText;
  readonly at: Vec3;
  readonly moved: Vec3;
}

/** Hours of the computation, which began a little before the two worlds touched. */
const hourOf = (now: Now, the: The): number =>
  the.numbers.touch! + secondsBetween(moment((the.record.body as Fall).touched), now.when) / 3600;

export default form({
  id: 'great-impact',
  about: 'Two worlds that run into one another, melt, and throw out the rock that a moon is made of.',
  draws: ['great-impact'],
  asks: {
    touch: { about: 'How long after the first kept moment the two worlds touch', unit: 'hours', usual: 1.12 },
    smaller: { about: 'How many of the kept bits of rock belong to the smaller world', usual: 0 },
    heavy: { about: 'How heavy both worlds are together', unit: 'Earths', usual: 1.02 },
  },
  gives: {
    hour: 'f32',
    smaller: 'f32',
    /** Before the first kept moment: how much farther off the smaller world still was. */
    off: 'vec3f',
  },
  state: (now, the) => {
    const hour = hourOf(now, the);
    const { at, moved } = the.record.body as Fall;
    return {
      hour,
      smaller: the.numbers.smaller!,
      off: hour < 0 ? fallen(at, moved, the.numbers.heavy!, hour) : [0, 0, 0],
    };
  },
  reach: 60,
  tempo: '0.1 hours',
  lists: {
    skin: { from: 'skin', of: 'u32', count: MOMENTS * TILES },
    bits: { from: 'bits', of: 'u32', count: MOMENTS * BITS * 2 },
    middles: { from: 'middles', of: 'vec4f', count: MOMENTS * 10 },
  },
  parts: [
    { draw: 'solid', shape: { make: balls }, shader: rock + face },
    // each loose bit stands for three, because far more was thrown out than could be computed
    { draw: 'strokes', on: { kept: BITS * 3, pieces: 8 }, shader: rock + spray },
  ],
});
