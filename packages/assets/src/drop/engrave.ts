/** The drop from outside, as an engraver would cut it: its outline, and the light that goes through it. */
import { clamp, ease, mix, type Pen, seeded, type Trace } from '@hkp/engine';
import { type Dot, mirror, poly } from '../_shared/marks.ts';
import { depth, FOOT, halfAt, MIDDLE, SIDE, SKIN, TOP } from './shape.ts';

/** How far down it begins to widen, to join the film of water on the ledge, and how far out that goes. */
const NECK = -0.455;
export const FILM = 0.335;

/** It leaves the ledge flat, and comes to the side of the drop as steeply as that is there. */
const joined = Array.from({ length: 12 }, (_, i): Dot => {
  const u = i / 12;
  return [mix(FILM, halfAt(NECK), 1 - (1 - u) ** 2.4), mix(TOP, NECK, u ** 2.4)];
});
const right: Dot[] = [
  ...joined,
  ...[...SIDE].reverse().filter(([, y], i) => y > NECK && (i % 3 === 0 || y > 0.48)),
];
/** From the ledge down the right side, round the foot, and up the left side to the ledge again. */
const whole = mirror(right);

/** How far the water reaches to each side at a height, with what clings to the ledge. */
function widthAt(y: number): number {
  if (y >= NECK) return halfAt(y);
  const i = joined.findIndex(([, down]) => down > y);
  if (i <= 0) return i === 0 ? FILM : joined.at(-1)![0];
  const [a, b] = [joined[i - 1]!, joined[i]!];
  return mix(a[0], b[0], (y - a[1]) / (b[1] - a[1]));
}

export const body: Trace = (to) => poly(to, whole);
export const outline = (pen: Pen): void => pen.ink((to) => poly(to, whole, false));

/** How wide the round part is, from its middle. */
const WIDE = halfAt(MIDDLE);
/** Where the light comes from: above, and from the left. */
const LIGHT = [-0.6, -0.8] as const;

/**
 * How dark it is at a place, from 0 to 1. A ball of stone is light where the light falls on it. A drop is the other way
 * about: it is dark there, because the light goes in, and bright on the far side, where the light comes together again.
 */
function dark(x: number, y: number): number {
  const towards = (x * LIGHT[0] + (y - MIDDLE) * LIGHT[1]) / WIDE;
  // close to the edge we look along the surface, and less comes through
  const edge = ease(Math.abs(x) / Math.max(halfAt(y), 1e-6), 0.5, 1);
  return clamp(0.04 + 0.7 * ease(towards, -0.8, 1.3) + 0.4 * edge * ease(towards, -0.75, 0.5));
}

// ----------------------------------------------------------------------------------------------------------- the lines

interface Line {
  readonly points: readonly number[];
  readonly weights: readonly number[];
  /** Where it is heaviest. */
  readonly most: number;
  /** No line is finer than this. Where it would have to be, it ends, and each a little before or after the next. */
  readonly finest: number;
}

/** Lines as far from each other as these: all of each, or only its two ends, which lie in the skin of the drop. */
interface Kind {
  readonly whole: readonly Line[];
  readonly ends: readonly Line[];
}

/** How far the lines sag in the middle, as they go round the drop. We look at it from a little above. */
const SAG = 0.18;
/** How far apart the coarsest lines are. Those of every finer kind lie halfway between all that went before. */
const GAP = 0.1024;
/** By the time that still finer ones would be wanted the reader is among the molecules. */
const KINDS = 7;
const gapOf = (kind: number): number => GAP / 2 ** kind;

const kinds: Kind[] = [];
/** The lines of one kind, worked out when they are first needed. */
function linesOf(kind: number): Kind {
  kinds[kind] ??= (() => {
    const chance = seeded(kind + 1);
    const lines: Line[] = [];
    const ends: Line[] = [];
    const apart = kind === 0 ? GAP : gapOf(kind - 1);
    for (let y = FOOT - (kind === 0 ? 0 : apart / 2); y > TOP; y -= apart) {
      const half = widthAt(y) + 0.01;
      // the water on the ledge is flat, so there the lines are straight
      const sag = SAG * Math.min(half, halfAt(NECK)) * ease(y, TOP, NECK + 0.03);
      const spots = Array.from({ length: 41 }, (_, i): Dot => {
        const angle = mix(-Math.PI / 2, Math.PI / 2, i / 40);
        return [half * Math.sin(angle), y + sag * Math.cos(angle)];
      });
      const finest = mix(0.24, 0.4, chance());
      lines.push(lineOf(spots, finest));
      // well within the cut they are not seen once the drop has been opened
      const left = spots.findIndex(([u, v]) => depth(u, v) > SKIN);
      const right = spots.findLastIndex(([u, v]) => depth(u, v) > SKIN);
      if (left < 0) ends.push(lines.at(-1)!);
      else ends.push(lineOf(spots.slice(0, left + 1), finest), lineOf(spots.slice(right), finest));
    }
    return { whole: lines, ends };
  })();
  return kinds[kind]!;
}

function lineOf(spots: readonly Dot[], finest: number): Line {
  const weights = spots.map(([u, v]) => 1.6 * dark(u, v) ** 1.35);
  return { points: spots.flat(), weights, most: Math.max(...weights), finest };
}

/**
 * The tone: lines round the drop, each heavier where it is darker. As the drop grows on the screen new lines come
 * between the old ones, so that it stays as dark as it was. `much` is how much of them there is.
 */
export function tone(pen: Pen, much: number, which: keyof Kind = 'whole'): void {
  for (let kind = 0; kind < KINDS; kind++) {
    const share = much * (kind === 0 ? 1 : ease(gapOf(kind) * pen.px, 2.6, 3.6));
    if (share <= 0) return;
    for (const { points, weights, most, finest } of linesOf(kind)[which]) {
      if (most * share < finest) continue;
      pen.swell(points, (i) => (weights[i]! * share < finest ? 0 : weights[i]! * share));
    }
  }
}

// ---------------------------------------------------------------------------------------------------------- the lights

/** How far it is from the middle of the round part to the outline, in one direction. */
function reach(across: number, down: number): number {
  let [low, high] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const r = (low + high) / 2;
    if (MIDDLE + down * r < FOOT && Math.abs(across * r) < halfAt(MIDDLE + down * r)) low = r;
    else high = r;
  }
  return low;
}

/**
 * A light that follows the edge, from one angle to another, counted from straight down. `inset` is how far it keeps
 * from the edge, and `thick` how thick it is in the middle. Its ends are round.
 */
function light(from: number, to: number, inset: number, thick: number): (much: number) => Trace {
  const line = Array.from({ length: 41 }, (_, i) => {
    const angle = mix(from, to, i / 40);
    const [across, down] = [Math.sin(angle), Math.cos(angle)];
    const half = (thick / 2) * (1 - Math.abs(i / 20 - 1) ** 3) ** 0.6;
    return { across, down, middle: reach(across, down) - inset - thick / 2, half };
  });
  const side = (much: number): Dot[] =>
    line.map(({ across, down, middle, half }) => {
      const far = middle + half * much;
      return [across * far, MIDDLE + down * far];
    });
  return (much) => (to) => poly(to, [...side(much), ...side(-much).reverse()]);
}

/** Where the light has come together on the far side, and where the sky is seen in the surface. */
const lights = [
  light(0.2, 1.55, 0.036, 0.034),
  light(-1.72, -2.24, 0.05, 0.044),
  light(-1.5, -1.6, 0.052, 0.036),
];

export function water(pen: Pen): void {
  pen.wash(body, 'sea', { shift: 0.012 });
}

/** `much` is how thick the lights are. */
export function shine(pen: Pen, much: number): void {
  if (much > 0) for (const one of lights) pen.clear(one(much));
}
