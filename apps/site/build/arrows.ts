import type { Spot } from '@hkp/knowledge';

/** Half the width of the disc of an idea. */
export const DISC = 15.5;
/** How far an arrow leans to where it is going as it leaves. At 0 it would leave level. */
const LEAN = 0.04;

type Curve = readonly [start: Spot, first: Spot, second: Spot, end: Spot];

export interface Arrow {
  /** Places along it, close enough together to be joined by straight lines. */
  readonly points: readonly Spot[];
  /** The same as a path. */
  readonly line: string;
  readonly head: string;
}

export const distance = ([x, y]: Spot, [a, b]: Spot): number => Math.hypot(x - a, y - b);

/** A place with as many digits after the point as are wanted. Half way between two goes to the even one. */
export function written([x, y]: Spot, places: number): string {
  const digits = (value: number): string => {
    const size = Math.abs(value);
    const halfWay = Number.isInteger(size * 2 ** (places + 1)) && !Number.isInteger(size * 2 ** places);
    const text = halfWay
      ? ((2 * Math.round((size * 10 ** places) / 2)) / 10 ** places).toFixed(places)
      : size.toFixed(places);
    return value < 0 ? `-${text}` : text;
  };
  return `${digits(x)} ${digits(y)}`;
}

export const path = (points: readonly Spot[], places: number): string =>
  `M${points.map((point) => written(point, places)).join('L')}`;

/** The head of an arrow that comes to `tip` going the way of `along`: how long it is, half its width, and where it is hollow. */
export function headAt([x, y]: Spot, [u, v]: Spot, long: number, half: number, hollow?: number): string {
  const points: Spot[] = [
    [x, y],
    [x - u * long - v * half, y - v * long + u * half],
    ...(hollow === undefined ? [] : [[x - u * hollow, y - v * hollow] as const]),
    [x - u * long + v * half, y - v * long - u * half],
  ];
  return `${path(points, 1)}Z`;
}

/** From the middle of one disc to the middle of another. It leaves to the right and comes in from the left. */
function curveOf(from: Spot, to: Spot, bend?: readonly [number, number, number, number]): Curve {
  if (bend) return [from, [from[0] + bend[0], from[1] + bend[1]], [to[0] + bend[2], to[1] + bend[3]], to];
  const pull = Math.max(34, 0.56 * Math.abs(to[0] - from[0]));
  const lean = LEAN * (to[1] - from[1]);
  return [from, [from[0] + pull, from[1] + lean], [to[0] - pull, to[1] - lean], to];
}

function along([a, c, d, b]: Curve, t: number): Spot {
  const m = 1 - t;
  const mix = (i: 0 | 1): number =>
    m ** 3 * a[i] + 3 * m * m * t * c[i] + 3 * m * t * t * d[i] + t ** 3 * b[i];
  return [mix(0), mix(1)];
}

/** Which way the curve is going there, as a step of length 1. */
function heading([a, c, d, b]: Curve, t: number): Spot {
  const m = 1 - t;
  const mix = (i: 0 | 1): number =>
    3 * m * m * (c[i] - a[i]) + 6 * m * t * (d[i] - c[i]) + 3 * t * t * (b[i] - d[i]);
  const long = Math.hypot(mix(0), mix(1)) || 1;
  return [mix(0) / long, mix(1) / long];
}

/** An arrow from the edge of one disc to the edge of another. Its head is a little past the middle, clear of both. */
export function arrowOf(from: Spot, to: Spot, bend?: readonly [number, number, number, number]): Arrow {
  const curve = curveOf(from, to, bend);
  let [start, end] = [0, 1];
  while (start < 0.6 && distance(along(curve, start), from) < DISC + 2) start += 0.005;
  while (end > 0.4 && distance(along(curve, end), to) < DISC + 3.5) end -= 0.005;
  const points = Array.from({ length: 33 }, (_, i) => along(curve, start + ((end - start) * i) / 32));
  const middle = start + (end - start) * 0.55;
  const [[x, y], [u, v]] = [along(curve, middle), heading(curve, middle)];
  return { points, line: path(points, 1), head: headAt([x + u * 4.5, y + v * 4.5], [u, v], 9, 3.6, 6.6) };
}
