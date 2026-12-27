import { Maker, type Piece, type Shape, type Tint, unit, type Vec } from '@hkp/solid';
import { type Copy, many } from '../levels/build.ts';
import { grows, roll } from '../levels/chance.ts';
import { chosen, type Form, type Tints } from './form.ts';
import { sight } from './tiles.ts';

/** Flat plates that lie over one another like the tiles of a roof, such as scales, or the dead flakes of a skin. */
export interface Shingles {
  readonly tints: Tints;
  readonly edge: 'round' | 'six' | 'point';
  /** How far it is from one to the next along a row, and from one row to the next, against their width. */
  readonly step: readonly [along: number, down: number];
  /** How much each is lifted where it is free, and how domed it is. */
  readonly tip: number;
  readonly dome?: number;
  /** How far they lie from even rows, from 0 to 1. */
  readonly loose?: number;
  /** Rings that show how it grew, or a ridge along its middle. */
  readonly mark?: 'rings' | 'ridge';
  /** How high they lie, so that what comes next can lie under them. */
  readonly high?: number;
}
const [ACROSS, RINGS, ROUND] = [26, 10, 30];

/** How far its edge is in a direction, with its free end down. */
const reachOf = (edge: Shingles['edge'], a: number): number => {
  if (edge === 'six') {
    const w = ((((a + Math.PI / 6) % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3)) - Math.PI / 6;
    return 0.52 / Math.cos(w);
  }
  if (edge === 'point') {
    const [c, s] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))];
    return 0.56 / (c ** 1.35 + (s * 0.8) ** 1.35) ** (1 / 1.35);
  }
  return 0.52;
};
function plate(key: string, how: Shingles): Shape {
  const dome = how.dome ?? 0.05;
  const high = (x: number, y: number, u: number): number => {
    let z = dome * (1 - u * u);
    if (how.mark === 'ridge') z += 0.05 * Math.exp(-((x / 0.045) ** 2)) * (1 - u * u);
    if (how.mark === 'rings') z += 0.006 * Math.cos(u * 34) * Math.min(1, u * 3);
    return z + y * 0;
  };
  const at = (i: number, j: number): Vec => {
    const u = i / RINGS;
    const a = (j / ROUND) * Math.PI * 2;
    const r = reachOf(how.edge, a) * u;
    const [x, y] = [Math.cos(a) * r, Math.sin(a) * r];
    return [x, y, high(x, y, u)];
  };
  const m = new Maker();
  const normal = (i: number, j: number): Vec => {
    if (!i) return [0, 0, 1];
    const [p, q] = [at(Math.min(RINGS, i + 1), j), at(i - 1, j)];
    const [r, s] = [at(i, j + 1), at(i, j - 1)];
    const [a, b] = [
      [p[0] - q[0], p[1] - q[1], p[2] - q[2]],
      [r[0] - s[0], r[1] - s[1], r[2] - s[2]],
    ] as const;
    return unit([
      a[1]! * b[2]! - a[2]! * b[1]!,
      a[2]! * b[0]! - a[0]! * b[2]!,
      a[0]! * b[1]! - a[1]! * b[0]!,
    ]);
  };
  for (let i = 0; i < RINGS; i++)
    for (let j = 0; j < ROUND; j++)
      for (const [a, b] of [
        [i, j],
        [i + 1, j],
        [i + 1, j + 1],
        [i, j],
        [i + 1, j + 1],
        [i, j + 1],
      ] as const) {
        const p = at(a, b);
        const n = normal(a, b);
        const left = (1 - a / RINGS) * 0.5;
        m.corner(p, n, n, how.mark === 'rings' ? [(a / RINGS) * 2.2, b * 0.1] : [p[0] * 1.6, p[1] * 1.6], [
          left,
          9,
          9,
        ]);
      }
  // its rim has some thickness
  for (let j = 0; j < ROUND; j++) {
    const [p, q] = [at(RINGS, j), at(RINGS, j + 1)];
    const n = unit([p[0] + q[0], p[1] + q[1], 0]);
    const low = (v: Vec): Vec => [v[0], v[1], v[2] - 0.035];
    for (const v of [low(p), low(q), q, low(p), q, p]) m.corner(v, n, n, [v[2] * 9, j * 0.1], [9, 9, 9]);
  }
  return m.shape(key);
}

export const shingles =
  (how: Shingles): Form =>
  ({ id, seed }) => {
    const shape = plate(`${id}/plate`, how);
    const [along, down] = how.step;
    const loose = how.loose ?? 0.1;
    const sets: Copy[][] = how.tints.map(() => []);
    const top = 0.03 + (how.dome ?? 0.05) - (how.high ?? 0);
    // under them there is another sheet of the same, that is seen where two of them do not meet
    const place = (i: number, j: number, low = 0): Copy => {
      const own = !i && !j;
      const w = (k: number): number => (own ? 0 : (roll(i, j, seed + k) - 0.5) * loose);
      // each row lies over the one below it on the page
      const x = how.tip * (1 + (own ? 0 : 0.5 * (roll(i, j, seed + 4) - 0.5)));
      const z = w(3) * 0.6;
      return {
        at: [
          (i + (j % 2 ? 0.5 : 0) + w(1) + 0.55 * low) * along,
          (j + w(2) + 0.6 * low) * down,
          -top + (own ? 0 : w(5) * 0.05) - low * (0.07 + how.tip * 0.5),
        ],
        size: (1 + w(6) * 0.5) * (1 + 0.15 * low),
        spin: [Math.sin(x / 2) * Math.cos(z / 2), 0, Math.sin(z / 2), Math.cos(x / 2) * Math.cos(z / 2)],
      };
    };
    for (let i = -ACROSS; i <= ACROSS; i++)
      for (let j = -ACROSS; j <= ACROSS; j++)
        for (const low of [0, 1])
          if (i || j || low) sets[chosen(how.tints, roll(i, j, seed + 9 + low))]!.push(place(i, j, low));
    const lots = sets.map((copies, n) => {
      copies.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
      return {
        far: copies.map((c) => Math.hypot(...c.at)),
        data: many(`${id}/${n}`, copies),
        wash: how.tints[n]![0],
      };
    });
    const own = many(`${id}/own`, [place(0, 0)]);
    const wash: Tint = how.tints[0]![0];
    return (seen) => {
      const reach = sight(seen, 1);
      const open = grows(0.5, 0.2, seen.tall);
      return [
        ...lots.map(({ far, data, wash }): Piece => {
          const beyond = far.findIndex((r) => r > reach);
          return {
            shape,
            wash,
            many: { ...data, count: beyond < 0 ? far.length : beyond },
            fine: 0.8,
            outline: 0.7,
          };
        }),
        {
          ...{ shape, wash, many: own, skin: open ? 'glass' : 'plain', how: [open * 1.6, 1, 0, 0] },
          outline: Math.max(0, 0.7 - 3 * open),
        } as Piece,
      ];
    };
  };
