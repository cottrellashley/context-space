/**
 * The outline of a drop that hangs from a ledge. It is not drawn by eye: it is the one shape in which the pull of the
 * water's surface holds up the weight of what hangs below, at every height. Laplace and Young found the rule, and here
 * it is followed from the lowest point upwards.
 */
import { ease } from '@hkp/engine';

export type Spot = readonly [x: number, y: number];

/** In metres, for water at 20 degrees. A drop much smaller than this is a ball, and a much larger one is a puddle. */
const CAPILLARY = 2.73e-3;
/** How round the lowest point is, as a radius in capillary lengths. All the rest follows from it: this one has a neck. */
const ROUND = 0.66;
/** How far above its neck it meets the ledge, in capillary lengths. */
const ABOVE = 0.08;

/** Up the right side from the lowest point, in capillary lengths: how far out it is, and how high. */
function climb(): Spot[] {
  const step = 0.01;
  // how the way out, the height and the slope change along the outline
  const along = ([r, z, slope]: readonly number[]): number[] => [
    Math.cos(slope!),
    Math.sin(slope!),
    2 / ROUND - z! - (r! < 1e-9 ? 1 / ROUND : Math.sin(slope!) / r!),
  ];
  const on = (at: readonly number[], by: readonly number[], much: number): number[] =>
    at.map((v, i) => v + by[i]! * much);
  let at = [0, 0, 0];
  let neck = Number.POSITIVE_INFINITY;
  const points: Spot[] = [[0, 0]];
  while (at[1]! < neck + ABOVE) {
    const a = along(at);
    const b = along(on(at, a, step / 2));
    const c = along(on(at, b, step / 2));
    const d = along(on(at, c, step));
    const next = at.map((v, i) => v + ((a[i]! + 2 * b[i]! + 2 * c[i]! + d[i]!) * step) / 6);
    // it is upright twice: at its widest, and then at its neck
    if (at[2]! > Math.PI / 2 && next[2]! <= Math.PI / 2) neck = at[1]!;
    at = next;
    points.push([at[0]!, at[1]!]);
  }
  return points;
}

const climbed = climb();
const tall = climbed.at(-1)![1];

/** How tall it is, in metres. */
export const HEIGHT = tall * CAPILLARY;
/** The ledge, and the lowest point. */
export const [TOP, FOOT] = [-0.5, 0.5];

/** The right side in the units of the drawing, from the lowest point up to the ledge. */
export const SIDE: readonly Spot[] = climbed.map(([r, z]) => [r / tall, FOOT - z / tall]);

/** How far it reaches to each side at a height. */
export function halfAt(y: number): number {
  let [low, high] = [0, SIDE.length - 1];
  if (y >= FOOT || y <= TOP) return y >= FOOT ? 0 : SIDE[high]![0];
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (SIDE[middle]![1] > y) low = middle;
    else high = middle;
  }
  const [a, b] = [SIDE[low]!, SIDE[high]!];
  return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
}

/** How far within the outline the cut runs, and how high it crosses over from one side to the other. See `cut.ts`. */
export const [SKIN, ACROSS] = [0.036, -0.41];
/** The middle of the round part. */
export const MIDDLE = 0.17;
/** How far from the upper corners of the cut they still count as round. */
const ROUNDED = 0.16;

/** How far a place is within the cut, near enough. Outside it is less than nothing. */
export function depth(x: number, y: number): number {
  if (y > MIDDLE) {
    // below its middle the drop is as good as a ball, a little flattened
    const round = halfAt(MIDDLE);
    return round - SKIN - Math.hypot(x, ((y - MIDDLE) * round) / (FOOT - MIDDLE));
  }
  const lean = (halfAt(y + 0.004) - halfAt(y - 0.004)) / 0.008;
  const side = (halfAt(y) - SKIN - Math.abs(x)) / Math.hypot(1, lean);
  const top = y - ACROSS;
  // the smaller of the two, but with the corner between them rounded
  const near = Math.abs(side - top);
  return Math.min(side, top) - ease(1 - near / ROUNDED) * ROUNDED * 0.25;
}
