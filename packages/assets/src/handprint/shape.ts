/** A left hand with its palm on the wall. */
import { type Dot, pairs } from '../_shared/marks.ts';

interface Finger {
  /** Where it leaves the palm, and where the round end of it begins. */
  readonly from: Dot;
  readonly to: Dot;
  /** Half its width. */
  readonly half: number;
}

/** From the little finger to the first. */
const FINGERS: readonly Finger[] = [
  { from: [-0.146, 0.019], to: [-0.221, -0.188], half: 0.034 },
  { from: [-0.066, -0.019], to: [-0.089, -0.338], half: 0.036 },
  { from: [0.017, -0.028], to: [0.024, -0.385], half: 0.037 },
  { from: [0.094, -0.005], to: [0.133, -0.31], half: 0.035 },
];
const THUMB: Finger = { from: [0.152, 0.158], to: [0.294, -0.013], half: 0.039 };

/**
 * One side of a finger from the palm up: how far along it, and how wide it is there. It is a little wider at its two
 * joints than between them.
 */
const SIDE = pairs([0.16, 0.99, 0.42, 1.02, 0.57, 0.95, 0.73, 0.98, 0.9, 0.95]);
/** The end of it, counted from where it begins to be round. */
const TIP = pairs([0.45, 0.8, 0.84, 0.44, 1, 0]);
/** A thumb has one joint less, and a broader end. */
const THUMB_SIDE = pairs([0.42, 0.98, 0.58, 1.02, 0.78, 0.97, 0.93, 1]);

/** All round a finger, from one side of the palm over its end to the other side. */
function round({ from: [x, y], to: [toX, toY], half }: Finger, side: readonly Dot[]): Dot[] {
  const long = Math.hypot(toX - x, toY - y);
  const [ux, uy] = [(toX - x) / long, (toY - y) / long];
  const at = (far: number, out: number): Dot => [x + ux * far - uy * out, y + uy * far + ux * out];
  const oneSide = (way: 1 | -1): Dot[] => [
    ...side.map(([u, w]) => at(u * long, way * w * half)),
    ...TIP.map(([u, w]) => at(long + u * half, way * w * half)),
  ];
  return [...oneSide(-1), ...oneSide(1).slice(0, -1).reverse()];
}

/** Where the skin between two fingers is. */
const WEBS = pairs([-0.1085, 0.012, -0.0245, -0.014, 0.0565, -0.007]);

/** Up the arm and the side of the little finger, round every finger, and down by the thumb. */
export const HAND: readonly Dot[] = [
  ...pairs([
    -0.112, 0.7, -0.1, 0.56, -0.093, 0.46, -0.098, 0.395, -0.116, 0.32, -0.142, 0.235, -0.159, 0.15, -0.166,
    0.075,
  ]),
  ...FINGERS.flatMap((finger, i) => [...round(finger, SIDE), ...(WEBS[i] ? [WEBS[i]] : [])]),
  ...pairs([0.142, 0.055, 0.154, 0.083, 0.178, 0.068]),
  ...round(THUMB, THUMB_SIDE),
  ...pairs([0.196, 0.2, 0.139, 0.266, 0.108, 0.335, 0.098, 0.4, 0.098, 0.46, 0.106, 0.56, 0.118, 0.7]),
];

/** Below this the arm is off the wall. */
export const WRIST = 0.425;
