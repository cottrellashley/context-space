/** The smallest veins, which are seen only from close to. They join the others into a net. */
import { mix, seeded } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';
import { edge, LIGHT, type Line, ONWARD, PLACES, rib, SHADE, type Side, STOUT, vein } from './shape.ts';

/** How far apart they are. */
const MESH = 0.032;

const chance = seeded(11);
const aside = (much: number): number => (chance() - 0.5) * much;
const distance = ([ax, ay]: Dot, [bx, by]: Dot): number => Math.hypot(bx - ax, by - ay);

/** From one line to the next, and not quite straight. Every other strip begins half a mesh on, as bricks do. */
function rungs(a: Line, b: Line, strip: number): Dot[][] {
  const count = Math.round(Math.min(distance(a(0), a(1)), distance(b(0), b(1))) / MESH);
  return Array.from({ length: count }, (_, i): Dot[] => {
    const u = (i + 0.25 + 0.4 * (strip % 2) + aside(0.3)) / count;
    const [from, to] = [a(u), b(Math.min(1, u + aside(0.06)))];
    return [from, [mix(from[0], to[0], 0.5) + aside(0.009), mix(from[1], to[1], 0.5) + aside(0.009)], to];
  });
}

/** From the stalk to the tip, everything between two veins that are next to each other. */
function strips(places: readonly number[], side: Side): Dot[][][] {
  const veins = places.map((place) => vein(place, side));
  const [first, last] = [places[0]!, places.at(-1)!];
  const lines: Line[] = [(u) => edge(u * (first + ONWARD), side), ...veins];
  const all = lines.slice(1).map((next, i) => rungs(next, lines[i]!, i));
  const tip = rungs(
    (u) => rib(mix(last, 1, u)),
    (u) => edge(mix(last + ONWARD, 1, u), side),
    0,
  );
  return [...all, tip];
}

/** A place on a rung, which is bent in its middle. */
const on = ([from, bent, to]: readonly Dot[], u: number): Dot =>
  u < 0.5
    ? [mix(from![0], bent![0], 2 * u), mix(from![1], bent![1], 2 * u)]
    : [mix(bent![0], to![0], 2 * u - 1), mix(bent![1], to![1], 2 * u - 1)];

/** What joins the rungs of a wide strip to each other. */
function links(strip: readonly Dot[][]): Dot[][] {
  return strip.slice(1).flatMap((next, i) => {
    const one = strip[i]!;
    const count = Math.round(distance(one[0]!, one[2]!) / MESH) - 1;
    return Array.from({ length: Math.max(0, count) }, (_, j): Dot[] => {
      const u = (j + 0.75 + 0.5 * (i % 2) + aside(0.3)) / (count + 1);
      return [on(one, u), on(next, Math.min(1, u + aside(0.12)))];
    });
  });
}

const wide = strips(STOUT, LIGHT);
export const NET = {
  /** Between all the veins of the side in the shade. */
  shade: strips(PLACES, SHADE).flat(),
  /** On the other side only the stout ones are drawn, so these are longer. */
  light: wide.flat(),
  /** And there the meshes are closed last. */
  links: wide.flatMap(links),
};
