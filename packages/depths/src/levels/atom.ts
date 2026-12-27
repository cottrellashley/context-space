import { seeded } from '@hkp/engine';
import {
  add,
  bead,
  cross,
  GRAIN,
  type Grains,
  type Mat,
  type Piece,
  spread,
  unit,
  type Vec,
} from '@hkp/solid';
import type { Level } from '../level.ts';
import { BOHR, BOUND, CORE, type Places, places, UPRIGHT } from './carbon.ts';
import { grows, roll } from './chance.ts';
import { atomsRound, BONDS } from './dna.ts';

/** So many strokes make up the cloud, and so many places are kept for them to come and go in. */
const [STROKES, POOL] = [4200, 9000];
/** The cloud is made in balls, each half as wide as the one before, so that there is enough of it at every size. */
const [WIDEST, BALLS] = [5.6, 10];
/** The atoms round this one have a cloud as well, with fewer strokes. They are drawn as far as so many ångströms. */
const [OTHERS, AROUND] = [240, 5.2];
/** The strokes go round the line that stands on the plane of the bonds. */
const UP = unit(cross(add(BONDS[1]!, BONDS[0]!, -1), add(BONDS[2]!, BONDS[0]!, -1)));

/** Many strokes of one colour, written one after the other. */
class Strokes {
  readonly #wash: Grains['wash'];
  readonly #all: Float32Array;
  #count = 0;
  constructor(wash: Grains['wash'], most: number) {
    this.#wash = wash;
    this.#all = new Float32Array(most * GRAIN);
  }
  clear(): void {
    this.#count = 0;
  }
  /** A stroke at a place, going round the middle `o`. What lies as deep as the nucleus is darkest, as in a cut through it. */
  round(x: number, y: number, z: number, o: Vec, half: number, dark: number, turn: Mat, tall: number): void {
    const g = this.#count * GRAIN;
    if (g >= this.#all.length) return;
    this.#count++;
    const deep = (turn[6] * x + turn[7] * y + turn[8] * z) / tall;
    const [p, q, r] = [x - o[0], y - o[1], z - o[2]];
    const [a, b, c] = [q * UP[2] - r * UP[1], r * UP[0] - p * UP[2], p * UP[1] - q * UP[0]];
    const long = Math.hypot(a, b, c) || 1;
    const all = this.#all;
    all[g] = x;
    all[g + 1] = y;
    all[g + 2] = z;
    all[g + 3] = a / long;
    all[g + 4] = b / long;
    all[g + 5] = c / long;
    all[g + 6] = half;
    all[g + 7] = dark * (0.2 + 0.8 * Math.exp(-((deep / 0.15) ** 2)));
  }
  piece(width: number): Grains {
    return { grains: this.#all, count: this.#count, wash: this.#wash, width };
  }
}

export const cloud: Level = {
  id: 'cloud',
  name: 'The electrons of a carbon atom',
  say: 'Six electrons are all round the nucleus at once: two close in, three that hold the neighbours, and one above and below. It is darkest where they are most likely to be found.',
  sure: 'measured',
  unit: 1e-10,
  from: 26,
  to: 0.012,
  named: 6,
  begin(seed) {
    const random = seeded(seed + 61);
    const balls: Places[] = [];
    const others = atomsRound(seed)
      .map(({ at }) => at)
      .filter((at) => Math.hypot(...at) < AROUND)
      .sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    const sorts: Strokes[] = [];
    sorts[CORE] = new Strokes('hot', STROKES * 2);
    sorts[BOUND] = new Strokes('ink', STROKES * 2);
    sorts[UPRIGHT] = new Strokes('mind', STROKES * 2);
    const pale = new Strokes('ink', others.length * OTHERS);
    const ball = (n: number): Places => {
      balls[n] ??= places(BONDS, WIDEST / 2 ** n / BOHR, POOL, random);
      return balls[n];
    };
    /** Where a stroke is now: it is there for some seconds, and comes again in another place. */
    const now = (i: number, sec: number): readonly [place: number, there: number] => {
      const age = sec / (3.2 + 4 * roll(i, 1, 1)) + roll(i, 2, 2);
      const turn = Math.floor(age);
      return [Math.floor(roll(i, turn, 3) * POOL), Math.sin((age - turn) * Math.PI)];
    };
    return ({ tall, turn, sec, px }) => {
      for (const s of [...sorts, pale]) s.clear();
      const half = tall * 0.0074;
      // the ball that just fills the page, and the next one in it
      const size = Math.max(0, Math.log2((2 * WIDEST) / (tall * 1.25)));
      const at = Math.min(BALLS - 1, Math.floor(size));
      const next = at < BALLS - 1 ? grows(0.55, 1, size - at) : 0;
      for (const [n, much] of [
        [at, 1 - next],
        [at + 1, next],
      ] as const) {
        if (much < 0.02) continue;
        const { at: all, sort } = ball(n);
        for (let i = 0; i < STROKES; i++) {
          const [k, there] = now(i + n * STROKES, sec);
          const [x, y, z] = [all[k * 3]! * BOHR, all[k * 3 + 1]! * BOHR, all[k * 3 + 2]! * BOHR];
          const long = half * (0.65 + 0.7 * roll(i, 5));
          sorts[sort[k]!]!.round(x, y, z, HERE, long, much * there * 0.95, turn, tall);
        }
      }
      const seen = grows(0.9, 2.4, tall);
      if (seen > 0.02) {
        const { at: all, sort } = ball(0);
        others.forEach((o, j) => {
          for (let i = 0; i < OTHERS; i++) {
            const [k, there] = now(i + (j + 90) * OTHERS, sec);
            if (sort[k] === UPRIGHT) continue;
            const [x, y, z] = [all[k * 3]! * BOHR, all[k * 3 + 1]! * BOHR, all[k * 3 + 2]! * BOHR];
            pale.round(x + o[0], y + o[1], z + o[2], o, half, seen * there * 0.6, turn, tall);
          }
        });
      }
      const width = Math.min(2, 1.15 + px / 700);
      return [pale.piece(width), ...sorts.map((s) => s.piece(width))];
    };
  },
};
const HERE: Vec = [0, 0, 0];

/** The pull goes out from the nucleus along so many lines, with so many strokes on each while it grows ten times weaker. */
const [LINES, EACH] = [170, 9];

export const pull: Level = {
  id: 'pull',
  name: 'Between the electrons and the nucleus',
  say: 'Here is next to nothing. If the atom were as wide as a football pitch is long, its nucleus would be a peppercorn.',
  sure: 'measured',
  unit: 1e-11,
  from: 60,
  to: 0.0016,
  named: 1.1,
  begin(seed) {
    const ways: Vec[] = spread(LINES);
    const grains = new Float32Array(LINES * EACH * 3 * GRAIN);
    return ({ tall, sec }) => {
      // the same at every size: each stroke is as long as it is far out, and falls in as fast
      const drawn = grows(5, 1.2, tall);
      const [least, most] = [Math.log10(tall * 0.022), Math.log10(tall * 1.35)];
      let count = 0;
      if (drawn > 0.01) {
        ways.forEach((d, i) => {
          const off = roll(i, seed, 3) + sec * 0.35 * (0.8 + 0.4 * roll(i, seed, 4));
          for (let k = Math.ceil(least * EACH + off); k <= most * EACH + off; k++) {
            const s = (k - off) / EACH;
            const r = 10 ** s;
            const u = (s - least) / (most - least);
            const g = count * GRAIN;
            if (g >= grains.length) return;
            count++;
            grains.set([d[0] * r, d[1] * r, d[2] * r, d[0], d[1], d[2], r * 0.052], g);
            grains[g + 7] = drawn * Math.min(1, u * 7, (1 - u) * 3.2) * (0.2 + 0.5 * roll(i, k, 5));
          }
        });
      }
      // from so far off the nucleus is only a point, and it is drawn as large as a point has to be to be seen
      const point = 0.0036 * tall * grows(0.02, 0.05, tall);
      const pieces: Piece[] = [{ grains, count, wash: 'ink', width: 1.1 }];
      if (point) pieces.push({ shape: bead, size: point, wash: 'hot', outline: 0.8 });
      return pieces;
    };
  },
};
