import { ease, mix, type Pen, type Sheet, type View } from '@hkp/engine';
import { about, nth, slow } from '../_shared/coming.ts';
import { curve } from '../_shared/curve.ts';
import { between, type Dot, flow, poly, solid } from '../_shared/marks.ts';
import { NET } from './net.ts';
import { edge, FINE, LIGHT, type Line, rib, SHADE, STOUT, TWIG, vein } from './shape.ts';

const along = (line: Line, count: number): Dot[] =>
  Array.from({ length: count + 1 }, (_, i) => line(i / count));

const STALK = curve([TWIG, ...along(rib, 12)]);
const STOUT_VEINS = [LIGHT, SHADE].flatMap((side) => STOUT.map((place) => along(vein(place, side), 12)));
const FINE_VEINS = FINE.map((place) => along(vein(place, SHADE), 12));
/** The blade widens quickly at the stalk and closes quickly at the tip, so there are more points at both. */
const EDGES = [LIGHT, SHADE].map((side) => along((u) => edge(0.5 - 0.5 * Math.cos(Math.PI * u), side), 40));
const outline = (to: Sheet): void => {
  for (const points of EDGES) flow(to, points);
};

/** The two sides of a vein that is so thick where it begins, and comes to nothing where it ends. */
function sides(line: readonly Dot[], thick: number): Dot[][] {
  const last = line.length - 1;
  return [-1, 1].map((side) =>
    line.map(([x, y], i): Dot => {
      const [[ax, ay], [bx, by]] = [line[Math.max(0, i - 1)]!, line[Math.min(last, i + 1)]!];
      const out = (side * thick * (1 - i / last) ** 0.7) / 2 / Math.hypot(bx - ax, by - ay);
      return [x + out * (by - ay), y - out * (bx - ax)];
    }),
  );
}

/**
 * The veins and the stalk. From further off each is one line. Close to they have a thickness, and they are pale and run
 * into each other: they are all drawn first, and then what is inside any of them is made bare.
 */
function vessels(pen: Pen, open: number): void {
  const all = [
    { lines: STOUT_VEINS, thick: 0.0065, weight: [0.72, 1.1] },
    { lines: [STALK], thick: 0.0145, weight: [1.3, 1.6] },
  ].map(({ lines, thick, weight: [far, near] }) => ({
    outlines: lines.map((line) => {
      const [left, right] = sides(line, thick * open);
      return [...left!.reverse(), ...right!];
    }),
    weight: mix(far!, near!, open),
  }));
  for (const { outlines, weight } of all) {
    pen.ink((to) => outlines.forEach((outline) => void poly(to, outline, false)), { weight });
  }
  if (open === 0) return;
  for (const outline of all.flatMap(({ outlines }) => outlines)) pen.clear((to) => poly(to, outline));
}

/** The smallest veins come one after another, here and there, each from the one that it leaves. */
function net(pen: Pen, all: readonly (readonly Dot[])[], much: number): void {
  if (much === 0) return;
  pen.ink(
    (to) => {
      all.forEach((points, i) => {
        const long = nth(much, (i * 89) % all.length, all.length, 12);
        if (long > 0) poly(to, between(points, 0, long), false);
      });
    },
    // the first of them are so fine that they do not look like specks
    { weight: 0.4 * ease(much, 0, 0.4) },
  );
}

function blade(pen: Pen, px: number): void {
  solid(pen, outline, 'life');
  net(pen, NET.shade, ease(px, 260, 520));
  net(pen, NET.light, ease(px, 360, 640));
  net(pen, NET.links, ease(px, 560, 900));
  pen.ink((to) => FINE_VEINS.forEach((line) => void poly(to, line, false)), {
    weight: 0.45,
    strength: 0.85 * ease(px, 30, 60),
  });
  pen.ink(outline, { weight: 1.05 });
  vessels(pen, ease(px, 240, 560));
}

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const wind = 0.03 * Math.sin(0.9 * seconds) + 0.012 * Math.sin(2.3 * seconds);
  // it grows from its twig, and straightens as it does
  const grown = slow(presence);
  about(pen, ...TWIG, grown, () => blade(pen, px), wind - 0.7 * (1 - grown));
}
