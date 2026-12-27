import { seeded } from '@hkp/engine';
import { lerp, Maker, type Piece, type Tint, unit, type Vec } from '@hkp/solid';
import type { Form } from './form.ts';
import { between, fieldOf, type Plane, reach } from './planes.ts';
import { tiles } from './tiles.ts';

/** Hollow cells side by side, cut across, as in wood and cork. The reader goes into the wall between two of them. */
export interface Tubes {
  readonly wash: Tint;
  /** What the walls look like further down, and the dark at the bottom. */
  readonly inner: Tint;
  readonly dark: Tint;
  /** How thick a wall is, against how wide a cell is. */
  readonly wall: number;
  /** How far the cells stand from even rows, from 0 to 1. */
  readonly loose: number;
  /** How deep one looks into them. */
  readonly deep: number;
}
const SIDE = 8;
/** The cut stands a little higher than the point that the reader goes to. */
const TOP = 0.03;

export const tubes =
  (how: Tubes): Form =>
  ({ id, seed }) => {
    const random = seeded(seed + 301);
    const points = Array.from({ length: SIDE * SIDE }, (_, i) => {
      const j = Math.floor(i / SIDE);
      return {
        at: [
          (i % SIDE) + (j % 2 ? 0.5 : 0) + (random() - 0.5) * how.loose,
          j + (random() - 0.5) * how.loose,
          0,
        ] as Vec,
        weight: random() * 0.35 * how.loose,
      };
    });
    const round = points.flatMap((p) =>
      [-1, 0, 1].flatMap((i) =>
        [-1, 0, 1].map((j) => ({ ...p, at: [p.at[0] + i * SIDE, p.at[1] + j * SIDE, 0] as Vec })),
      ),
    );
    // the reader comes to the middle of the wall between these two
    const [one, two] = [points[3 * SIDE + 3]!, points[3 * SIDE + 4]!];
    const wall = between(one.at, one.weight, [two])[0]!;
    const here: Vec = [one.at[0] + wall.n[0] * wall.d, one.at[1] + wall.n[1] * wall.d, 0];
    const [rims, insides] = [new Maker(), new Maker()];
    const quad = (m: Maker, q: readonly (readonly [Vec, Vec, readonly [number, number], Vec])[]): void => {
      for (const i of [0, 1, 2, 0, 2, 3]) m.corner(q[i]![0], q[i]![1], q[i]![1], q[i]![2], q[i]![3]);
    };
    const up: Vec = [0, 0, 1];
    for (const p of points) {
      const planes: Plane[] = between(p.at, p.weight, round);
      const thinner = planes.map(({ n, d }) => ({ n, d: Math.max(0.08, d - how.wall / 2) }));
      const at = (v: Vec, z: number): Vec => [p.at[0] - here[0] + v[0], p.at[1] - here[1] + v[1], z];
      // the border goes from corner to corner, and the hollow in it is round
      const field = fieldOf(planes);
      const border = field.flatMap((a, i) => {
        const b = field[(i + 1) % field.length]!;
        const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.2));
        return Array.from({ length: n }, (_, k) => lerp(a, b, k / n));
      });
      const hollow = border.map((v): Vec => {
        const way = unit(v);
        const r = reach(thinner, way, 9);
        return [way[0] * r, way[1] * r, 0];
      });
      const cut = (v: Vec): readonly [number, number] => [v[0] * 0.8 + v[1] * 0.6, v[1] * 0.8 - v[0] * 0.6];
      let run = 0;
      border.forEach((v, i) => {
        const k = (i + 1) % border.length;
        const [a, b, c, d] = [at(v, TOP), at(border[k]!, TOP), at(hollow[k]!, TOP), at(hollow[i]!, TOP)];
        // a line where two cells meet, and one round the hollow
        quad(rims, [
          [a, up, cut(a), [0, 1, 9]],
          [b, up, cut(b), [0, 1, 9]],
          [c, up, cut(c), [1, 0, 9]],
          [d, up, cut(d), [1, 0, 9]],
        ]);
        const [m, n] = [unit(hollow[i]!), unit(hollow[k]!)];
        const [e, f] = [at(hollow[i]!, TOP - how.deep), at(hollow[k]!, TOP - how.deep)];
        const next = run + Math.hypot(c[0] - d[0], c[1] - d[1]) * 0.8;
        quad(insides, [
          [d, [-m[0], -m[1], 0], [d[2], run], [9, 9, 9]],
          [c, [-n[0], -n[1], 0], [c[2], next], [9, 9, 9]],
          [f, [-n[0], -n[1], 0], [f[2], next], [9, 9, 9]],
          [e, [-m[0], -m[1], 0], [e[2], run], [9, 9, 9]],
        ]);
        run = next;
      });
    }
    // it is dark at the bottom
    const floor = new Maker()
      .face(
        [
          [-90, -90, TOP - how.deep],
          [90, -90, TOP - how.deep],
          [90, 90, TOP - how.deep],
          [-90, 90, TOP - how.deep],
        ],
        [0, 0, -99],
        [
          [0.8, 0.6, 0],
          [-0.6, 0.8, 0],
        ],
      )
      .shape(`${id}/floor`);
    const [rim, inside] = [rims.shape(`${id}/rims`), insides.shape(`${id}/insides`)];
    const places = tiles(id, SIDE, 4);
    return (seen) => {
      const { all } = places(seen);
      const pieces: Piece[] = [
        { shape: floor, wash: how.dark, outline: 0 },
        { shape: inside, many: all, wash: how.inner, outline: 0 },
        { shape: rim, many: all, wash: how.wash, outline: 0 },
      ];
      return pieces;
    };
  };
