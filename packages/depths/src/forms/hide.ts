import { add, Maker, type Piece, type Shape, type Tint, times, unit, type Vec } from '@hkp/solid';
import { grows, roll } from '../levels/chance.ts';
import type { Form } from './form.ts';
import { tiles } from './tiles.ts';

/** A skin from above: little fields, with furrows between them where it folds. */
export interface Hide {
  readonly wash: Tint;
  /** How deep the furrows are and how wide, against a field. */
  readonly deep: number;
  readonly wide: number;
  /** How far the middle of a field stands out. */
  readonly dome: number;
  /** How many of the fields are cut in two, so that they have three sides. */
  readonly halves?: number;
  /** How far the corners lie from an even net. */
  readonly loose?: number;
  /** How much longer than wide they are, up the page. */
  readonly tall?: number;
  /** No line is drawn in the furrows. */
  readonly soft?: boolean;
  /** How high the top of the reader's field lies, so that what comes next can lie under it. */
  readonly high?: number;
}

/** The net repeats after so far. Its furrows run two ways, and a field is as wide as one and a bit. */
const SIDE = 6;
/** So many corners go round one field when it is seen from close by, on each side of it. */
const [NEAR, FAR] = [6, 2];
const wrap = (a: number, n: number): number => ((a % n) + n) % n;

/** The corner that two furrows make, and a number for it that is the same in every piece that repeats. */
const corner = (a: number, b: number, loose: number, tall: number, seed: number): Vec => {
  const [i, j] = [wrap(a + b, 10), wrap(a - b, 6)];
  return [
    0.6 * (a + b) + (roll(i, j, seed + 1) - 0.5) * loose,
    (a - b + (roll(i, j, seed + 2) - 0.5) * loose * 1.3) * tall,
    0,
  ];
};
/** A furrow from one corner to the next. It is never quite straight, and not everywhere as deep. */
interface Side {
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
}

export const hide =
  (how: Hide): Form =>
  ({ id, seed }) => {
    const { loose = 0.5, tall: high = 1 } = how;
    const at = (a: number, b: number): Vec => corner(a, b, loose, high, seed);
    /** The places along a side, with how deep the furrow is at each. */
    const along = ({ from, to }: Side, n: number): Vec[] => {
      // both fields that share a side ask for it, one of them from the other end
      const back = from[0] + from[1] * 0.1 > to[0] + to[1] * 0.1;
      const [p, q] = back ? [to, from] : [from, to];
      const key = [wrap(p[0] + p[1], 10), wrap(p[0] - p[1], 6), q[0] - p[0] + 3 * (q[1] - p[1])] as const;
      const [a, b] = [at(...p), at(...q)];
      const across = unit([a[1] - b[1], b[0] - a[0], 0]);
      const own = roll(key[0] * 7 + key[1], key[2], seed + 3);
      const slant = p[0] !== q[0] && p[1] !== q[1];
      const deep = how.deep * (slant ? 0.3 + 0.3 * own : 0.55 + 0.45 * own);
      const out = Array.from({ length: n + 1 }, (_, i): Vec => {
        const u = i / n;
        const w =
          Math.sin(u * Math.PI) *
          ((roll(key[0] * 7 + key[1], key[2], seed + 4) - 0.5) * 0.22 +
            Math.sin(u * 9 + 6 * own) * 0.03 * (n > 3 ? 1 : 0));
        const full = how.deep + (deep - how.deep) * Math.sin(u * Math.PI) ** 0.5;
        const [x, y] = add(add(times(a, 1 - u), b, u), across, w);
        return [x, y, -full];
      });
      return back ? out.reverse() : out;
    };
    const middle = times(add(add(at(0, 0), at(1, 0)), add(at(1, 1), at(0, 1))), 0.25);
    /** How far the reader's field stands out, which is the first one. */
    let base: number | undefined;
    const field = (m: Maker, sides: readonly Side[], n: number, which: number): void => {
      const rim = sides.flatMap((s) => along(s, n).slice(0, -1)).map((p) => add(p, middle, -1));
      const heart = times(
        rim.reduce<Vec>((s, p) => add(s, p), [0, 0, 0]),
        1 / rim.length,
      );
      const size = rim.reduce((s, p) => s + Math.hypot(p[0] - heart[0], p[1] - heart[1]), 0) / rim.length;
      const tall = how.dome * size * (0.7 + 0.6 * roll(which, 5, seed));
      base ??= tall - (how.high ?? 0);
      const low = base;
      const slope = how.deep / how.wide;
      const angle = 0.75 + (roll(which, 6, seed) - 0.5) * 0.9;
      const cut = (p: Vec): readonly [number, number] => [
        p[0] * Math.sin(angle) + p[1] * Math.cos(angle),
        p[0] * Math.cos(angle) - p[1] * Math.sin(angle),
      ];
      // from the bottom of the furrow up its wall, and then over the field to its middle
      const rings = [0, how.wide / size, Math.min(0.8, how.wide / size + 0.3)];
      const place = (p: Vec, r: number): Vec => {
        const k = rings[r]!;
        const [x, y] = [p[0] + (heart[0] - p[0]) * k, p[1] + (heart[1] - p[1]) * k];
        return [x, y, (r ? tall * (1 - (1 - k) ** 2) - (r > 1 ? 0 : how.deep * 0.12) : p[2]) - low];
      };
      const facing = (p: Vec, r: number): Vec => {
        const out = unit([p[0] - heart[0], p[1] - heart[1], 0]);
        const tilt = r ? (2 * tall * (1 - rings[r]!)) / size + (r > 1 ? 0 : slope * 0.35) : slope;
        return unit([out[0] * tilt, out[1] * tilt, 1]);
      };
      const top: Vec = [heart[0], heart[1], tall - low];
      for (let i = 0; i < rim.length; i++) {
        const [p, q] = [rim[i]!, rim[(i + 1) % rim.length]!];
        for (let r = 0; r < 2; r++) {
          const c = [
            [p, r, 0],
            [q, r, 0],
            [q, r + 1, 1],
            [p, r, 0],
            [q, r + 1, 1],
            [p, r + 1, 1],
          ] as const;
          for (const [v, ring, high] of c) {
            const to = place(v, ring);
            const f = facing(v, ring);
            m.corner(to, f, f, cut(to), r || how.soft ? [9, 9, 9] : [high, 8, 8]);
          }
        }
        for (const v of [p, q, undefined]) {
          const to = v ? place(v, 2) : top;
          const f: Vec = v ? facing(v, 2) : [0, 0, 1];
          m.corner(to, f, f, cut(to));
        }
      }
    };
    const sidesOf = (a: number, b: number): Side[][] => {
      const [p, q, r, s] = [
        [a, b],
        [a + 1, b],
        [a + 1, b + 1],
        [a, b + 1],
      ] as const;
      const own = !wrap(a + b, 10) && !wrap(a - b, 6);
      const cut = !own && roll(wrap(a + b, 10), wrap(a - b, 6), seed + 7) < (how.halves ?? 0.4);
      // they go round against the clock
      if (!cut)
        return [
          [
            { from: p, to: s },
            { from: s, to: r },
            { from: r, to: q },
            { from: q, to: p },
          ],
        ];
      return [
        [
          { from: p, to: s },
          { from: s, to: r },
          { from: r, to: p },
        ],
        [
          { from: p, to: r },
          { from: r, to: q },
          { from: q, to: p },
        ],
      ];
    };
    const piece = (name: string, n: number): Shape => {
      const m = new Maker();
      // the reader's field is the first
      let which = 0;
      for (const sides of sidesOf(0, 0)) field(m, sides, n, which++);
      for (let s = -5; s < 5; s++)
        for (let d = -3; d < 3; d++) {
          if ((s + d) % 2 || (!s && !d)) continue;
          for (const sides of sidesOf((s + d) / 2, (s - d) / 2)) field(m, sides, n, which++);
        }
      return m.shape(`${id}/${name}`);
    };
    const [near, far] = [piece('near', NEAR), piece('far', FAR)];
    const places = tiles(id, SIDE, 9, [1, high, 1]);
    return (seen) => [
      {
        shape: seen.tall < 9 ? near : far,
        many: places(seen).all,
        wash: how.wash,
        outline: 0,
        fine: 1.2,
      } satisfies Piece,
    ];
  };

/** Hairs that lie over a skin, each out of a pore of its own. Lengths are against the size of the thing. */
export interface Hairs {
  readonly wash: Tint;
  readonly thick: number;
  readonly long: number;
  /** How far it is from one to the next. */
  readonly every: number;
  /** The colour of the pores, where that is not the colour of the hairs. Without a skin there are none. */
  readonly pore?: Tint | false;
  /** Which way they lie, and how far they turn from that. */
  readonly way?: readonly [toward: number, loose: number];
  /** How far they rise from the skin, against their length. */
  readonly rise?: number;
  /** Several hairs in place of one, so that they have to be simple. */
  readonly dense?: boolean;
}
const [SORTS, MOST] = [3, 46];

export const hairs =
  (how: Hairs): Form =>
  ({ id, seed }) => {
    const shapes = Array.from({ length: SORTS }, (_, n) => {
      const swing = (roll(n, 1, seed) - 0.5) * (how.dense ? 0.16 : 0.5);
      const rise = how.rise ?? 0.34;
      const parts = how.dense ? 6 : 12;
      return new Maker()
        .tube(
          Array.from({ length: parts + 1 }, (_, i) => {
            const u = i / parts;
            const thick = how.thick * 0.5 * Math.min(1, 1.12 - u ** 2) * (i ? 1 : 1.3);
            return {
              at: [
                how.long * u,
                how.long * swing * u * u,
                how.long * rise * (u - 0.88 * u * u) - how.thick * 1.5 * (i ? 0 : 1),
              ] as Vec,
              tall: thick,
              wide: thick,
            };
          }),
          [0, 0, 1],
          how.dense ? 5 : 6,
        )
        .shape(`${id}/hair${n}`);
    });
    const [toward, free] = how.way ?? [-0.7, 0.9];
    const pit = new Maker()
      .skin(
        (i, j) => {
          const a = (j / 16) * Math.PI * 2;
          const r = [1.5, 1.15, 0.7, 0][i]! * how.thick;
          return [Math.cos(a) * r, Math.sin(a) * r, [0, 0.35, -0.2, -0.9][i]! * how.thick];
        },
        3,
        16,
        (i, j) => [i, j * 0.2],
      )
      .shape(`${id}/pit`);
    const spots: { at: Vec; far: number; turn: number; size: number; sort: number }[] = [];
    for (let i = -MOST; i <= MOST; i++)
      for (let j = -MOST; j <= MOST; j++) {
        const at: Vec = [
          (i + 0.5 + (roll(i, j, seed + 1) - 0.5) * 0.9) * how.every,
          (j + 0.5 + (roll(i, j, seed + 2) - 0.5) * 0.9) * how.every,
          0,
        ];
        spots.push({
          at,
          far: Math.hypot(at[0], at[1]),
          turn: toward + free * (roll(i, j, seed + 3) - 0.5 + 0.39 * Math.sin((i + 2 * j) * 0.12 + seed)),
          size: 0.6 + 0.8 * roll(i, j, seed + 4),
          sort: Math.floor(roll(i, j, seed + 5) * SORTS),
        });
      }
    spots.sort((a, b) => a.far - b.far);
    const lots = shapes.map((shape, n) => {
      const own = spots.filter((s) => s.sort === n);
      const data = new Float32Array(own.length * 8);
      own.forEach((s, i) => {
        data.set([...s.at, s.size, 0, 0, Math.sin(s.turn / 2), Math.cos(s.turn / 2)], i * 8);
      });
      return { shape, far: own.map((s) => s.far), many: { key: `${id}/at${n}`, version: 0, data } };
    });
    return ({ tall, wide, px }) => {
      const reach = Math.hypot(tall, wide) * 0.5 + how.long * 1.4;
      // a hair never gets thinner on the page than a fine line
      const fat = Math.max(1, 1.3 / (how.thick * px));
      const pores = how.pore === false ? 0 : grows(90 * how.thick, 45 * how.thick, tall);
      return lots.flatMap(({ shape, far, many }): Piece[] => {
        const beyond = far.findIndex((r) => r > reach);
        const seen = { ...many, count: beyond < 0 ? far.length : beyond };
        const hair: Piece = {
          ...{ shape, many: seen, wash: how.wash, size: [1, fat, fat] },
          ...{ fine: how.thick * 9, outline: fat > 1.6 ? 0 : 0.7 },
        };
        if (!pores) return [hair];
        return [hair, { shape: pit, many: seen, wash: how.pore || how.wash, outline: 0, fine: how.thick }];
      });
    };
  };
