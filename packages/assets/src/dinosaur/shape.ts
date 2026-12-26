/** A brontosaurus on its way to the left. */
import { type Dot, pairs } from '../_shared/marks.ts';

/** From its nose over its back to the tip of its tail, and back under its belly to its chin. */
export const OUTLINE = pairs([
  // the head
  -0.905, -0.445, -0.885, -0.492, -0.815, -0.505, -0.755, -0.48,
  // the neck and the back, which is highest over the hips
  -0.7, -0.405, -0.6, -0.235, -0.47, -0.085, -0.33, -0.03, -0.16, -0.095, 0.05, -0.15, 0.24, -0.13, 0.4,
  -0.035,
  // the tail, which ends as thin as a whip
  0.56, 0.06, 0.76, 0.115, 0.98, 0.127, 1.18, 0.1, 1.36, 0.04, 1.18, 0.113, 0.98, 0.15, 0.76, 0.165, 0.58,
  0.15,
  // the belly
  0.44, 0.165, 0.3, 0.215, 0.08, 0.245, -0.14, 0.225, -0.31, 0.165,
  // up the throat to the chin
  -0.46, 0.06, -0.6, -0.095, -0.715, -0.3, -0.765, -0.405, -0.825, -0.425,
]);

/** Where it is in its own shade: the lower side of its neck, and all that is under it. */
export const THROAT = pairs([
  -0.74, -0.4, -0.68, -0.28, -0.61, -0.165, -0.53, -0.05, -0.43, 0.035, -0.33, 0.09, -0.33, 0.3, -0.9, 0.3,
  -0.9, -0.34,
]);
export const UNDERSIDE = pairs([
  -0.2, 0.12, 0.06, 0.145, 0.25, 0.125, 0.42, 0.08, 1.4, 0.115, 1.4, 0.4, -0.2, 0.4,
]);
export const FLANK = pairs([-0.14, -0.05, 0.06, -0.1, 0.24, -0.07, 0.16, 0, -0.04, 0.005]);

export interface Leg {
  /** The middle of its upper end, and how far down it reaches from there. */
  readonly x: number;
  readonly y: number;
  readonly long: number;
  /** Half its width at the top and above the foot. */
  readonly thigh: number;
  readonly ankle: number;
  /** How far the knee is behind the straight line down. Less than nothing is in front of it. */
  readonly knee: number;
  /** Where the lines of its front and of its back come out of the body. */
  readonly out: readonly [front: number, back: number];
}

/** On the side that is turned away: a front leg and a hind leg. */
export const FAR: readonly Leg[] = [
  { x: -0.13, y: 0.16, long: 0.31, thigh: 0.085, ankle: 0.048, knee: 0, out: [0.16, 0.16] },
  { x: 0.33, y: 0.1, long: 0.37, thigh: 0.105, ankle: 0.052, knee: -0.012, out: [0.1, 0.1] },
];
/** And the two on this side. Its hind legs were longer than its front ones. */
export const NEAR: readonly Leg[] = [
  { x: -0.255, y: 0.11, long: 0.39, thigh: 0.1, ankle: 0.054, knee: 0.004, out: [0.137, 0.17] },
  { x: 0.215, y: 0.06, long: 0.44, thigh: 0.135, ankle: 0.06, knee: -0.016, out: [0.1, 0.18] },
];

/** How far the foot is from where it hangs straight down: behind that, and above the ground. */
export type Step = readonly [behind: number, up: number];

/** The front of a leg from the foot up. */
export const front = ({ x, y, long, thigh, ankle, knee }: Leg, [behind, up]: Step): Dot[] => [
  [x - 1.12 * ankle + behind, y + long - up],
  [x - 1.02 * ankle + 0.93 * behind, y + 0.93 * long - 0.93 * up],
  [x - 0.92 * ankle + knee + 0.66 * behind, y + 0.66 * long - 0.66 * up],
  [x - 0.96 * thigh + knee + 0.3 * behind, y + 0.3 * long],
  [x - 0.8 * thigh, y],
];

/** The back of it from the top down. */
export const back = ({ x, y, long, thigh, ankle, knee }: Leg, [behind, up]: Step): Dot[] => [
  [x + thigh, y],
  [x + 0.94 * thigh + knee + 0.3 * behind, y + 0.3 * long],
  [x + 0.86 * ankle + knee + 0.62 * behind, y + 0.62 * long - 0.62 * up],
  [x + 0.8 * ankle + 0.9 * behind, y + 0.9 * long - 0.9 * up],
  [x + 0.86 * ankle + behind, y + long - up],
];
