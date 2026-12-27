import { bead, type Many, type Piece, unit, type Vec } from '@hkp/solid';
import start from '../data/water.json' with { type: 'json' };
import { pip } from '../levels/build.ts';
import { grows } from '../levels/chance.ts';
import type { Kind } from '../levels/electrons.ts';
import { COLOUR, SIZE } from './atoms.ts';
import type { Matter, Placed } from './matter.ts';
import { HYDROGEN, OXYGEN, Pool, type Start } from './pool.ts';
import { sight } from './tiles.ts';

/** So many picoseconds go by in a second when the whole crowd is seen. From closer by it is less, so that one can follow. */
const PACE = 0.13;
/** Between these heights of the page the molecule that the reader goes to is turned to lie as it does in what comes next. */
const [LOOSE, HELD] = [24, 11];
/** They are cut off so high above it, and come and go over so much. */
const [CUT, SOFT] = [1.1, 1];
type Turn = readonly [x: number, y: number, z: number, w: number];

/** The molecule as it lies when the reader comes near: the oxygen is the point, and both hydrogens show. */
const LYING: Turn = [0.27, -0.3, 0.36, 0.84];
const times = (a: Turn, b: Turn): Turn => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const long = (q: Turn): Turn => {
  const l = Math.hypot(...q);
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
const turned = (q: Turn, [x, y, z]: Vec): Vec => {
  const [tx, ty, tz] = [2 * (q[1] * z - q[2] * y), 2 * (q[2] * x - q[0] * z), 2 * (q[0] * y - q[1] * x)];
  return [
    x + q[3] * tx + q[1] * tz - q[2] * ty,
    y + q[3] * ty + q[2] * tx - q[0] * tz,
    z + q[3] * tz + q[0] * ty - q[1] * tx,
  ];
};
const FREE: Turn = [0, 0, 0, 1];

/** Water with its molecules on the move. Everything is seen from one of them, and goes with it. */
export function water(which: 'fresh' | 'sea'): Matter {
  const lying = long(LYING);
  const bonds = [1, -1].map((side) => unit(turned(lying, [side * HYDROGEN[0], 0, HYDROGEN[2] - OXYGEN[2]])));
  let around: Placed[] = [];
  return {
    kind: 'O',
    bonds,
    round: (far) => around.filter((a) => Math.hypot(...a.at) < far),
    form: ({ id, seed }) => {
      const pool = new Pool(start[which] as unknown as Start, seed);
      const [A, B, C] = pool.box;
      const [W, P] = [pool.waters, pool.points];
      const before = P.slice();
      const kinds: Kind[] = Array.from({ length: P.length / 3 }, (_, i) =>
        i < W * 3 ? (i % 3 ? 'H' : 'O') : pool.ion(i - W * 3),
      );
      const sorts = [...new Set(kinds)];
      const sets = sorts.map((kind) => ({
        kind,
        which: kinds.flatMap((k, i) => (k === kind ? [i] : [])),
        data: new Float32Array(0),
      }));
      const middle = Math.max(
        0,
        // one that is well away from the ions
        Array.from({ length: W }, (_, i) => i).findIndex((i) => {
          for (let k = W * 9; k < P.length; k += 3) {
            const d = [0, 1, 2].map((n) => P[i * 9 + n]! - P[k + n]!);
            if (Math.hypot(...d.map((x, n) => x - pool.box[n]! * Math.round(x / pool.box[n]!))) < 6)
              return false;
          }
          return true;
        }),
      );
      let from: Vec | undefined;
      let late = 0;
      let version = 0;
      return (seen) => {
        const { tall, dt } = seen;
        late += Math.min(dt, 0.1) * PACE * Math.min(1.2, (tall / LOOSE) ** 1.5);
        for (let n = 0; late >= Pool.STEP; n++) {
          late -= Pool.STEP;
          if (n > 1) continue;
          before.set(P);
          pool.step();
        }
        // each point is between where it was and where it goes
        const u = late / Pool.STEP;
        const at = (k: number): number => before[k]! + (P[k]! - before[k]!) * u;
        const o = middle * 9;
        const own: Vec = [at(o), at(o + 1), at(o + 2)];
        const held = grows(LOOSE, HELD, tall);
        const slow = 1 - Math.exp(-Math.min(dt, 0.1) / 1.6);
        from = from
          ? (from.map((x, n) => {
              const y = x + (own[n]! - x) * slow;
              return y + (own[n]! - y) * held;
            }) as unknown as Vec)
          : own;
        // how it is turned now, and the turn that makes it lie as it should
        const q = pool.spin.subarray(middle * 4, middle * 4 + 4);
        let back = times(lying, [-q[0]!, -q[1]!, -q[2]!, q[3]!]);
        if (back[3] < 0) back = [-back[0], -back[1], -back[2], -back[3]];
        const turn = long(FREE.map((x, n) => x + (back[n]! - x) * held) as unknown as Turn);
        const reach = sight(seen, tall * 0.35);
        const [ni, nj] = [Math.ceil(reach / A - 0.5), Math.ceil(reach / B - 0.5)];
        const deep = held ? 2 : 1;
        const copies = (2 * Math.max(1, ni) + 1) * (2 * Math.max(1, nj) + 1) * deep * 2;
        version++;
        around = [];
        // the matrix of the turn, as there are many to be turned
        const [ex, ey, ez] = [turned(turn, [1, 0, 0]), turned(turn, [0, 1, 0]), turned(turn, [0, 0, 1])];
        const pieces: Piece[] = sets.map((set) => {
          const size = SIZE[set.kind];
          if (set.data.length < set.which.length * copies * 8)
            set.data = new Float32Array(set.which.length * copies * 8);
          let count = 0;
          for (const i of set.which) {
            const k = i * 3;
            // a hydrogen goes where its oxygen goes
            const m = i < W * 3 ? Math.floor(i / 3) * 9 : k;
            const [mx, my, mz] = [at(m) - from![0], at(m + 1) - from![1], at(m + 2) - from![2]];
            const [bx, by, bz] = [A * Math.round(mx / A), B * Math.round(my / B), C * Math.round(mz / C)];
            const [x0, y0, z0] = [
              at(k) - from![0] - bx,
              at(k + 1) - from![1] - by,
              at(k + 2) - from![2] - bz,
            ];
            const [cx, cy, cz] = [mx - bx, my - by, mz - bz];
            for (let a = -Math.max(1, ni); a <= Math.max(1, ni); a++)
              for (let b = -Math.max(1, nj); b <= Math.max(1, nj); b++)
                for (let c = -deep; c < deep; c++) {
                  const [X, Y, Z] = [cx + a * A, cy + b * B, cz + c * C];
                  const high = X * ex[2] + Y * ey[2] + Z * ez[2];
                  if (high > CUT || high < -C || Math.hypot(X, Y, Z) > reach) continue;
                  const [x, y, z] = [x0 + a * A, y0 + b * B, z0 + c * C];
                  const p: Vec = [
                    x * ex[0] + y * ey[0] + z * ez[0],
                    x * ex[1] + y * ey[1] + z * ez[1],
                    x * ex[2] + y * ey[2] + z * ez[2],
                  ];
                  const there = Math.min(1, (CUT - high) / SOFT);
                  set.data.set([p[0], p[1], p[2], size * there, 0, 0, 0, 1], count * 8);
                  count++;
                  if (there === 1 && Math.hypot(...p) < 6) around.push({ kind: set.kind, at: p });
                }
          }
          const many: Many = { key: `${id}/${set.kind}`, version, data: set.data, count };
          return { shape: tall < 13 ? bead : pip, wash: COLOUR[set.kind], fine: 0.75, many };
        });
        return pieces;
      };
    },
  };
}
