import { ease, mix, type Pen, type Trace, type View } from '@hkp/engine';
import { bloom, nth } from '../_shared/coming.ts';
import { between, type Dot, disc, poly, solid } from '../_shared/marks.ts';
import { ruled } from '../_shared/ruled.ts';
import type { handAxe } from './facts.ts';
import { ripples, trimmed } from './flakes.ts';
import { AT_FIRST, EDGE, GRAINS, MEETS, RIDGE, ROUGH } from './shape.ts';

/** Of the lines to the ridge these carry it on to both ends. The others hang, because they part one hollow from the next. */
const TOP = 0;
const FOOT = 6;
/** One hollow only turns into the next here, so the line is fine, and is not seen from further off. */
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
/** In these the light falls straight, so that one sees the ripples of the blow. */
const BRIGHT = [6, 7, 8, 9, 10];
const ink = 'mind';

/** How low the line from a place on the edge to the ridge hangs in its middle. */
const sag = (place: number): number => ([TOP, TURN, FOOT].includes(place) ? 0 : 0.045);

/** Where that line is at a part of its length. */
function toRidge(edge: readonly Dot[], place: number, u: number): Dot {
  const [a, b] = [edge[place]!, RIDGE[MEETS[place]!]!];
  return [mix(a[0], b[0], u), mix(a[1], b[1], u) + 2 * u * (1 - u) * sag(place)];
}

/** How far each place has been struck. A stone is struck from the point round by the right. */
function blows(presence: number, fine: number): number[] {
  const later = EDGE.map((_, i) => i).filter((i) => !AT_FIRST.includes(i));
  return EDGE.map((_, i) => {
    const made = ease(nth((presence - 0.3) / 0.7, i, EDGE.length));
    return AT_FIRST.includes(i) ? made : made * ease(nth(fine, later.indexOf(i), later.length));
  });
}

/** What is left of the skin of the stone. It goes with the pieces that are struck off. */
function skin(pen: Pen, px: number, edge: readonly Dot[], off: (place: number) => number): void {
  const grain = 0.0034 * ease(px, 40, 90) * mix(1, 0.55, ease(px, 280, 800));
  if (grain === 0) return;
  const closer = [1, ease(px, 280, 460), ease(px, 460, 800)];
  pen.fill((to) => {
    for (const { place, along, inward, close } of GRAINS) {
      const size = grain * closer[close]! * (1 - off(place));
      if (size === 0) continue;
      const next = (place + 1) % edge.length;
      const [a, b] = [toRidge(edge, place, inward), toRidge(edge, next, inward)];
      disc(mix(a[0], b[0], along), mix(a[1], b[1], along), size)(to);
    }
  }, ink);
}

/** First there is a stone, and then one flake after another is struck off it. */
export function draw(pen: Pen, { px, presence, now }: View<typeof handAxe.values>): void {
  const struck = blows(presence, now.fine);
  /** How much of the piece between one place and the next has come off. */
  const off = (place: number): number => Math.min(struck[place]!, struck[(place + 1) % EDGE.length]!);
  const edge = EDGE.map(([x, y], i): Dot => {
    const [fromX, fromY] = ROUGH[i]!;
    return [mix(fromX, x, struck[i]!), mix(fromY, y, struck[i]!)];
  });
  const parting = edge.map((_, place) => Array.from({ length: 17 }, (_, i) => toRidge(edge, place, i / 16)));
  const hollow =
    (place: number): Trace =>
    (to) =>
      poly(to, [...parting[place]!.toReversed(), ...parting[(place + 1) % edge.length]!]);

  /** How much one sees of what is only seen from close to. */
  const near = ease(px, 240, 480);

  bloom(pen, presence / 0.3, () => {
    solid(pen, (to) => poly(to, edge), 'matter');
    skin(pen, px, edge, off);
    const tone = (): void => {
      for (const { place, angle } of HOLLOWS.filter(({ place }) => off(place) === 1)) {
        ruled(pen, hollow(place), { angle, gap: 0.036, weight: 0.55, ink, strength: 0.85 });
      }
      if (off(LIT.place) === 1) {
        ruled(pen, hollow(LIT.place), { angle: LIT.angle, gap: 0.07, weight: 0.45, ink, strength: 0.5 });
      }
      for (const place of near > 0 ? BRIGHT.filter((place) => off(place) === 1) : []) {
        const rings = ripples(parting[place]!, parting[(place + 1) % edge.length]!, mix(0.45, 1, near));
        pen.within(hollow(place), () => pen.ink(rings, { weight: 0.42 * ease(near, 0, 0.6), ink }));
      }
    };
    // the first ones were not trimmed
    const small = trimmed(edge, (side) => (off(side) === 1 ? near * ease(now.fine) : 0));
    if (near === 0) tone();
    else pen.within(small, tone, 'outside');
    const lines: Trace = (to) => {
      parting.forEach((line, i) => {
        if (i !== TURN) poly(to, between(line, 0, struck[i]!), false);
      });
      for (let i = 1; i < RIDGE.length; i++) {
        poly(to, between([RIDGE[i - 1]!, RIDGE[i]!], 0, struck[i + 1]!), false);
      }
    };
    pen.ink(lines, { weight: 0.75, ink });
    if (near > 0) {
      const turn = between(parting[TURN]!, 0, near * ease(struck[TURN]!));
      pen.ink(small, { weight: 0.5 * ease(near, 0, 0.4), ink });
      pen.ink((to) => poly(to, turn, false), { weight: 0.5, ink });
    }
    pen.ink((to) => poly(to, edge), { weight: 1.15, ink });
  });
}
