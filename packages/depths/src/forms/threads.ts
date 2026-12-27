import { add, cross, dot, Maker, type Piece, type Shape, times, unit, type Vec } from '@hkp/solid';
import { type Copy, many } from '../levels/build.ts';
import { grows, roll } from '../levels/chance.ts';
import { chosen, type Form, type Tints } from './form.ts';
import { sight } from './tiles.ts';

/** Threads that lie beside one another, or go round one another, or over and under. They run across the page. */
export interface Threads {
  readonly tints: Tints;
  readonly lie: 'beside' | 'wound' | 'woven';
  /** How far they stray from a straight line, against their width. */
  readonly stray?: number;
  /** When they are wound: how far the outer ones are from the middle, and how far they turn while they go on by their width. */
  readonly round?: number;
  readonly turn?: number;
  /** What a thread is like on its outside: plates that lie over one another like tiles, strands of its own, or bands across it. */
  readonly skin?: 'tiles' | { readonly strands: number; readonly turn: number } | { readonly bands: number };
  /** How far it is from one to the next that lies beside it. */
  readonly apart?: number;
  /** How flat they are: how thick against how wide. */
  readonly flat?: number;
}

/** How far each way a thread is made. Seen from close by it need not be so long. */
const [HALF, CLOSE] = [26, 12];
type Line = (x: number) => Vec;
/** A ring round a thread: where it is, and how far out it goes and how far it is from an edge in each direction. */
interface Ring {
  readonly x: number;
  readonly on?: (a: number) => number;
  readonly reach: (a: number) => number;
  readonly edge: (a: number) => number;
  /** How far the first of its corners is turned round the thread. */
  readonly turn?: number;
  /** How far its outside leans on along the thread. Without it that is worked out from the rings beside it. */
  readonly tilt?: number;
}

/** One thread along a line, with its relief. */
function thread(key: string, line: Line, rings: readonly Ring[], cols: number, flat: number): Shape {
  const m = new Maker();
  const rows = rings.length - 1;
  const frames = rings.map(({ x }) => {
    const p = line(x);
    const t = unit(add(line(x + 0.05), line(x - 0.05), -1));
    const s = unit(add([0, 1, 0], t, -t[1]));
    return { p, t, s, u: cross(t, s), x };
  });
  const P = rings.map(({ on, reach, edge, tilt, turn = 0 }, i) => {
    const { p, t, s, u, x } = frames[i]!;
    return Array.from({ length: cols }, (_, j) => {
      const a = (j / cols) * Math.PI * 2 + turn;
      const r = reach(a) * 0.5;
      const out = add(times(s, Math.cos(a) * r), u, Math.sin(a) * r * flat);
      const at = add(on ? line(x + on(a)) : p, out);
      const lean = tilt === undefined ? undefined : unit(add(unit(out), t, tilt));
      return { p: at, edge: edge(a), n: lean };
    });
  });
  const N = P.map((ring, i) =>
    ring.map(({ p, n }, j) => {
      if (n) return n;
      const along = add(P[Math.min(rows, i + 1)]![j]!.p, P[Math.max(0, i - 1)]![j]!.p, -1);
      const round = add(ring[(j + 1) % cols]!.p, ring[(j + cols - 1) % cols]!.p, -1);
      const v = unit(cross(round, along));
      return dot(v, add(p, frames[i]!.p, -1)) < 0 ? times(v, -1) : v;
    }),
  );
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const k = (j + 1) % cols;
      for (const [a, b, c] of [
        [i, j, j],
        [i + 1, k, j + 1],
        [i + 1, j, j],
        [i, j, j],
        [i, k, j + 1],
        [i + 1, k, j + 1],
      ] as const) {
        const q = P[a]![b]!;
        m.corner(q.p, N[a]![b]!, N[a]![b]!, [frames[a]!.x, (c / cols) * 1.6], [q.edge, 8, 8]);
      }
    }
  return m.shape(key);
}

/** How many corners go round it. */
const colsOf = (skin: Threads['skin'], near: boolean): number =>
  !skin
    ? near
      ? 18
      : 9
    : typeof skin === 'object' && 'strands' in skin
      ? skin.strands * (near ? 6 : 2)
      : near
        ? 32
        : 12;
/** How long a plate of a hair is, against how thick the hair is. */
const PLATE = 0.62;
const even = (half: number, n: number): number[] =>
  Array.from({ length: n + 1 }, (_, i) => half * (2 * (i / n) - 1));
/** The rings of a thread with some skin. From far off it has fewer of them. */
function ringsOf(skin: Threads['skin'], seed: number, near: boolean): readonly Ring[] {
  const half = near ? CLOSE : HALF;
  if (!skin) return even(half, near ? 60 : 46).map((x) => ({ x, reach: () => 1, edge: () => 9 }));
  if (skin !== 'tiles' && 'strands' in skin) {
    // the corners go round with the strands, so that there is one at the bottom of each groove
    return even(half, near ? 130 : 74).map((x) => {
      const turn = skin.turn * x;
      const w = (a: number): number => Math.abs(Math.sin((skin.strands * (a - turn)) / 2));
      return { x, turn, reach: (a) => 0.76 + 0.27 * w(a) ** 0.8, edge: (a) => w(a) / skin.strands };
    });
  }
  const long = skin === 'tiles' ? PLATE : skin.bands;
  const flat = (edge: number) => (): number => edge;
  // a whole number of them on each side, so that both shapes have them at the same places
  const each = Math.ceil(half / long);
  return Array.from({ length: 2 * each }, (_, i): Ring[] => {
    const k = i - each;
    const x = k * long;
    if (skin !== 'tiles')
      return [
        { x, reach: () => 1, edge: flat(0), tilt: -0.1 },
        { x: x + 0.28 * long, reach: () => 1.02, edge: flat(0.3), tilt: 0 },
        { x: x + 0.55 * long, reach: () => 1, edge: flat(0), tilt: 0.1 },
        { x: x + 0.55 * long, reach: () => 0.93, edge: flat(0.3), tilt: 0.35 },
        { x: x + long, reach: () => 0.93, edge: flat(0.3), tilt: -0.35 },
      ];
    // each plate rises to its free edge, which goes up and down round the hair
    const wave = (n: number, a: number): number => {
      const w = (i: number): number => a * [2, 5, 9][i]! + 6.3 * roll(n, i, seed + 5);
      return 0.12 * Math.sin(w(0)) + 0.07 * Math.sin(w(1)) + 0.03 * Math.sin(w(2));
    };
    const from: Ring = { x, on: (a) => wave(k, a), reach: () => 1, edge: flat(0.3), tilt: 0.75 };
    const to: Ring = { x: x + long, on: (a) => wave(k + 1, a), reach: () => 1.1, edge: flat(0), tilt: -0.1 };
    const middle: Ring = { x: x + long * 0.45, reach: () => 1.045, edge: flat(0.3), tilt: -0.1 };
    return near ? [from, middle, to] : [from, to];
  }).flat();
}

export const threads =
  (how: Threads): Form =>
  ({ id, seed }) => {
    const stray = how.stray ?? 0.12;
    const [R, turn] = [how.round ?? 6, how.turn ?? 0.05];
    const line = (k: number): Line => {
      if (how.lie === 'wound') return (x) => [x, R * Math.sin(turn * x), R * Math.cos(turn * x) - R];
      if (how.lie === 'woven') return (x) => [x, 0, 0.44 * (Math.cos((Math.PI * x) / PITCH) - 1)];
      const w = (n: number, x: number): number => {
        const f = 0.12 + 0.2 * roll(k, n, seed);
        const p = 6.3 * roll(k, n, seed + 1);
        return (
          stray *
          (Math.sin(x * f + p) - Math.sin(p) + 0.4 * (Math.sin(x * f * 2.7 + 2 * p) - Math.sin(2 * p)))
        );
      };
      return (x) => [x, w(1, x), 0.5 * w(2, x)];
    };
    const { skin, flat = 1 } = how;
    const kinds = how.lie === 'beside' ? 4 : 1;
    const shapes = Array.from({ length: kinds }, (_, k) => ({
      near: thread(`${id}/near${k}`, line(k), ringsOf(skin, seed + k, true), colsOf(skin, true), flat),
      far: thread(`${id}/far${k}`, line(k), ringsOf(skin, seed + k, false), colsOf(skin, false), flat),
    }));
    const sets: Copy[][] = Array.from({ length: kinds * how.tints.length }, () => []);
    const put = (n: number, shape: number, c: Copy): void => {
      sets[chosen(how.tints, roll(n, seed, 71)) * kinds + shape]!.push(c);
    };
    if (how.lie === 'beside')
      for (let layer = 0; layer < 3; layer++)
        for (let j = -20; j <= 20; j++) {
          if (!layer && !j) continue;
          const n = layer * 100 + j;
          const a = (roll(n, seed, 72) - 0.5) * 0.06 * Math.min(1, stray * 8);
          put(n, Math.floor(roll(n, seed, 73) * kinds), {
            at: [
              0,
              (j + (layer % 2) * 0.5) * (how.apart ?? 1.02) + (roll(n, seed, 74) - 0.5) * stray,
              (-layer * 0.86 + (roll(n, seed, 75) - 0.6) * 0.4 * Math.min(1, stray * 5)) * flat,
            ],
            size: 1 - 0.16 * roll(n, seed, 76),
            spin: [0, 0, Math.sin(a / 2), Math.cos(a / 2)],
          });
        }
    if (how.lie === 'wound')
      for (const [shell, r] of [R, R - 0.92].entries()) {
        if (r < 0.4 && shell) continue;
        const n = Math.max(2, Math.round((2 * Math.PI * r) / (R < 1.2 ? 1.5 : 1.04)));
        for (let i = 0; i < n; i++) {
          if (!shell && !i) continue;
          const a = (i / n + shell * 0.37) * 2 * Math.PI;
          const [s, c] = [Math.sin(a / 2), Math.cos(a / 2)];
          // turned about the middle of them all, which lies below the one that the reader goes to
          put(i + shell * 100, 0, {
            at: [0, -Math.sin(a) * R * (r / R), Math.cos(a) * R * (r / R) - R],
            size: 1,
            spin: [s, 0, 0, c],
          });
        }
      }
    if (how.lie === 'woven')
      for (let j = -18; j <= 18; j++) {
        if (j) put(j, 0, { at: [Math.abs(j % 2) * PITCH, j * PITCH, 0], size: 1 });
        // those that go the other way are under where these are over
        put(j + 50, 0, {
          at: [j * PITCH, (1 - Math.abs(j % 2)) * PITCH, 0],
          size: 1,
          spin: [0, 0, Math.SQRT1_2, Math.SQRT1_2],
        });
      }
    const lots = sets.map((copies, n) => {
      const far = copies.map(
        (c) => Math.abs(how.lie === 'woven' && c.spin ? c.at[0] : c.at[1]) - c.at[2] * 0.3,
      );
      const order = far.map((_, i) => i).sort((a, b) => far[a]! - far[b]!);
      return {
        far: order.map((i) => far[i]!),
        data: many(
          `${id}/${n}`,
          order.map((i) => copies[i]!),
        ),
        wash: how.tints[Math.floor(n / kinds)]![0],
        shape: shapes[n % kinds]!,
      };
    });
    return (seen) => {
      const reach = sight(seen, 2);
      const close = seen.tall < 8;
      const open = grows(1.7, 0.7, seen.tall);
      const pieces: Piece[] = lots.map(({ far, data, wash, shape }) => {
        const beyond = far.findIndex((r) => r > reach);
        return {
          ...{ shape: close ? shape.near : shape.far, wash, outline: 0.8, fine: 0.9 },
          many: { ...data, count: beyond < 0 ? far.length : beyond },
        };
      });
      pieces.push({
        ...{ shape: shapes[0]!.near, wash: how.tints[0]![0], skin: open ? 'glass' : 'plain' },
        ...{ how: [open * 1.45, 1, 0, 0], outline: Math.max(0, 0.8 - open * 3) },
      });
      return pieces;
    };
  };
/** How far it is from one thread of a cloth to the next. */
const PITCH = 1.22;
