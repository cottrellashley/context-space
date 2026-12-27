/**
 * The page: how the ground is seen from close by.
 *
 * In space a thing can be turned. Near the ground there is one angle for the whole Earth. The eye is as good as endlessly
 * far away, so a house shows the same side wherever in the picture it stands, and a browser never needs the others.
 *
 * So the ground from close by is a flat page. Its plan is the map that most of the web uses, in which north is up
 * everywhere and small shapes are true. What stands high is seen that much farther away on the plan. On the screen the
 * whole plan is a little squeezed from front to back, because it is seen at a slant.
 */
import type { Vec3 } from './place.ts';

/**
 * From where the ground is seen, in degrees. `turn` is the way the eye looks, from north, and so what is up on the
 * screen. `lift` is how steeply it looks down: 90 is straight down and 0 is level.
 *
 * It is set in one place for the whole universe, in `build.json`. No asset, no form and no set of data knows it.
 */
export interface Angle {
  readonly turn: number;
  readonly lift: number;
}

/** How many metres farther away on the plan something is seen, for each metre that it is high. */
export const leanOf = (angle: Angle): number => 1 / Math.tan((angle.lift * Math.PI) / 180);
/** How tall a square on the plan is on the screen, when it is 1 wide. */
export const slantOf = (angle: Angle): number => Math.sin((angle.lift * Math.PI) / 180);

/**
 * Between which views the globe becomes the page, as parts of its radius: about 1,000 km and 100 km across on the Earth.
 * Wider than the first, it is a globe that can be turned. Closer than the second, it is the page.
 */
export const TURNS_INTO_PAGE = [1 / 6.4, 1 / 64] as const;

/** Farther north and south than this the plan has no room. There the globe stays a globe. */
export const PLAN_ENDS = 85.051_128_779_806_6;

const RAD = Math.PI / 180;

/** Where a place is on the plan: 0 to 1 from west to east, and 0 to 1 from north to south. */
export const onPlan = (lon: number, lat: number): readonly [x: number, y: number] => [
  (lon + 180) / 360,
  0.5 - Math.asinh(Math.tan(lat * RAD)) / (2 * Math.PI),
];

/** The longitude and latitude of a place on the plan. */
export const fromPlan = (x: number, y: number): readonly [lon: number, lat: number] => [
  x * 360 - 180,
  Math.atan(Math.sinh((0.5 - y) * 2 * Math.PI)) / RAD,
];

/** How many metres the whole plan is wide, at the scale that it has at a latitude. It is what a metre is measured by there. */
export const wideAt = (lat: number, radius: number): number => 2 * Math.PI * radius * Math.cos(lat * RAD);

/**
 * Where on the plan something is seen that stands so many metres high. `at` is its longitude, its latitude and its height,
 * and `radius` that of the globe at the equator.
 */
export const seenOnPlan = (at: Vec3, radius: number, angle: Angle): readonly [x: number, y: number] => {
  const [x, y] = onPlan(at[0], at[1]);
  const away = (at[2] * leanOf(angle)) / wideAt(at[1], radius);
  return [x + away * Math.sin(angle.turn * RAD), y - away * Math.cos(angle.turn * RAD)];
};

/**
 * A square of the plan. Level 0 is all of it, and each level halves the side. These are the usual addresses of map tiles:
 * level, column from the west, and row from the north.
 */
export interface Square {
  readonly level: number;
  readonly x: number;
  readonly y: number;
}

/** The square of a level that a place on the plan lies in. The plan goes round, so west of its edge is the far east. */
export const squareAt = (x: number, y: number, level: number): Square => {
  const n = 2 ** level;
  const row = Math.min(n - 1, Math.max(0, Math.floor(y * n)));
  return { level, x: ((Math.floor(x * n) % n) + n) % n, y: row };
};

/** The squares of a level that touch a part of the plan. `west` may be less than 0 and `east` more than 1, to go round. */
export const squaresIn = (
  west: number,
  north: number,
  east: number,
  south: number,
  level: number,
): readonly Square[] => {
  const n = 2 ** level;
  const [first, last] = [Math.floor(west * n), Math.min(Math.ceil(east * n), Math.floor(west * n) + n)];
  const [top, foot] = [Math.max(0, Math.floor(north * n)), Math.min(n, Math.ceil(south * n))];
  const out: Square[] = [];
  for (let y = top; y < foot; y++)
    for (let x = first; x < last; x++) out.push({ level, x: ((x % n) + n) % n, y });
  return out;
};

export const squareName = ({ level, x, y }: Square): string => `${level}/${x}/${y}`;
