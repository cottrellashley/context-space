import { mix, type Sheet } from '@hkp/engine';
import { limb } from '../_shared/limb.ts';
import type { Dot } from '../_shared/marks.ts';
import type { Leg } from './shape.ts';

/** Where the pieces of a foot begin and end, from the knee to the claws. The first is as long as the others are. */
const FOOT = [0.52, 0.74, 0.82, 0.89, 0.95, 1];
const THIGH = [0, 0.15, 0.3, 0.45, 0.6, 0.8, 1];
/** So many beads follow the long first piece of a feeler. */
const BEADS = 11;

const on = ([ax, ay]: Dot, [bx, by]: Dot, u: number): Dot => [mix(ax, bx, u), mix(ay, by, u)];

/** A row of pieces along a line, each as thick where it begins and where it ends as it is told to be. */
function row(
  to: Sheet,
  a: Dot,
  b: Dot,
  ends: readonly number[],
  thick: (u: number, end: boolean) => number,
): void {
  for (let i = 1; i < ends.length; i++) {
    const [u, v] = [ends[i - 1]!, ends[i]!];
    limb(on(a, b, u), on(a, b, v), thick(u, false), thick(v, true))(to);
  }
}

/** A stout thigh, a shin, and a foot of five small pieces. From further off, two straight lines that taper. */
export function leg(to: Sheet, [hip, knee, foot]: Leg, open: number): void {
  row(to, hip, knee, THIGH, (u) => mix(0.007, 0.0055, u) + 0.0025 * open * Math.sin(Math.PI * u));
  const ankle = FOOT[0]!;
  const taper = (u: number): number => mix(0.0055, 0.002, u);
  limb(knee, on(knee, foot, ankle), 0.0055, mix(taper(ankle), 0.0046, open))(to);
  row(to, knee, foot, FOOT, (u, end) => mix(taper(u), end ? 0.0031 : 0.002, open));
}

/** The two claws at the end of a foot. */
export function claws(to: Sheet, [, knee, foot]: Leg, open: number): void {
  const lie = Math.atan2(foot[1] - knee[1], foot[0] - knee[0]);
  for (const side of [-1, 1]) {
    const reach = (long: number, turn: number): Dot => [
      foot[0] + long * open * Math.cos(lie + side * turn),
      foot[1] + long * open * Math.sin(lie + side * turn),
    ];
    to.moveTo(...foot);
    to.quadraticCurveTo(...reach(0.008, 0.9), ...reach(0.013, 0.45));
  }
}

/** One long piece, an elbow, and a row of beads that it smells with. */
export function feeler(to: Sheet, [root, elbow, tip]: Leg, open: number): void {
  limb(root, elbow, 0.003, mix(0.003, 0.0042, open))(to);
  const ends = Array.from({ length: BEADS + 1 }, (_, i) => i / BEADS);
  row(to, elbow, tip, ends, (u, end) => mix(0.003 + 0.001 * u, end ? 0.0044 + 0.001 * u : 0.0026, open));
}
