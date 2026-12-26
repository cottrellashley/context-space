/** Where the eight protons and the eight neutrons are. */
import { type Placement, TAU } from '@hkp/engine';
import type { Kind } from '../_shared/water/nucleon.ts';

/** How large one is drawn within the nucleus. It is a little too small, so that all sixteen can be seen. */
export const SIZE = 0.26;

/**
 * From the back to the front: where each is, and how far round it is turned. They are packed so that each shows as
 * much of itself as can be, with hardly two of a kind side by side. No two are turned the same way, so that they do not
 * look, or tremble, as if they were stamped, and each is turned so that hardly a quark in it lies behind another ball.
 */
export const CLUSTER = (
  [
    ['proton', 0.02, -0.182, 0.15],
    ['proton', -0.309, 0.146, 0.77],
    ['proton', -0.038, 0.353, 0.29],
    ['proton', 0.085, 0.03, 0.32],
    ['neutron', 0.23, 0.271, 0.97],
    ['proton', 0.352, -0.052, 0.69],
    ['neutron', -0.164, -0.096, 0.81],
    ['neutron', 0.21, -0.293, 0.37],
    ['proton', -0.061, -0.358, 0.48],
    ['neutron', -0.204, 0.289, 0.23],
    ['proton', -0.353, -0.026, 0.52],
    ['proton', 0.064, 0.206, 0.17],
    ['neutron', 0.33, 0.124, 0.4],
    ['neutron', 0.185, -0.117, 0.24],
    ['neutron', -0.214, -0.267, 0.06],
    ['neutron', -0.125, 0.077, 0.76],
  ] as const
).map(([kind, x, y, round]): { readonly kind: Kind; readonly at: Placement } => ({
  kind,
  at: { x, y, size: SIZE, turn: round * TAU },
}));
