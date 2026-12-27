import { add, ball, bead, GRAIN, type Piece, type Tint, times, unit, type Vec } from '@hkp/solid';
import { many } from '../levels/build.ts';
import { anywhere, grows, roll } from '../levels/chance.ts';
import type { Form } from './form.ts';

/** What is small and lies about in a thing: strokes, and little balls such as bubbles. */
export interface Strewn {
  /** So many strokes for each size, which is half of the one before. */
  readonly many: number;
  /** How long one is, against its size. */
  readonly long: number;
  readonly wash?: Tint;
  readonly dark?: number;
  /** They lie along this way, and turn from it by so much. Without it they lie as they like. */
  readonly along?: Vec;
  readonly loose?: number;
  /** How far they drift, against their size. What is in water never lies still. */
  readonly drift?: number;
  /** So many little balls for each size, and what they look like. Those in a row were shut in when a crack healed. */
  readonly balls?: number;
  readonly rows?: number;
  readonly ball?: Tint;
  /** How tall the page is when they come, against the thing that they are in: not before one looks into it. */
  readonly from?: number;
  /** What it looks like behind them all, where nothing else is. */
  readonly behind?: Tint;
}

/** The largest and the smallest of them, against the height of the page. */
const [MOST, LEAST] = [2.4, 0.09];
const BEHIND = 9;
const SIZES = Math.ceil(Math.log2(MOST / LEAST)) + 1;

/**
 * Small things at every size. From a grain of rock down to its atoms there is next to nothing new for a long way, and
 * they show how far one has come.
 */
/**
 * The inside of something that looks the same at every size, for the long way from what it is built of down to its
 * molecules: a plain ground with fine marks in it.
 */
export const plain = (ground: Tint, along?: Vec): Form =>
  strewn({
    ...(along ? { many: 60, long: 0.8, along, loose: 0.05 } : { many: 40, long: 0.06 }),
    ...{ dark: 0.5, from: 1.6, behind: ground },
  });

export const strewn =
  (how: Strewn): Form =>
  ({ id, seed }) => {
    const grains = new Float32Array(how.many * SIZES * GRAIN);
    let version = 0;
    return ({ tall, sec, turn, dark }) => {
      let count = 0;
      const balls: { at: Vec; size: number }[] = [];
      const from = how.from ?? 1.1;
      const inside = grows(from, from / 2, tall);
      for (let k = Math.ceil(Math.log2(LEAST * tall)); inside && k <= Math.log2(MOST * tall); k++) {
        const s = 2 ** k;
        const there = inside * grows(MOST, 1.2, s / tall) * grows(LEAST, 0.22, s / tall);
        if (there < 0.02) continue;
        const place = (i: number, salt: number): Vec => {
          const way = anywhere(roll(i, k, seed + salt), roll(i, k, seed + salt + 1));
          const p = times(way, s * (0.3 + 1.9 * Math.sqrt(roll(i, k, seed + salt + 2))));
          // they lie below the face that the reader looks at
          const at: Vec = p[2] > 0.45 * s ? [p[0], p[1], -p[2]] : p;
          if (!how.drift) return at;
          const w = (n: number): number =>
            Math.sin(sec * (0.5 + 0.9 * roll(i, n, seed)) + 6.3 * roll(i, n, seed + 1));
          const d = how.drift * s;
          return [at[0] + d * (w(1) + 0.5 * w(4)), at[1] + d * (w(2) + 0.5 * w(5)), at[2] + d * w(3)];
        };
        for (let i = 0; i < how.many; i++) {
          const at = place(i, 11);
          const free = anywhere(roll(i, k, seed + 21), roll(i, k, seed + 22));
          const way = how.along
            ? unit([
                how.along[0] + free[0] * (how.loose ?? 0),
                how.along[1] + free[1] * (how.loose ?? 0),
                how.along[2] + free[2] * (how.loose ?? 0),
              ])
            : free;
          grains.set([...at, ...way, how.long * s * (0.5 + roll(i, k, seed + 23))], count * GRAIN);
          grains[count * GRAIN + 7] = there * (how.dark ?? 0.6) * (0.45 + 0.55 * roll(i, k, seed + 24));
          count++;
        }
        for (let i = 0; i < (how.balls ?? 0); i++)
          balls.push({
            at: place(i, 31),
            size: s * there * (0.02 + 0.05 * roll(i, k, seed + 34) ** 2),
          });
        for (let i = 0; i < (how.rows ?? 0); i++) {
          const at = place(i, 41);
          const way = anywhere(roll(i, k, seed + 45), roll(i, k, seed + 46));
          const n = 5 + Math.floor(9 * roll(i, k, seed + 47));
          for (let j = 0; j < n; j++) {
            const loose = anywhere(roll(i, j, k + 48), roll(i, j, k + 49));
            const p = add(add(at, way, (j - n / 2) * 0.09 * s), loose, 0.02 * s);
            balls.push({ at: p, size: s * there * (0.007 + 0.013 * roll(i, j, k + 50)) });
          }
        }
      }
      const pieces: Piece[] = [{ grains, count, wash: how.wash ?? 'ink', width: 1.15 }];
      if (how.behind) {
        // so large a ball that its near side looks flat, behind everything from wherever it is looked at
        const far = -(BEHIND + 1.6) * tall;
        const at: Vec = [turn[6] * far, turn[7] * far, turn[8] * far];
        // ink falls where it is dark and chalk where it is light, and neither is wanted here
        const lamp = times(at, dark ? 9 : -9);
        pieces.push({ shape: ball, size: BEHIND * tall, at, lamp, wash: how.behind, outline: 0 });
      }
      if (balls.length)
        pieces.push({
          shape: bead,
          many: many(`${id}/balls`, balls, ++version),
          wash: how.ball ?? ['paper', 'sea', 0.4],
          fine: 0.05 * tall,
          outline: 0.8,
        });
      return pieces;
    };
  };
