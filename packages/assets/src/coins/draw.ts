import { clamp, type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { about, bounce, nth, past } from '../_shared/coming.ts';
import { solid } from '../_shared/marks.ts';

/** Where a coin comes to lie: the middle of its upper face, and how wide it is from there to its edge. */
interface Coin {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  /** The coin on the top of its pile shows its face. */
  readonly top: boolean;
}

/** A pile from the bottom up. No coin lies quite straight on the one below it. */
const pile = (x: number, y: number, radius: number, many: number, step: number, off: number): Coin[] =>
  Array.from({ length: many }, (_, i) => ({
    x: x + off * Math.sin(i * 2.4),
    y: y - i * step,
    radius,
    top: i === many - 1,
  }));

const TALL = pile(-0.24, 0.33, 0.27, 7, 0.098, 0.012);
const LOW = pile(0.27, 0.3, 0.25, 3, 0.082, 0);
/** They fall in this order. The low pile stands behind the tall one, so it is drawn first. */
const order = (i: number): number => (i < LOW.length ? TALL.length + i : i - LOW.length);

const THICK = 0.075;
/** How round a coin looks from here: its depth as a share of its width. */
const DEPTH = 0.36;

export function draw(pen: Pen, { presence }: View): void {
  const coins = [...LOW, ...TALL];
  coins.forEach((coin, i) => {
    const fallen = nth(presence, order(i), coins.length);
    if (fallen <= 0) return;
    pen.at({ x: 0, y: -0.45 * (1 - bounce(fallen)), size: 1 }, () =>
      about(pen, coin.x, coin.y, past(clamp(fallen / 0.3)), () => drawCoin(pen, coin)),
    );
  });
}

function drawCoin(pen: Pen, { x, y, radius, top }: Coin): void {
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
  }
}
