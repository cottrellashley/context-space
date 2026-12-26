import { mix, type Pen, type View } from '@hkp/engine';
import { nth, past, slow } from '../_shared/coming.ts';
import { type Dot, disc, solid } from '../_shared/marks.ts';

/** The length of a bond. */
const BOND = 0.24;

type Element = 'carbon' | 'nitrogen' | 'oxygen';
/**
 * The atoms, in the order in which they come. A bond is 1 long here, and y goes up. First the ring of six, then what
 * hangs from it, and then the ring of five. The ten hydrogens are left out, as chemists leave them out.
 */
const ATOMS: readonly (readonly [Element, x: number, y: number])[] = [
  ['carbon', 0, 1],
  ['carbon', 0.866, 0.5],
  ['carbon', 0.866, -0.5],
  ['nitrogen', 0, -1],
  ['carbon', -0.866, -0.5],
  ['nitrogen', -0.866, 0.5],
  ['oxygen', 0, 2.02],
  ['oxygen', -1.75, -1],
  ['carbon', -1.75, 1],
  ['carbon', 0, -2.02],
  ['nitrogen', 1.817, 0.809],
  ['carbon', 2.405, 0],
  ['nitrogen', 1.817, -0.809],
  ['carbon', 2.13, 1.77],
];
/** Which atoms are bound to which, by their places in the list above, and how many times. */
const BONDS: readonly (readonly [number, number, 1 | 2])[] = [
  [0, 1, 1],
  [1, 2, 2],
  [2, 3, 1],
  [3, 4, 1],
  [4, 5, 1],
  [5, 0, 1],
  [0, 6, 2],
  [4, 7, 2],
  [5, 8, 1],
  [3, 9, 1],
  [1, 10, 1],
  [10, 11, 1],
  [11, 12, 2],
  [12, 2, 1],
  [10, 13, 1],
];

/** One atom after another, and each bond as soon as it has an atom at both ends. */
export function draw(pen: Pen, { seconds, presence }: View): void {
  const grown = ATOMS.map((_, i) => past(nth(presence, i, ATOMS.length, 5)));
  const places = ATOMS.map(([, x, y], i): Dot => {
    // the atoms of a molecule are never still
    const [dx, dy] = [0.045 * Math.sin(seconds * 2.3 + i * 1.9), 0.045 * Math.cos(seconds * 2 + i * 2.7)];
    return [(x - 0.33 + dx) * BOND, (dy - y) * BOND];
  });
  const turn = -0.24 + 0.06 * Math.sin(seconds * 0.6) - 0.8 * (1 - slow(presence));
  pen.at({ x: 0, y: 0, size: 1, turn }, () => {
    for (const [from, to, times] of BONDS) {
      const reach = Math.min(1, grown[from]!, grown[to]!);
      if (reach > 0) bond(pen, places[from]!, places[to]!, times, reach);
    }
    ATOMS.forEach(([element], i) => {
      if (grown[i]! > 0) atom(pen, element, places[i]!, grown[i]!);
    });
  });
}

/** One line, or two lines side by side. */
function bond(pen: Pen, [x0, y0]: Dot, [x1, y1]: Dot, times: 1 | 2, reach: number): void {
  const [x, y] = [mix(x0, x1, reach), mix(y0, y1, reach)];
  const length = Math.hypot(x1 - x0, y1 - y0);
  const [aside, down] = [(y1 - y0) / length, (x0 - x1) / length];
  pen.ink(
    (to) => {
      for (const d of times === 2 ? [-0.1 * BOND, 0.1 * BOND] : [0]) {
        to.moveTo(x0 + aside * d, y0 + down * d);
        to.lineTo(x + aside * d, y + down * d);
      }
    },
    { weight: 0.95 },
  );
}

function atom(pen: Pen, element: Element, [x, y]: Dot, grown: number): void {
  const radius = (element === 'carbon' ? 0.34 : 0.37) * BOND * grown;
  const ball = disc(x, y, radius);
  if (element === 'carbon') {
    pen.fill(ball);
    pen.clear(disc(x - 0.32 * radius, y - 0.34 * radius, 0.24 * radius));
  } else {
    solid(pen, ball, element === 'oxygen' ? 'warm' : 'matter', 0);
    pen.ink(ball, { weight: 0.95 });
  }
}
