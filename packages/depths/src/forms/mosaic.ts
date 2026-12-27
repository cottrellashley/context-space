import { seeded } from '@hkp/engine';
import { empty, Maker, type Piece, unit, type Vec } from '@hkp/solid';
import { grows } from '../levels/chance.ts';
import { chosen, type Form, type Tints } from './form.ts';
import { between, facesOf, hew, type Plane } from './planes.ts';
import { tiles } from './tiles.ts';

/** Grains that grew against one another until no room was left, as in granite, and the face where they broke. */
export interface Mosaic {
  /** The first is what the reader goes into. */
  readonly tints: Tints;
  /** How uneven the broken face is, from 0 to 1. */
  readonly rough: number;
  /** In how many planes each grain broke. */
  readonly breaks: number;
  /** How much the grains differ in size, from 0 to 1. */
  readonly uneven?: number;
  /** Their three sides against one another, when they all lie one way. */
  readonly sides?: Vec;
}

/** The face repeats after so many grains. */
const SIDE = 7;

export const mosaic =
  (how: Mosaic): Form =>
  ({ id, seed }) => {
    const random = seeded(seed + 101);
    const grid = (z: number, loose: number): { at: Vec; weight: number; kind: number }[] =>
      Array.from({ length: SIDE * SIDE }, (_, i) => ({
        at: [
          (i % SIDE) - 3 + (random() - 0.5) * loose,
          Math.floor(i / SIDE) - 3 + (random() - 0.5) * loose,
          z + (random() - 0.5) * 0.5 * how.rough,
        ],
        weight: random() ** 2 * 0.5 * (how.uneven ?? 0.5),
        kind: chosen(how.tints, random()),
      }));
    const top = grid(-0.2, 0.75);
    const deep = grid(-1.15, 0.75);
    const middle = Math.floor((SIDE * SIDE) / 2);
    top[middle] = { at: [0, 0, 0], weight: 0.22, kind: 0 };
    // each grain has its neighbours across the border of the piece that repeats
    const round = [...top, ...deep].flatMap((p) =>
      [-1, 0, 1].flatMap((i) =>
        [-1, 0, 1].map((j) => ({ ...p, at: [p.at[0] + i * SIDE, p.at[1] + j * SIDE, p.at[2]] as Vec })),
      ),
    );
    const makers = how.tints.map(() => new Maker());
    const [own, rest] = [new Maker(), new Maker()];
    top.forEach((p, i) => {
      const planes: Plane[] = between(p.at, p.weight, round);
      for (let k = 0; k < how.breaks; k++) {
        const tip = 0.15 + 0.75 * how.rough;
        planes.push({
          n: unit([(random() - 0.5) * 2 * tip, (random() - 0.5) * 2 * tip, 1]),
          d: 0.34 + 0.22 * random(),
        });
      }
      const faces = facesOf(planes);
      if (i === middle) {
        hew(own, faces, p.at, random);
        hew(rest, faces, p.at, seeded(seed));
      } else
        hew(
          makers[p.kind]!,
          faces.filter((f) => f.n[2] > -0.35),
          p.at,
          random,
        );
    });
    const shapes = makers.map((m, k) => m.shape(`${id}/${k}`));
    const [one, others] = [own.shape(`${id}/own`), rest.shape(`${id}/rest`)];
    const size = how.sides ?? 1;
    const places = tiles(id, SIDE, 5, how.sides);
    return (seen) => {
      const { all, others: far } = places(seen);
      const open = grows(2.4, 0.8, seen.tall);
      const pieces: Piece[] = shapes.flatMap((shape, k): Piece[] =>
        empty(shape) ? [] : [{ shape, size, many: all, wash: how.tints[k]![0], outline: 0.7 }],
      );
      if (far.count) pieces.push({ shape: others, size, many: far, wash: how.tints[0]![0], outline: 0.7 });
      pieces.push({
        ...{ shape: one, size, wash: how.tints[0]![0], skin: open ? 'glass' : 'plain' },
        ...{ how: [open * 1.5, 1, 0, 0], outline: Math.max(0, 0.7 - open * 3) },
      });
      return pieces;
    };
  };
