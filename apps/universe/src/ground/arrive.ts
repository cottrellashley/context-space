import type { Setting, Square, Tile } from '@hkp/grow';
import type { Vec } from '@hkp/solid';
import type { At, Lies } from './lie.ts';
import { SPOT_TREE } from './near.ts';
import type { Looks } from './tables.ts';

type Point = readonly [east: number, north: number];
/** Where something is that a tile tells of. */
const placed =
  ({ own, off }: Lies) =>
  ([a, b]: Point): At => [own[0] * a - own[2] * b + off[0], own[6] * a - own[8] * b + off[2]];

/** When one has come down, the eye is so many metres south of the spot, and so high over the ground. */
export const BACK = 21;
const UP = 6;
/** From so far off a house fills the page well. Something higher is best seen from further away, up to the second. */
const [NEAR, FAR] = [30, 50];
/** The tree over the spot is on the left, so what is looked at should be a little to the right: by so much for each metre. */
const RIGHT = 0.15;
/** A town has a square for whoever comes down within so many metres. */
const REACH = 900;
/** Going so many metres further is as bad as one metre too close or too far for a good view. */
const WALK = 12;
/** Somebody who sees no great building goes so many metres further for one. */
const GREAT = 720;
/** The page reaches so far to each side for each metre ahead, and houses that are further off than this do not count. */
const [SIDE, SEEN] = [0.36, 90];
/** A view with no houses in it is so many metres worse than one that is half filled with them, and this is too bad for a town. */
const [EMPTY, POOR] = [15, 11];

/** Whether a point is in something that is `long` by `deep` metres and is turned, or no further from it than `more`. */
function inside(p: Point, at: Point, turn: number, long: number, deep: number, more: number): boolean {
  const [x, y] = [p[0] - at[0], p[1] - at[1]];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  return Math.abs(x * c + y * s) < long / 2 + more && Math.abs(y * c - x * s) < deep / 2 + more;
}

/** A house: where it is, and how wide. */
interface House {
  readonly at: Point;
  readonly wide: number;
}
/** How much of a good view the houses fill that are north of an eye, from 0 to 1. */
function filled([x, y]: Point, houses: readonly House[]): number {
  let sum = 0;
  for (const { at, wide } of houses) {
    const [east, north] = [at[0] - x, at[1] - y];
    if (north < BACK || north > SEEN) continue;
    sum += Math.max(
      0,
      Math.min(SIDE, (east + wide / 2) / north) - Math.max(-SIDE, (east - wide / 2) / north),
    );
  }
  return Math.min(1, sum / SIDE);
}
/**
 * The best spot on a square to come down to, and how much there is against it. The eye is south of the spot and looks north, so
 * there has to be free ground from one to the other, and something to see behind that: the great building of the square, or the
 * houses along its other side. All in metres east and north from where the square and the houses round it are told from.
 */
export function spotOn(
  { at, turn, long, deep, street, great }: Square,
  houses: readonly House[],
): { spot: Point; against: number } {
  let best: { spot: Point; against: number } = { spot: at, against: Number.POSITIVE_INFINITY };
  const front: Point | undefined = great && [
    great.at[0] + (Math.cos(great.turn) * great.deep) / 2,
    great.at[1] + (Math.sin(great.turn) * great.deep) / 2,
  ];
  // a building looks along `turn`, so its width lies across that
  const built = (p: Point, more: number): boolean =>
    !!great && inside(p, great.at, great.turn, great.deep, great.wide, more);
  const free = (p: Point): boolean => inside(p, at, turn, long, deep, street / 2 - 1) && !built(p, 2);
  const good = great ? Math.min(FAR, Math.max(NEAR, (great.high - UP) * 3)) : NEAR + street / 2;
  const half = Math.hypot(long, deep) / 2;
  const step = 3;
  for (let y = -half; y <= half; y += step) {
    for (let x = -half; x <= half; x += step) {
      const spot: Point = [at[0] + x, at[1] + y];
      const eye: Point = [spot[0], spot[1] - BACK];
      const [tx, , tz] = SPOT_TREE.at;
      if (!free(spot) || !free(eye) || !free([spot[0] + tx, spot[1] - tz])) continue;
      let against: number;
      if (front) {
        const [east, north] = [front[0] - eye[0], front[1] - eye[1]];
        if (north < 5) continue;
        // it is worse to see it from the side than from too close
        against = Math.abs(Math.hypot(east, north) - good) / 2 + 60 * Math.abs(east / north - RIGHT);
      } else {
        let far = BACK;
        while (far < 2 * half && inside([eye[0], eye[1] + far], at, turn, long, deep, street)) far += 1;
        against = Math.abs(far - good) / 2 + EMPTY * (1 - filled(eye, houses));
      }
      // between two that are as good, the one nearer to the middle
      against += Math.hypot(x, y) / 30;
      if (against < best.against) best = { spot, against };
    }
  }
  return best;
}

/** The houses round a spot, no further from it than so many metres, with how wide they are, and the trees that can hide them. */
function standing(laid: readonly Lies[], [sx, sz]: At, far: number, year: number, looks: Looks) {
  const homes: Vec[] = [];
  const trees: At[] = [];
  for (const l of laid) {
    if (Math.hypot(l.off[0] - sx, l.off[2] - sz) > l.tile.wide + far) continue;
    const to = placed(l);
    const { runs, at, wide, high, from, to: until } = l.tile.things;
    for (const { kind, first, count } of runs) {
      const shape = looks[kind]?.shape;
      const home = shape === 'house';
      if (!home && shape !== 'broadleaf' && shape !== 'conifer' && shape !== 'palm') continue;
      for (let i = first; i < first + count; i++) {
        if (year < from[i]! || year > until[i]!) continue;
        const [x, z] = to([at[i * 3]!, at[i * 3 + 1]!]);
        if (Math.hypot(x - sx, z - sz) > far) continue;
        if (home) homes.push([x, z, wide[i]!]);
        else if (high[i]! > 3) trees.push([x, z]);
      }
    }
  }
  return { homes, trees };
}

/** The spot on one of the squares of a town that is best to come down to, if there is a good one near somebody. */
export function landing(laid: readonly Lies[], [x, z]: At, year: number, looks: Looks): At | undefined {
  const north = ([a, b]: At): Point => [a, -b];
  const squares = laid.flatMap((l) => {
    const to = placed(l);
    return l.tile.squares.flatMap((square) => {
      const at = to(square.at);
      const away = Math.hypot(at[0] - x, at[1] - z);
      if (away > REACH) return [];
      const great = square.great && { ...square.great, at: north(to(square.great.at)) };
      return [{ ...square, at: north(at), great, more: (away + (great ? 0 : GREAT)) / WALK }];
    });
  });
  const plain = squares.some((s) => !s.great);
  const { homes } = plain ? standing(laid, [x, z], REACH + SEEN, year, looks) : { homes: [] };
  const houses = homes.map(([a, b, wide]): House => ({ at: north([a, b]), wide }));
  let [best, least] = [undefined as At | undefined, Number.POSITIVE_INFINITY];
  for (const square of squares.sort((a, b) => a.more - b.more)) {
    if (square.more >= least) break;
    const far = SEEN + Math.hypot(square.long, square.deep) / 2;
    const near = ({ at: [a, b] }: House): boolean => Math.hypot(a - square.at[0], b - square.at[1]) < far;
    const { spot, against } = spotOn(square, square.great ? [] : houses.filter(near));
    if ((square.great || against < POOR) && against + square.more < least)
      [best, least] = [[spot[0], -spot[1]], against + square.more];
  }
  return best;
}

/** So far from somebody a house of a village is looked for, in metres. */
const VILLAGE = 700;
/** A spot a little in front of a house of a village: one near by with few trees before it, so that it can be seen. */
export function before(laid: readonly Lies[], [sx, sz]: At, year: number, looks: Looks): At | undefined {
  const { homes, trees } = standing(laid, [sx, sz], VILLAGE, year, looks);
  let [best, least] = [undefined as At | undefined, Number.POSITIVE_INFINITY];
  for (const [x, z, wide] of homes) {
    // the eye comes from the south, so what stands there would hide the house
    const hides = ([a, b]: readonly number[]): boolean => Math.abs(a! - x) < 18 && b! > z + 4 && b! < z + 80;
    const hidden = trees.filter(hides).length + 2 * homes.filter(hides).length;
    const round = homes.filter(([a, b]) => b < z + 4 && Math.hypot(a - x, b - z + 25) < 45).length;
    const against = hidden * 2.5 - Math.min(round, 6) + Math.hypot(x - sx, z - sz) / 150;
    if (against < least) [best, least] = [[x - 3, z + wide / 2 + 9], against];
  }
  return best;
}

/** Whether a point of the net of a tile lies in water, or no further than so many metres from it. */
function wetAt({ cover, bank, aside, half }: Tile['ground'], k: number, room: number): boolean {
  if (cover[k * 4 + 3]! > 110 || bank[k]! < room) return true;
  for (let q = 0; q < 4; q++)
    if (half[k * 4 + q]! > 1 && Math.abs(aside[k * 4 + q]!) < half[k * 4 + q]! + room) return true;
  return false;
}
/** What there is at a spot, as the finest tile that has it tells. */
export interface Here {
  readonly high: number;
  readonly wet: boolean;
}
export function hereAt(laid: readonly Lies[], [sx, sz]: At): Here | undefined {
  let best: (Here & { readonly level: number }) | undefined;
  for (const { tile, off } of laid) {
    if (Math.hypot(off[0] - sx, off[2] - sz) >= tile.wide || (best && tile.level <= best.level)) continue;
    const { n, at } = tile.ground;
    let [near, k0] = [Number.POSITIVE_INFINITY, 0];
    for (let k = 0; k < n * n; k++) {
      const d = Math.hypot(at[k * 3]! + off[0] - sx, off[2] - at[k * 3 + 1]! - sz);
      if (d < near) [near, k0] = [d, k];
    }
    if (near < (tile.wide / n) * 1.5)
      best = { level: tile.level, high: at[k0 * 3 + 2]!, wet: wetAt(tile.ground, k0, 6) };
  }
  return best;
}

/** Tells of a country which of its patches people have their houses or tents on. */
export function homesBy(looks: Looks): (country: Setting) => readonly boolean[] {
  const known = new WeakMap<Setting, readonly boolean[]>();
  return (o) => {
    let found = known.get(o);
    if (!found) {
      const many = (n: number | readonly [number, number]): number => (typeof n === 'number' ? n : n[1]);
      found = o.patches.map((p) =>
        p.holds.some((h) => looks[h.kind]?.shape === 'house' && many(h.many) > 100),
      );
      known.set(o, found);
    }
    return found;
  };
}
/** From so far off a village draws whoever comes down, in metres, and so far they go for dry ground. */
export const HOME = 12_000;
const DRY = 6000;
/**
 * The nearest dry ground round a spot, and where people live, if there is any of that near by. `lived` says of a country which of
 * its patches people have their houses on. Without it nobody asks for them.
 */
export function round(
  laid: readonly Lies[],
  [sx, sz]: At,
  lived?: (country: Setting) => readonly boolean[],
): { readonly dry: At | undefined; readonly home: At | undefined } {
  let [dry, off] = [undefined as At | undefined, DRY];
  const homes: Vec[] = [];
  for (const { tile, off: o } of laid) {
    if (Math.hypot(o[0] - sx, o[2] - sz) > HOME + tile.wide) continue;
    const { n, at, whose, patch } = tile.ground;
    const has = lived && tile.settings.map((s) => s && lived(s));
    for (let k = 0; k < n * n; k++) {
      const [x, z] = [at[k * 3]! + o[0], o[2] - at[k * 3 + 1]!];
      const d = Math.hypot(x - sx, z - sz);
      if (d < off && !wetAt(tile.ground, k, 32)) [dry, off] = [[x, z], d];
      // a spot that is in the middle of one is as good as the next point of the net
      if (has && d < HOME && has[whose[k]!]?.[patch[k]!] && !wetAt(tile.ground, k, 12))
        homes.push(d < tile.wide / n ? [sx, sz, d] : [x, z, d]);
    }
  }
  // one with much around it is worth going further for than a hut on its own
  let [home, least] = [undefined as At | undefined, Number.POSITIVE_INFINITY];
  for (const [x, z, d] of homes.slice(0, 600)) {
    const many = homes.filter(([a, b]) => Math.hypot(x - a, z - b) < 260).length;
    const against = d / 1000 - Math.min(many, 10) * 0.6;
    if (against < least) [home, least] = [[x, z], against];
  }
  return { dry, home };
}
