import { type Cut, clamp, ease, type Globe, mix, once, type Pen, Ruling } from '@hkp/engine';
import { carried, moltenAt } from '../_shared/molten.ts';
import { layRafts } from '../_shared/rafts.ts';
import { LEAN, OPEN } from '../_shared/round.ts';
import { type Going, Swarm } from '../_shared/swarm.ts';
import type { Colours } from './colours.ts';

/** What was thrown off the Earth, and lies the same way on the page as the ring there. */
const rubble = once(
  () =>
    new Swarm({
      seed: 1498,
      dust: 420,
      trails: 120,
      stones: 70,
      between: [0.1, 0.62],
      inward: 0.4,
      open: OPEN,
      lean: LEAN,
      largest: 0.05,
      drops: true,
    }),
);

/** The size of the Moon while it gathers, as a share of what it is in the end. */
export const grown = (gathered: number): number => mix(0.16, 1, clamp(gathered) ** 0.62);

/**
 * The pieces come one after another, go round, and fall in one after another, the nearest and the furthest alike. `come` is how much
 * of them there is, and `size` the radius of the Moon.
 */
export function drawRubble(
  pen: Pen,
  side: 'behind' | 'before',
  come: number,
  gathered: number,
  seconds: number,
  size: number,
  colours: Colours,
): void {
  const falls = (turn: number): number => 0.02 + 0.84 * turn;
  const going: Going = {
    seconds: seconds * 1.6,
    much: (turn) => clamp((come - turn * 0.9) * 10) * (1 - clamp((gathered - falls(turn) - 0.09) * 40)),
    far: (far, turn) => mix(far, Math.min(far, size * 0.88), ease(gathered, falls(turn), falls(turn) + 0.1)),
  };
  rubble().draw(pen, side, going, colours.hot);
}

/** How wide the line is where two rafts have met. */
const SEAM = 0.4;

/**
 * The first crust: rafts of light crystals that float up, join, and leave only cracks open, until those close too. For a while there
 * are still seams to be seen where the rafts met, and `worn` is how far those have gone, from 0 to 1.
 */
export function drawCrust(
  pen: Pen,
  globe: Globe,
  cut: Cut,
  much: number,
  worn: number,
  colours: Colours,
): void {
  if (much <= 0 || worn >= 1) return;
  const crust = { much, heavy: false };
  if (much < 1) {
    layRafts(cut, globe.eye, crust);
    const line = 0.8 / pen.px;
    cut.each((part) => pen.fill(part), line, 0.8 * line);
    cut.each((part) => pen.fill(part, colours.high));
  }
  layRafts(cut, globe.eye, crust, true);
  if (cut.empty) return;
  if (worn > 0) pen.ink(cut.dashes(0.31, worn), { weight: SEAM, ends: 'flat' });
  else pen.ink(cut.path, { weight: SEAM });
}

const ruling = new Ruling();

/** The currents in the lava, as lines that they carry with them. */
export function drawCurrents(pen: Pen, globe: Globe, molten: number, gap: number, seconds: number): void {
  if (molten <= 0.01) return;
  const { px, inks } = pen;
  ruling.draw(
    globe,
    {
      gap,
      px,
      tone: (_x, _y, z, lat, lon) => molten * 0.8 * moltenAt(z, lat, lon, seconds),
      push: (lat, lon) => carried(lat, lon, seconds),
    },
    (part) => pen.fill(part, inks.line.ochre),
  );
}
