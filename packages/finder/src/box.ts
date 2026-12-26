import { x, y, z } from './ball.ts';
import type { Table } from './mark.ts';

/**
 * The stretch of the world that some marks are in, as eight numbers: the least and the most of x, y and z on a ball of
 * radius 1, then the first and the last date.
 */
export type Box = Float64Array;

export const nothing = (): Box => Float64Array.of(9, -9, 9, -9, 9, -9, Infinity, -Infinity);

function hold(b: Box, px: number, py: number, pz: number): void {
  if (px < b[0]!) b[0] = px;
  if (px > b[1]!) b[1] = px;
  if (py < b[2]!) b[2] = py;
  if (py > b[3]!) b[3] = py;
  if (pz < b[4]!) b[4] = pz;
  if (pz > b[5]!) b[5] = pz;
}

/** Makes a box large enough for one more mark, with the whole way that the mark goes. */
export function take(b: Box, t: Table, i: number): void {
  const [lonA, latA, lonB, latB] = [t.at[i * 4]!, t.at[i * 4 + 1]!, t.at[i * 4 + 2]!, t.at[i * 4 + 3]!];
  const [ax, ay, az] = [x(lonA, latA), y(lonA, latA), z(latA)];
  hold(b, ax, ay, az);
  if (lonA !== lonB || latA !== latB) {
    const [bx, by, bz] = [x(lonB, latB), y(lonB, latB), z(latB)];
    // the way there bends out of the straight line between its ends, and never by more than this
    const bend = 1 - Math.hypot(ax + bx, ay + by, az + bz) / 2;
    hold(b, bx, by, bz);
    hold(b, (ax + bx) / 2 - bend, (ay + by) / 2 - bend, (az + bz) / 2 - bend);
    hold(b, (ax + bx) / 2 + bend, (ay + by) / 2 + bend, (az + bz) / 2 + bend);
  }
  if (t.from[i]! < b[6]!) b[6] = t.from[i]!;
  if (t.to[i]! > b[7]!) b[7] = t.to[i]!;
}

export function join(b: Box, other: Box): void {
  for (let k = 0; k < 8; k += 2) {
    if (other[k]! < b[k]!) b[k] = other[k]!;
    if (other[k + 1]! > b[k + 1]!) b[k + 1] = other[k + 1]!;
  }
}

/** The square of the distance from a point to the nearest part of a box, along straight lines. */
export function away(b: Box, px: number, py: number, pz: number): number {
  const dx = Math.max(b[0]! - px, 0, px - b[1]!);
  const dy = Math.max(b[2]! - py, 0, py - b[3]!);
  const dz = Math.max(b[4]! - pz, 0, pz - b[5]!);
  return dx * dx + dy * dy + dz * dz;
}
