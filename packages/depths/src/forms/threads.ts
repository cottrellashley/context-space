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
  /** What a thread is like on its outside: plates that lie over one another like tiles, or strands of its own. */
  readonly skin?: 'tiles' | { readonly strands: number; readonly turn: number };
  /** How flat they are: how thick against how wide. */
  readonly flat?: number;
}

const HALF = 26;
type Line = (x: number) => Vec;

/** One thread along a line, with its relief. `high` is how far its outside is from the line, against its half width. */
function thread(
  key: string,
  line: Line,
  rows: number,
  cols: number,
  flat: number,
  high: (x: number, a: number) => readonly [reach: number, edge: number],
): Shape {
  const m = new Maker();
  const at = (i: number): number => HALF * (2 * (i / rows) - 1);
  const frames = Array.from({ length: rows + 1 }, (_, i) => {
    const x = at(i);
    const p = line(x);
    const t = unit(add(line(x + 0.05), line(x - 0.05), -1));
    const s = unit(add([0, 1, 0], t, -t[1]));
    return { p, s, u: cross(t, s), x };
  });
  const ring = frames.map(({ p, s, u, x }) =>
    Array.from({ length: cols }, (_, j) => {
      const a = (j / cols) * Math.PI * 2;
      const [r, edge] = high(x, a);
      const out = add(times(s, Math.cos(a) * 0.5 * r), u, Math.sin(a) * 0.5 * r * flat);
      return { p: add(p, out), edge, a };
    }),
  );
  const normal = (i: number, j: number): Vec => {
    const along = add(ring[Math.min(rows, i + 1)]![j]!.p, ring[Math.max(0, i - 1)]![j]!.p, -1);
    const round = add(ring[i]![(j + 1) % cols]!.p, ring[i]![(j + cols - 1) % cols]!.p, -1);
    const n = unit(cross(round, along));
    const out = add(ring[i]![j]!.p, frames[i]!.p, -1);
    return dot(n, out) < 0 ? times(n, -1) : n;
  };
  const N = ring.map((r, i) => r.map((_, j) => normal(i, j)));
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
        const q = ring[a]![b]!;
        m.corner(q.p, N[a]![b]!, N[a]![b]!, [frames[a]!.x, (c / cols) * 1.6], [q.edge, 8, 8]);
      }
    }
  return m.shape(key);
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
    const skin = how.skin;
    const high = (x: number, a: number): readonly [number, number] => {
      if (skin === 'tiles') {
        // the free edge of each plate goes up and down round the thread
        const edge = 0.16 * Math.sin(a * 2 + 1.3) + 0.09 * Math.sin(a * 5 + x * 0.4) + 0.05 * Math.sin(a * 9);
        const u = ((((x + edge) / 0.62) % 1) + 1) % 1;
        return [1 + 0.07 * u, Math.min(u, 1 - u) * 0.62];
      }
      if (skin) {
        const w = Math.cos((skin.strands * (a - skin.turn * x)) / 2);
        return [0.84 + 0.18 * Math.abs(w), Math.abs(w) / skin.strands];
      }
      return [1, 9];
    };
    const fine = skin ? 3.2 : 1;
    const kinds = how.lie === 'beside' ? 4 : 1;
    const flat = how.flat ?? 1;
    const shapes = Array.from({ length: kinds }, (_, k) => ({
      near: thread(`${id}/near${k}`, line(k), Math.round(110 * fine), skin ? 40 : 18, flat, high),
      far: thread(`${id}/far${k}`, line(k), Math.round(46 * (skin ? 1.6 : 1)), skin ? 14 : 9, flat, high),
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
              (j + (layer % 2) * 0.5) * 1.02 + (roll(n, seed, 74) - 0.5) * stray,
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
