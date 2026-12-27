import { seeded } from '@hkp/engine';
import { Maker, type Piece, type Shape, type Tint, times, type Vec } from '@hkp/solid';
import { type Copy, many } from '../levels/build.ts';
import { anywhere, grows, roll } from '../levels/chance.ts';
import type { Form } from './form.ts';
import { between, type Plane, reach } from './planes.ts';
import { tiles } from './tiles.ts';

/** Living cells, pressed against one another until each has a few flat sides and round corners. */
export interface Bodies {
  readonly wash: Tint;
  readonly inner: Tint;
  /** How thick their skin is, against their size. */
  readonly wall: number;
  /** The round thing in each of them, against the size of the cell. */
  readonly kernel?: { readonly size: number; readonly wash: Tint };
  /** Small things that lie about in the reader's one: how many, how large, how long against how wide, and their colour. */
  readonly holds?: readonly {
    readonly many: number;
    readonly size: number;
    readonly long: number;
    readonly wash: Tint;
    /** They lie like a cap over the kernel, on the side of the light. */
    readonly cap?: boolean;
  }[];
  /** How much flatter they are than wide. */
  readonly flat?: number;
}
const SIDE = 5;

const ballOf = (key: string, planes: readonly Plane[], at: Vec, rows: number, flat: number, k = 1): Shape => {
  const cols = Math.round(rows * 1.5);
  return new Maker()
    .skin(
      (i, j) => {
        const a = (i / rows) * Math.PI;
        const b = (j / cols) * Math.PI * 2;
        const n: Vec = [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
        const r = reach(planes, n, 9) * k;
        return [at[0] + n[0] * r, at[1] + n[1] * r, at[2] + n[2] * r * flat];
      },
      rows,
      cols,
      (i, j) => [(i / rows) * 3.1, (j / cols) * 4],
    )
    .shape(key);
};
/** All of them in one shape, so that a sheet of cells is drawn at once. */
const joined = (key: string, all: readonly Shape[]): Shape => {
  const data = new Float32Array(all.reduce((n, s) => n + s.data.length, 0));
  let from = 0;
  for (const s of all) {
    data.set(s.data, from);
    from += s.data.length;
  }
  return { key, version: 0, data };
};

export const bodies =
  (how: Bodies): Form =>
  ({ id, seed }) => {
    const random = seeded(seed + 401);
    const flat = how.flat ?? 1;
    const grid = (z: number): { at: Vec; weight: number }[] =>
      Array.from({ length: SIDE * SIDE }, (_, i) => ({
        at: [
          (i % SIDE) - 2 + (random() - 0.5) * 0.45,
          Math.floor(i / SIDE) - 2 + (random() - 0.5) * 0.45,
          z + (random() - 0.5) * 0.35,
        ],
        weight: random() * 0.12,
      }));
    const top = grid(-0.06);
    const deep = grid(-0.98);
    const middle = Math.floor((SIDE * SIDE) / 2);
    top[middle] = { at: [0.03, -0.02, -0.06], weight: 0.12 };
    const round = [...top, ...deep].flatMap((p) =>
      [-1, 0, 1].flatMap((i) =>
        [-1, 0, 1].map((j) => ({ ...p, at: [p.at[0] + i * SIDE, p.at[1] + j * SIDE, p.at[2]] as Vec })),
      ),
    );
    const planesOf = (p: (typeof top)[number]): Plane[] => [
      ...between(p.at, p.weight, round).map(({ n, d }) => ({ n, d: d * 0.965 })),
      { n: [0, 0, 1], d: 0.52 },
    ];
    const lot = (rows: number, name: string): { all: Shape; rest: Shape } => {
      const each = top.map((p, i) => ballOf(`${id}/${name}/${i}`, planesOf(p), p.at, rows, flat));
      const low = deep.map((p, i) =>
        ballOf(`${id}/${name}/deep${i}`, planesOf(p), p.at, Math.round(rows * 0.7), flat),
      );
      return {
        all: joined(`${id}/${name}/all`, [...each.filter((_, i) => i !== middle), ...low]),
        rest: joined(`${id}/${name}/rest`, [each[middle]!]),
      };
    };
    const [near, far] = [lot(18, 'near'), lot(8, 'far')];
    const own = ballOf(`${id}/own`, planesOf(top[middle]!), [0, 0, 0], 26, flat);
    const lining = ballOf(`${id}/lining`, planesOf(top[middle]!), [0, 0, 0], 22, flat, 1 - how.wall);
    const places = tiles(id, SIDE, 5);
    // what lies about in the cell keeps clear of the kernel, and of the way that the reader takes
    const holds = (how.holds ?? []).map((h, n) => {
      const copies: Copy[] = [];
      const least = (how.kernel?.size ?? 0.16) * 1.12;
      for (let i = 0; copies.length < h.many && i < h.many * 30; i++) {
        const way = anywhere(roll(i, n, seed + 1), roll(i, n, seed + 2));
        if (h.cap && way[0] * -0.5 + way[1] * 0.62 + way[2] * 0.6 < 0.55) continue;
        const r = h.cap
          ? least + 0.05 * roll(i, n, seed + 3)
          : least + (0.45 - least) * roll(i, n, seed + 3) ** 0.6;
        const at = times(way, r);
        if (Math.hypot(at[0], at[1]) < h.size * 1.4 && at[2] > 0) continue;
        if (copies.some((c) => Math.hypot(c.at[0] - at[0], c.at[1] - at[1], c.at[2] - at[2]) < h.size * 1.5))
          continue;
        const [x, y, z] = anywhere(roll(i, n, seed + 4), roll(i, n, seed + 5));
        const a = roll(i, n, seed + 6) * Math.PI;
        copies.push({
          at,
          size: h.size * (0.75 + 0.5 * roll(i, n, seed + 7)),
          spin: [x * Math.sin(a), y * Math.sin(a), z * Math.sin(a), Math.cos(a)],
        });
      }
      return { ...h, data: many(`${id}/holds${n}`, copies) };
    });
    const bean = grainOf(`${id}/bean`);
    return (seen) => {
      const { all, others } = places(seen);
      const close = seen.tall < 7 ? near : far;
      const open = grows(2.6, 1.05, seen.tall);
      const pieces: Piece[] = [
        { shape: close.all, many: all, wash: how.wash, outline: 0.9 },
        { shape: close.rest, many: others, wash: how.wash, outline: 0.9 },
        {
          ...{ shape: own, at: top[middle]!.at, wash: how.wash, skin: open ? 'glass' : 'plain' },
          ...{ how: [open * 1.05, 1, open ? 0.03 : 0, 0], outline: open ? 0 : 0.9 },
        },
      ];
      if (open)
        pieces.push(
          {
            ...{ shape: lining, at: top[middle]!.at, wash: how.inner, skin: 'glass' },
            ...{ how: [open * 1.12, 1, 0.03, 0], outline: 0 },
          },
          ...holds.map(
            (h): Piece => ({
              ...{ shape: bean, size: [1, 1, h.long], many: h.data, wash: h.wash },
              ...{ skin: h.long > 1.2 ? 'bands' : 'plain', how: [0.8, 0, 0, 0], fine: h.size, outline: 0.8 },
            }),
          ),
        );
      return pieces;
    };
  };
const grainOf = (key: string): Shape =>
  new Maker()
    .skin(
      (i, j) => {
        const a = (i / 10) * Math.PI;
        const b = (j / 14) * Math.PI * 2;
        return [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
      },
      10,
      14,
      (i, j) => [(i / 10) * Math.PI, (j / 14) * 3.7],
    )
    .shape(key);
