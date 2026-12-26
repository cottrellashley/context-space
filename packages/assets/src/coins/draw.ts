import { clamp, ease, type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { about, bounce, nth, past } from '../_shared/coming.ts';
import { solid } from '../_shared/marks.ts';

/** Coins that are worth the same, one on another. */
interface Pile {
  /** The middle of the upper face of the lowest coin. */
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly many: number;
  /** From one coin to the next, and how far aside they may lie, because nobody piles them quite straight. */
  readonly step: number;
  readonly aside: number;
  /** What is stamped on them, and how far the one on the top is turned. */
  readonly worth: string;
  readonly turn: number;
}

/** A coin where it comes to lie. Only the one on the top of a pile shows its face. */
interface Coin {
  readonly x: number;
  readonly y: number;
  readonly pile: Pile;
  readonly top: boolean;
}

const coinsOf = (pile: Pile): Coin[] =>
  Array.from({ length: pile.many }, (_, i) => ({
    x: pile.x + pile.aside * Math.sin(i * 2.4),
    y: pile.y - i * pile.step,
    pile,
    top: i === pile.many - 1,
  }));

const TALL = coinsOf({
  x: -0.24,
  y: 0.33,
  radius: 0.27,
  many: 7,
  step: 0.098,
  aside: 0.012,
  worth: '2',
  turn: -0.2,
});
const LOW = coinsOf({
  x: 0.27,
  y: 0.3,
  radius: 0.25,
  many: 3,
  step: 0.082,
  aside: 0,
  worth: '1',
  turn: 0.35,
});
/** They fall in this order. The low pile stands behind the tall one, so it is drawn first. */
const order = (i: number): number => (i < LOW.length ? TALL.length + i : i - LOW.length);

const THICK = 0.075;
/** How round a coin looks from here: its depth as a share of its width. */
const DEPTH = 0.36;
/** How many beads there are round the edge of a face. */
const BEADS = 44;

export function draw(pen: Pen, { px, presence }: View): void {
  const near = ease(px, 200, 300);
  const coins = [...LOW, ...TALL];
  coins.forEach((coin, i) => {
    const fallen = nth(presence, order(i), coins.length);
    if (fallen <= 0) return;
    pen.at({ x: 0, y: -0.45 * (1 - bounce(fallen)), size: 1 }, () =>
      about(pen, coin.x, coin.y, past(clamp(fallen / 0.3)), () => drawCoin(pen, coin, near)),
    );
  });
}

function drawCoin(pen: Pen, { x, y, pile, top }: Coin, near: number): void {
  const { radius } = pile;
  const deep = radius * DEPTH;
  const rim: Trace = (to) => {
    to.moveTo(x - radius, y);
    to.lineTo(x - radius, y + THICK);
    to.ellipse(x, y + THICK, radius, deep, 0, TAU / 2, 0, true);
    to.lineTo(x + radius, y);
    to.closePath();
  };
  const face: Trace = (to) => to.ellipse(x, y, radius, deep, 0, 0, TAU);
  solid(pen, rim, 'mind', 0);
  pen.hatch(rim, { angle: TAU / 4, gap: 0.03, weight: 0.5, strength: 0.85, ink: 'mind' });
  pen.ink(rim, { weight: 0.95, ink: 'mind' });
  solid(pen, face, top ? 'mind' : undefined, 0.012);
  pen.ink(face, { weight: 0.95, ink: 'mind' });
  if (top) {
    pen.ink((to) => to.ellipse(x, y, radius * 0.78, deep * 0.76, 0, 0, TAU), { weight: 0.6, ink: 'mind' });
    if (near > 0) pen.at({ x, y, size: 1 }, () => stamp(pen, pile, near));
  }
}

/** What is stamped on a face: beads round the edge, and in the middle what the coin is worth. */
function stamp(pen: Pen, { radius, worth, turn }: Pile, near: number): void {
  const beads = Array.from({ length: BEADS }, (_, i) => {
    const angle = (i / BEADS) * TAU;
    return [0.885 * radius * Math.cos(angle), 0.875 * radius * DEPTH * Math.sin(angle)];
  });
  pen.dots(beads.flat(), 0.0042 * near, 'mind');
  // the figure lies on its back with the coin
  pen.stretch(1, DEPTH, () =>
    pen.at({ x: 0, y: 0, size: near, turn }, () =>
      pen.letters(worth, 0, 0.01, { size: 1.15 * radius, face: 'display', ink: 'mind' }),
    ),
  );
}
