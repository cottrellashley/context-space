import { seeded } from '@hkp/engine';
import { Maker, type Piece, type Shape, type Tint, times, type Vec } from '@hkp/solid';
import { type Copy, many } from '../levels/build.ts';
import { anywhere, grows, roll } from '../levels/chance.ts';
import { chosen, type Form, type Tints } from './form.ts';
import { type Plane, reach } from './planes.ts';
import { sight } from './tiles.ts';

/** Grains that lie on one another with room between them, as sand does, or crumbs of soil, or snow. */
export interface Heap {
  readonly tints: Tints;
  /** How worn they are: 4 is as round as an egg, 30 has sharp edges. */
  readonly sharp: number;
  /** How bumpy they are, from 0 to 1. */
  readonly rough: number;
  /** Their three sides against one another. Flakes are flat. */
  readonly sides?: Vec;
  /** How much they differ in size, from 0 to 1. */
  readonly uneven?: number;
  /** How close they lie: 1 is touching. */
  readonly close?: number;
  /** What the face looks like where the reader's one is cut open. A clear grain is looked through and has none. */
  readonly inner?: Tint;
  /** What is seen between them, further down. It is dark there if nothing else is said. */
  readonly under?: Tint;
}
/** So many shapes there are, each at two degrees of detail. */
const SHAPES = 5;
const LAYERS = 3;
const ACROSS = 22;
/** How far below the point a grain is cut. */
const CUT = 0.05;

/** How far a worn grain reaches in each direction. Flat sides are cut off a ball, and then its edges are rubbed away. */
function worn(how: Pick<Heap, 'sharp' | 'rough'>, seed: number): (n: Vec) => number {
  const random = seeded(seed);
  const planes: Plane[] = Array.from({ length: 13 }, (_, i) => ({
    n: anywhere(((i + 0.5) / 13 + random() * 0.05) % 1, i * 0.381966 + random() * 0.15),
    d: 0.78 + 0.22 * random(),
  }));
  const waves = Array.from({ length: 9 }, () => ({
    k: anywhere(random(), random()).map((x) => x * (3 + 7 * random())) as unknown as Vec,
    p: random() * 6.3,
    a: (0.35 + 0.65 * random()) * 0.045 * how.rough,
  }));
  return (n) => {
    let r = reach(planes, n, how.sharp);
    for (const w of waves) r += w.a * Math.sin(n[0] * w.k[0] + n[1] * w.k[1] + n[2] * w.k[2] + w.p);
    return r;
  };
}
export function grain(key: string, how: Pick<Heap, 'sharp' | 'rough'>, seed: number, rows: number): Shape {
  const far = worn(how, seed);
  const cols = Math.round(rows * 1.45);
  return new Maker()
    .skin(
      (i, j) => {
        const a = (i / rows) * Math.PI;
        const b = (j / cols) * Math.PI * 2;
        const n: Vec = [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
        const r = far(n);
        return [n[0] * r, n[1] * r, n[2] * r];
      },
      rows,
      cols,
      (i, j) => [(i / rows) * 3.1, (j / cols) * 3.8],
    )
    .shape(key);
}

export const heap =
  (how: Heap): Form =>
  ({ id, seed }) => {
    const shapes = Array.from({ length: SHAPES }, (_, k) => ({
      near: grain(`${id}/near${k}`, how, seed * 7 + k, 18),
      far: grain(`${id}/far${k}`, how, seed * 7 + k, 8),
    }));
    const step = 0.98 / (how.close ?? 1);
    const uneven = how.uneven ?? 0.4;
    const spun = (i: number, j: number, k: number): readonly [number, number, number, number] => {
      // flakes lie flat, and all else as it fell
      const [x, y, z] = anywhere(roll(i, j, k + 5), roll(i, j, k + 6));
      const a = roll(i, j, k + 7) * Math.PI * (how.sides ? 0.16 : 1);
      const s = Math.sin(a);
      return [x * s, y * s, z * s, Math.cos(a)];
    };
    const sets: Copy[][] = Array.from({ length: SHAPES * how.tints.length }, () => []);
    const place = (i: number, j: number, layer: number): Copy => {
      const odd = layer % 2 ? 0.5 : 0;
      const loose = (n: number): number => (roll(i * 97 + layer, j, seed + n) - 0.5) * 0.42;
      const size = 0.5 * (1 - uneven * 0.55 * roll(i, j, seed + 40 + layer) ** 1.5) * (1 + 0.12 * layer);
      const at: Vec = [
        (i + (j % 2 ? 0.5 : 0) + odd + loose(1)) * step,
        (j * 0.866 + odd * 0.577 + loose(2)) * step,
        -layer * 0.62 * step + loose(3) * 0.7 - (0.5 - size) * 0.5,
      ];
      // none of them reaches into the one that the reader goes into
      const far = Math.hypot(...at);
      const least = how.sides ? 0 : (0.5 + size) * 1.08;
      return {
        at: far < least ? times(at, least / (far || 1)) : at,
        size,
        spin: spun(i, j, layer * 11 + seed),
      };
    };
    for (let layer = 0; layer < LAYERS; layer++)
      for (let i = -ACROSS; i <= ACROSS; i++)
        for (let j = -ACROSS; j <= ACROSS; j++) {
          if (!layer && !i && !j) continue;
          const kind = chosen(how.tints, roll(i, j, seed + 60 + layer));
          const shape = Math.floor(roll(i, j, seed + 61 + layer) * SHAPES);
          sets[kind * SHAPES + shape]!.push(place(i, j, layer));
        }
    const lots = sets.map((copies, n) => {
      copies.sort((a, b) => Math.hypot(...a.at) - Math.hypot(...b.at));
      return {
        far: copies.map((c) => Math.hypot(...c.at)),
        data: many(`${id}/${n}`, copies),
        wash: how.tints[Math.floor(n / SHAPES)]![0],
        shape: shapes[n % SHAPES]!,
      };
    });
    const own = shapes[0]!.near;
    const far = worn(how, seed * 7);
    // the face of the cut goes to the edge of the grain all round
    const rim = Array.from({ length: 61 }, (_, i): Vec => {
      const a = (i / 60) * Math.PI * 2;
      // where its skin is just as deep as the cut
      let r = 0.45;
      for (let k = 0; k < 6; k++) {
        const long = Math.hypot(r, CUT);
        r = (r / long) * 0.5 * far([(Math.cos(a) * r) / long, (Math.sin(a) * r) / long, -CUT / long]);
      }
      return [Math.cos(a) * r * 1.01, Math.sin(a) * r * 1.01, -CUT];
    });
    const face = new Maker();
    for (let i = 0; i < 60; i++)
      for (const p of [[0, 0, -CUT] as Vec, rim[i]!, rim[i + 1]!])
        face.corner(p, UP, UP, [p[0] * 0.8 + p[1] * 0.6, p[1] * 0.8 - p[0] * 0.6]);
    const cut = face.shape(`${id}/cut`);
    const [w, low] = [ACROSS * 3, -LAYERS * 0.62 * step - 0.4];
    const ground = new Maker()
      .face(
        [
          [-w, -w, low],
          [w, -w, low],
          [w, w, low],
          [-w, w, low],
        ],
        [0, 0, low - 9],
        [
          [0.8, 0.6, 0],
          [-0.6, 0.8, 0],
        ],
      )
      .shape(`${id}/under`);
    const first = how.tints[0]![0];
    const under: Tint = how.under ?? [Array.isArray(first) ? first[0] : (first as '#000'), '#1c1a18', 0.55];
    const size = how.sides ?? 1;
    return (seen) => {
      const seenTo = sight(seen, 2);
      const close = seen.tall < 9;
      const open = grows(2.1, 1.15, seen.tall);
      const pieces: Piece[] = lots.map(({ far, data, wash, shape }) => {
        const beyond = far.findIndex((r) => r > seenTo);
        return {
          ...{ shape: close ? shape.near : shape.far, size, wash, outline: 0.8, fine: 0.9 },
          many: { ...data, count: beyond < 0 ? far.length : beyond },
        };
      });
      pieces.push({
        ...{ shape: own, size: how.sides ? times(how.sides, 0.5) : 0.5 },
        ...{
          wash: how.tints[0]![0],
          skin: open ? 'glass' : 'plain',
          how: how.inner ? [open * 1.1, 2, 0, 0] : [open * 1.6, 1, 0, 0],
        },
        ...{ outline: Math.max(0, 0.8 - open * 3) },
      } as Piece);
      pieces.push({ shape: ground, wash: under, outline: 0 });
      if (how.inner && open) pieces.push({ shape: cut, wash: how.inner, outline: 0 });
      return pieces;
    };
  };
const UP: Vec = [0, 0, 1];
