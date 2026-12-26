import { ease, mix, type Pen, type Trace, type View } from '@hkp/engine';
import { bloom, nth } from '../_shared/coming.ts';
import { between, type Dot, pairs, poly, solid } from '../_shared/marks.ts';
import { ruled } from '../_shared/ruled.ts';

/** Places on its edge, from the point round by the right. */
const EDGE = pairs([
  0.02, -0.5, 0.13, -0.34, 0.22, -0.14, 0.285, 0.1, 0.25, 0.32, 0.1, 0.46, -0.08, 0.48, -0.24, 0.36, -0.29,
  0.14, -0.22, -0.12, -0.1, -0.36,
]);
/** The same places on the stone it is made from. */
const ROUGH = pairs([
  0.04, -0.49, 0.18, -0.43, 0.27, -0.2, 0.295, 0.1, 0.26, 0.33, 0.12, 0.47, -0.08, 0.49, -0.25, 0.38, -0.305,
  0.14, -0.28, -0.17, -0.13, -0.44,
]);
/** The ridge that is left along its middle, from the top down. */
const RIDGE = pairs([0.02, -0.36, 0.055, -0.12, 0.035, 0.1, -0.03, 0.27]);
/** From each place on the edge a line can be drawn to the ridge. This is where on the ridge it comes to. */
const MEETS = [0, 0, 1, 2, 3, 3, 3, 3, 2, 1, 0];
/** Of those lines these carry the ridge on to both ends. The others sag, because they part one hollow from the next. */
const TOP = 0;
const FOOT = 6;
/** And from this one no line is drawn, because one hollow only turns into the next there. */
const TURN = 5;
/** Where a flake was struck off there is a hollow, from one place on the edge to the next. These are in the shade. */
const HOLLOWS = [
  { place: 0, angle: 0.5 },
  { place: 1, angle: 0.2 },
  { place: 2, angle: -0.15 },
  { place: 3, angle: -0.5 },
  { place: 4, angle: -1 },
  { place: 5, angle: 1.5 },
];
/** And this one is nearly in the light. */
const LIT = { place: 8, angle: 0.3 };

/** A line that hangs a little lower in its middle than a straight one. */
const sagging = (a: Dot, b: Dot, by: number): Dot[] =>
  Array.from({ length: 17 }, (_, i) => {
    const u = i / 16;
    return [mix(a[0], b[0], u), mix(a[1], b[1], u) + 2 * u * (1 - u) * by];
  });

/** First there is a stone, and then one flake after another is struck off it, from the point round by the right. */
export function draw(pen: Pen, { presence }: View): void {
  const struck = EDGE.map((_, i) => ease(nth((presence - 0.3) / 0.7, i, EDGE.length)));
  const edge = EDGE.map(([x, y], i): Dot => {
    const [fromX, fromY] = ROUGH[i]!;
    return [mix(fromX, x, struck[i]!), mix(fromY, y, struck[i]!)];
  });
  const toRidge = edge.map((from, i) => {
    const sag = [TOP, TURN, FOOT].includes(i) ? 0 : 0.045;
    return sagging(from, RIDGE[MEETS[i]!]!, sag);
  });
  const hollow =
    (place: number): Trace =>
    (to) =>
      poly(to, [...toRidge[place]!.toReversed(), ...toRidge[place + 1]!]);
  const isThere = ({ place }: { place: number }): boolean => struck[place + 1]! === 1;

  bloom(pen, presence / 0.3, () => {
    solid(pen, (to) => poly(to, edge), 'matter');
    for (const { place, angle } of HOLLOWS.filter(isThere)) {
      ruled(pen, hollow(place), { angle, gap: 0.036, weight: 0.55, ink: 'mind', strength: 0.85 });
    }
    if (isThere(LIT)) {
      ruled(pen, hollow(LIT.place), {
        angle: LIT.angle,
        gap: 0.07,
        weight: 0.45,
        ink: 'mind',
        strength: 0.5,
      });
    }
    const lines: Trace = (to) => {
      toRidge.forEach((line, i) => {
        if (i !== TURN) poly(to, between(line, 0, struck[i]!), false);
      });
      for (let i = 1; i < RIDGE.length; i++) {
        poly(to, between([RIDGE[i - 1]!, RIDGE[i]!], 0, struck[i + 1]!), false);
      }
    };
    pen.ink(lines, { weight: 0.75, ink: 'mind' });
    pen.ink((to) => poly(to, edge), { weight: 1.15, ink: 'mind' });
  });
}
