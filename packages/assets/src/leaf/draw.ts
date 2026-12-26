import { ease, type Pen, type Sheet, type View } from '@hkp/engine';
import { about, slow } from '../_shared/coming.ts';
import { type Dot, flow, solid } from '../_shared/marks.ts';

/** Where it hangs from its twig. */
const TWIG: Dot = [-0.4, 0.52];

/** A place on the rib, u of the way from the stalk to the tip. */
const rib = (u: number): Dot => [-0.3 + 0.62 * u + 0.1 * Math.sin(u * Math.PI), 0.4 - 0.88 * u];

type Side = 1 | -1;
const LIGHT: Side = 1;
const SHADE: Side = -1;

/** A place on the edge, straight out from the rib. */
function edge(u: number, side: Side): Dot {
  const [x, y] = rib(u);
  const [ax, ay] = rib(Math.max(0, u - 0.01));
  const [bx, by] = rib(Math.min(1, u + 0.01));
  const wide = (0.275 * Math.sin(Math.PI * u ** 0.72) ** 0.86) / Math.hypot(bx - ax, by - ay);
  return [x + side * (by - ay) * wide, y - side * (bx - ax) * wide];
}

interface Vein {
  readonly from: Dot;
  readonly bend: Dot;
  readonly to: Dot;
}

/** A vein leaves the rib at u, and bends towards the tip on its way out. */
function vein(u: number, side: Side): Vein {
  const [from, along, to] = [rib(u), rib(u + 0.154), edge(u + 0.154, side)];
  const bend: Dot = [
    (from[0] + to[0]) / 2 + (along[0] - from[0]) * 0.1,
    (from[1] + to[1]) / 2 + (along[1] - from[1]) * 0.02,
  ];
  return { from, bend, to };
}

/** They leave the rib at even distances, and every third is a stout one. The others are the tone of the shaded side. */
const PLACES = Array.from({ length: 22 }, (_, i) => 0.0327 + 0.0373 * i);
const STOUT = PLACES.filter((_, i) => i % 3 === 1 && i < 20).flatMap((u) => [vein(u, LIGHT), vein(u, SHADE)]);
const FINE = PLACES.filter((_, i) => i % 3 !== 1).map((u) => vein(u, SHADE));

const RIB = Array.from({ length: 13 }, (_, i) => rib(i / 12));
/** The blade widens quickly at first, so there are more points near the stalk. */
const EDGES = [LIGHT, SHADE].map((side) => Array.from({ length: 25 }, (_, i) => edge((i / 24) ** 2, side)));

function veins(to: Sheet, all: readonly Vein[]): void {
  for (const { from, bend, to: end } of all) {
    to.moveTo(...from);
    to.quadraticCurveTo(...bend, ...end);
  }
}

function blade(pen: Pen, px: number): void {
  const outline = (to: Sheet): void => {
    for (const points of EDGES) flow(to, points);
  };
  solid(pen, outline, 'life');
  pen.ink((to) => veins(to, FINE), { weight: 0.45, strength: 0.85 * ease(px, 30, 60) });
  pen.ink((to) => veins(to, STOUT), { weight: 0.72 });
  pen.ink(outline, { weight: 1.05 });
  pen.ink((to) => flow(to, [TWIG, ...RIB]), { weight: 1.3 });
}

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const wind = 0.03 * Math.sin(0.9 * seconds) + 0.012 * Math.sin(2.3 * seconds);
  // it grows from its twig, and straightens as it does
  const grown = slow(presence);
  about(pen, ...TWIG, grown, () => blade(pen, px), wind - 0.7 * (1 - grown));
}
