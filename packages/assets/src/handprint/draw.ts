import { clamp, ease, mix, type Pen, seeded, TAU, type Trace, type View } from '@hkp/engine';
import { built } from '../_shared/coming.ts';
import { oval } from '../_shared/oval.ts';

/** From the little finger to the first: where it leaves the palm, where it ends, and half its width. */
const FINGERS = [
  { x: -0.146, y: 0.019, toX: -0.221, toY: -0.188, half: 0.034 },
  { x: -0.066, y: -0.019, toX: -0.089, toY: -0.338, half: 0.036 },
  { x: 0.017, y: -0.028, toX: 0.024, toY: -0.385, half: 0.037 },
  { x: 0.094, y: -0.005, toX: 0.133, toY: -0.31, half: 0.035 },
];

/** A left hand with its palm on the wall, from the wrist round by the little finger and back by the thumb. */
const hand: Trace = (to) => {
  to.moveTo(-0.094, 0.432);
  to.bezierCurveTo(-0.122, 0.301, -0.16, 0.226, -0.16, 0.113);
  for (const { x, y, toX, toY, half } of FINGERS) {
    const lie = Math.atan2(toY - y, toX - x);
    const [across, along] = [half * Math.sin(lie), half * Math.cos(lie)];
    to.lineTo(x + across, y - along);
    to.arc(toX, toY, half, lie - Math.PI / 2, lie + Math.PI / 2);
    to.lineTo(x - across, y + along);
  }
  to.lineTo(0.146, 0.094);
  to.lineTo(0.268, -0.042);
  to.arc(0.296, -0.017, 0.038, -2.4, 0.85);
  to.quadraticCurveTo(0.226, 0.179, 0.122, 0.282);
  to.quadraticCurveTo(0.094, 0.357, 0.099, 0.432);
  to.closePath();
};

/** Drops of colour of four sizes, all over the wall round the hand, in the order in which they reach it. */
const chance = seeded(31);
const DROPS = [0.6, 0.8, 1, 1.2].map((size) => ({
  size,
  points: Array.from({ length: 1300 }, () => {
    const turn = chance() * TAU;
    const far = 0.57 * chance() ** 0.55;
    return [1.02 * far * Math.cos(turn), 1.08 * far * Math.sin(turn) + 0.02];
  }).flat(),
}));

/** The colour that has been blown so far. On a large picture the drops are finer, and there are more of them. */
function spray(pen: Pen, px: number, much: number): void {
  const finer = clamp(px / 300, 1, 2);
  const shown = Math.round(mix(160, 325, ease(px, 48, 72)) * finer ** 2 * clamp(1.4 * much));
  for (const { size, points } of DROPS) {
    const radius = (0.73 * size * Math.max(0.42 / px, 1 / 110)) / finer;
    pen.dots(points.slice(0, 2 * shown), radius, 'ochre');
  }
}

export function draw(pen: Pen, { px, presence }: View): void {
  // the hand is only where there is no colour
  const colour = (): void => {
    pen.wash(oval(0, 0, 0.52, 0.55), 'ochre', { shift: 0, strength: 0.55 });
    spray(pen, px, presence);
  };
  pen.within(hand, colour, 'outside');
  built(pen, ease(presence, 0.2, 0.85), () => pen.ink(hand, { weight: 0.8, ink: 'ochre' }), -0.46, 0.46);
}
