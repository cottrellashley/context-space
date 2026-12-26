import { clamp, ease, mix, once, type Pen, seeded, TAU } from '@hkp/engine';
import { LEAN, OPEN } from '../_shared/round.ts';
import { type Going, Swarm } from '../_shared/swarm.ts';

const dust = once(
  () =>
    new Swarm({
      seed: 12,
      dust: 1100,
      trails: 210,
      stones: 46,
      between: [0.03, 0.7],
      inward: 0.55,
      open: OPEN,
      lean: LEAN,
    }),
);
const thrown = once(
  () =>
    new Swarm({
      seed: 29,
      dust: 620,
      trails: 150,
      stones: 40,
      between: [0.555, 0.7],
      inward: 0.2,
      open: OPEN,
      lean: LEAN,
    }),
);

/** The size of the young Earth as it gathers, as a share of what it is now. */
export const grown = (gathered: number): number => 0.95 * clamp((gathered - 0.03) / 0.97) ** 0.75;

/**
 * Dust and stones come into being along their rounds, one after another, and in the same way they fall in to what is growing in
 * the middle. `come` is how much of them there is, and `gathered` how far they have fallen in.
 */
export function drawDust(
  pen: Pen,
  side: 'behind' | 'before',
  come: number,
  gathered: number,
  seconds: number,
  radius: number,
): void {
  const falls = (turn: number): number => 0.06 + turn * 0.8;
  const going: Going = {
    seconds,
    much: (turn) => clamp((come - turn * 0.9) * 10) * (1 - clamp((gathered - falls(turn) - 0.1) * 30)),
    far: (far, turn) =>
      mix(far, Math.min(far, radius * 0.9), ease(gathered, falls(turn), falls(turn) + 0.11)),
  };
  dust().draw(pen, side, going);
}

/** Where in the disc the Earth was struck: at its left end, where the disc comes round from behind. */
const STRUCK = Math.PI - 0.3;

/** What was thrown off flies out from where the Earth was struck, and is drawn out into a ring as it goes round. */
export function drawThrown(
  pen: Pen,
  side: 'behind' | 'before',
  struck: number,
  ring: number,
  seconds: number,
): void {
  // it begins when the body that struck is nearly inside, and one piece follows another
  const flown = (turn: number): number => clamp((struck - 0.63 - turn * 0.17) / 0.2);
  const going: Going = {
    seconds: seconds * ease(struck, 0.7, 1),
    // each is small where it comes out, so the stream has a point to begin from
    much: (turn) => ease(flown(turn), 0, 0.3) * clamp((ring - turn * 0.9) * 10),
    far: (far, turn) => mix(0.36 + 0.1 * turn, far, 1 - (1 - flown(turn)) ** 2),
    angle: (angle, turn) => STRUCK - (STRUCK + TAU - angle) * ease(flown(turn)) ** 1.2,
  };
  thrown().draw(pen, side, going);
}

/** The strokes that stand out from the Earth where it is struck: matter flung away, nearest to furthest. */
const flung = once(() => {
  const chance = seeded(88);
  return Array.from({ length: 74 }, () => ({
    way: (chance() - 0.5) * 2.9,
    far: 0.1 + 0.32 * chance() ** 1.6,
    long: 0.25 + 0.6 * chance(),
    when: chance() * 0.3,
    wide: 0.6 + chance(),
  }));
});

export function drawFlung(pen: Pen, x: number, y: number, much: number): void {
  if (much <= 0 || much >= 1) return;
  const out = Math.atan2(y, x);
  pen.fill((to) => {
    for (const { way, far, long, when, wide } of flung()) {
      const u = clamp((much - when) / 0.7);
      if (u <= 0 || u >= 1) continue;
      const a = out + way;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      // none of them goes further than the edge of the picture
      const room = Math.min(c < 0 ? (0.63 + x) / -c : 9, s < 0 ? (0.53 + y) / -s : 9);
      const head = Math.min(0.12 + far, room) * (1 - (1 - u) ** 2);
      const tail = head * mix(0.25, 1, clamp(u * 1.1) ** 1.6) * (1 - 0.6 * long * (1 - u));
      const w = ((wide * 1.5) / pen.px) * (1 - u ** 3);
      // a stroke that is thick at its foot and comes to a point
      to.moveTo(x + c * tail - s * w, y + s * tail + c * w);
      to.lineTo(x + c * head, y + s * head);
      to.lineTo(x + c * tail + s * w, y + s * tail - c * w);
    }
  }, pen.inks.line.ochre);
}
