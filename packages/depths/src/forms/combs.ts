import { Maker, type Piece, type Shape, type Tint, type Vec } from '@hkp/solid';
import { type Copy, many } from '../levels/build.ts';
import { roll } from '../levels/chance.ts';
import type { Form } from './form.ts';
import { sight } from './tiles.ts';

/** Stems with branches on both sides, as in a feather. The reader comes to one of the branches. */
export interface Combs {
  readonly wash: Tint;
  /** How thick a stem is, and how far it is to the next one. A feather has only one. */
  readonly stem: number;
  readonly apart?: number;
  /** The branches: how thick and how long, how far it is from one to the next, and how far they lean from the stem. */
  readonly thick: number;
  readonly long: number;
  readonly every: number;
  readonly lean: number;
  /** Their colours, which change every so far along the stem. */
  readonly tints: readonly Tint[];
  readonly bar?: number;
  /** Those on one side end in little hooks, which hold on to the next stem's. */
  readonly hooks?: boolean;
  /** How far the whole of it is turned on the page. */
  readonly turn: number;
}
type Spin = readonly [number, number, number, number];
const after = (a: Spin, b: Spin): Spin => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const about = (z: number): Spin => [0, 0, Math.sin(z / 2), Math.cos(z / 2)];
/** So far each way it goes, against the length of a branch. */
const REACH = 3.2;

export const combs =
  (how: Combs): Form =>
  ({ id, seed }) => {
    const { thick, long, every, stem } = how;
    /** It bends a little towards the tip of the stem, and gets thinner. */
    const line = (u: number): Vec => [long * u, long * 0.16 * u * u, long * 0.05 * Math.sin(u * 2.6)];
    const branch = (key: string, hooks: boolean, parts: number): Shape => {
      const m = new Maker().tube(
        Array.from({ length: parts + 1 }, (_, i) => {
          const u = i / parts;
          const w = thick * 0.5 * (1 - 0.55 * u ** 2) * (i === parts ? 0.3 : 1);
          return { at: line(u), tall: w, wide: w * 0.5 };
        }),
        [0, 0, 1],
        6,
      );
      if (hooks)
        for (let k = 0; k < 4; k++) {
          const [x, y, z] = line(0.62 + 0.09 * k);
          const s = thick * 1.5;
          m.tube(
            Array.from({ length: 6 }, (_, i) => {
              const a = (i / 5) * 2.6;
              const w = thick * 0.13 * (1 - i / 9);
              return {
                at: [x + s * 0.5 * Math.sin(a), y - s * (0.3 + 0.12 * i), z - s * 0.35 * (1 - Math.cos(a))],
                tall: w,
                wide: w,
              };
            }),
            [0, 0, 1],
            4,
          );
        }
      return m.shape(key);
    };
    const [plain, hooked] = [branch(`${id}/plain`, false, 9), branch(`${id}/hooked`, !!how.hooks, 9)];
    const out = about(Math.PI / 2 - how.lean);
    const over: Spin = [0, 1, 0, 0];
    const page = about(how.turn);
    const [c, s] = [Math.cos(how.turn), Math.sin(how.turn)];
    // the reader's branch comes out of the middle stem, and is met a third of its way along
    const own = line(0.3);
    const [oc, os] = [Math.cos(Math.PI / 2 - how.lean), Math.sin(Math.PI / 2 - how.lean)];
    const here: Vec = [own[0] * oc - own[1] * os, own[0] * os + own[1] * oc, own[2] + thick * 0.24];
    const put = (p: Vec): Vec => {
      const [x, y] = [p[0] - here[0], p[1] - here[1]];
      return [x * c - y * s, x * s + y * c, p[2] - here[2]];
    };
    const n = how.tints.length;
    const sets: Copy[][] = Array.from({ length: n * 2 }, () => []);
    const stems: Copy[] = [];
    const far = REACH * long;
    const cols = how.apart ? Math.ceil(far / how.apart) : 0;
    for (let k = -cols; k <= cols; k++) {
      const x = k * (how.apart ?? 0);
      const low = k ? -0.06 * thick * (k % 2) : 0;
      stems.push({ at: put([x, 0, low]), size: 1, spin: page });
      for (let i = Math.floor(-far / every); i * every <= far; i++)
        for (const side of [0, 1]) {
          const first = !k && !i && !side;
          const w = (a: number): number => (first ? 0 : roll(i * 2 + side, k, seed + a) - 0.5);
          const y = (i + (side ? 0.5 : 0) + 0.16 * w(1)) * every;
          const tint = Math.floor(y / (how.bar ?? every) + 0.5 + 0.5 * w(2));
          sets[(((tint % n) + n) % n) * 2 + side]!.push({
            at: put([x + (side ? -1 : 1) * stem * 0.2, y, low + thick * 0.2 * w(3) - (side ? 0 : 0)]),
            size: 1 + 0.12 * w(4),
            spin: after(page, after(side ? over : [0, 0, 0, 1], after(about(0.07 * w(5)), out))),
          });
        }
    }
    const rod = new Maker()
      .tube(
        Array.from({ length: 41 }, (_, i) => {
          const y = (i / 20 - 1) * far * 1.3;
          return { at: [0, y, 0] as Vec, tall: stem * 0.5, wide: stem * 0.42 };
        }),
        [0, 0, 1],
        14,
      )
      .shape(`${id}/stem`);
    const lots = sets.map((copies, i) => {
      copies.sort((a, b) => Math.hypot(a.at[0], a.at[1]) - Math.hypot(b.at[0], b.at[1]));
      return {
        far: copies.map((p) => Math.hypot(p.at[0], p.at[1])),
        data: many(`${id}/${i}`, copies),
        shape: i % 2 ? plain : hooked,
        wash: how.tints[i >> 1]!,
      };
    });
    const rods = many(`${id}/stems`, stems);
    return (seen) => {
      const reach = sight(seen, 1) + long;
      return [
        ...lots.map(({ far, data, shape, wash }): Piece => {
          const beyond = far.findIndex((r) => r > reach);
          return {
            ...{ shape, wash, many: { ...data, count: beyond < 0 ? far.length : beyond } },
            ...{ fine: thick * 1.4, outline: thick * seen.px > 5 ? 0.8 : 0 },
          };
        }),
        { shape: rod, many: rods, wash: how.wash, fine: stem, outline: 0.9 },
      ];
    };
  };
