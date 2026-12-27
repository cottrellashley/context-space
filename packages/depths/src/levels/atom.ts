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
import { grows, roll } from './chance.ts';
import { atomsRound, BONDS } from './dna.ts';
import { BETWEEN, BOHR, BOUND, CORE, electronsOf, type Kind, type Places, UPRIGHT } from './electrons.ts';

/** So many strokes make up the cloud, and so many places are kept for them to come and go in. */
const [STROKES, POOL] = [4200, 9000];
/** The cloud is made in balls, each half as wide as the one before, so that there is enough of it at every size. */
const [WIDEST, BALLS] = [5.6, 10];
/** The atoms round this one have a cloud as well, with fewer strokes. They are drawn as far as so many ångströms. */
const [OTHERS, AROUND, MOST] = [240, 5.2, 90];
/** Many strokes of one colour, written one after the other. */
class Strokes {
  readonly #wash: Grains['wash'];
  readonly #all: Float32Array;
  /** The strokes go round this line. */
  readonly #up: Vec;
  #count = 0;
  constructor(wash: Grains['wash'], most: number, up: Vec) {
    this.#wash = wash;
    this.#up = up;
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
    const deep = (turn[6] * x + turn[7] * y + turn[8] * z) / tall / 0.15;
    const p = x - o[0];
    const q = y - o[1];
    const r = z - o[2];
    const up = this.#up;
    const a = q * up[2] - r * up[1];
    const b = r * up[0] - p * up[2];
    const c = p * up[1] - q * up[0];
    const long = Math.sqrt(a * a + b * b + c * c) || 1;
    const all = this.#all;
    all[g] = x;
    all[g + 1] = y;
    all[g + 2] = z;
    all[g + 3] = a / long;
    all[g + 4] = b / long;
    all[g + 5] = c / long;
    all[g + 6] = half;
    all[g + 7] = dark * (0.2 + 0.8 * Math.exp(-deep * deep));
  }
  piece(width: number): Grains {
    return { grains: this.#all, count: this.#count, wash: this.#wash, width };
  }
}

/** Every stroke is there for some seconds, and comes again in another place. */
class Blinks {
  readonly #life: Float32Array;
  readonly #off: Float32Array;
  readonly #turn: Int32Array;
  readonly #place: Uint16Array;
  constructor(most: number) {
    this.#life = new Float32Array(most);
    this.#off = new Float32Array(most);
    this.#turn = new Int32Array(most).fill(-1);
    this.#place = new Uint16Array(most);
  }
  /** Which of the places it has, and how much of it is there. */
  place = 0;
  there = 0;
  at(i: number, sec: number): void {
    if (!this.#life[i]) {
      this.#life[i] = 3.2 + 4 * roll(i, 1, 1);
      this.#off[i] = roll(i, 2, 2);
    }
    const age = sec / this.#life[i]! + this.#off[i]!;
    const turn = Math.floor(age);
    if (this.#turn[i] !== turn) {
      this.#turn[i] = turn;
      this.#place[i] = roll(i, turn, 3) * POOL;
    }
    this.place = this.#place[i]!;
    this.there = Math.sin((age - turn) * Math.PI);
  }
}

/** An atom that a reader goes into, and what it is bound to. Lengths are in ångströms from its nucleus. */
export interface Atom {
  readonly kind: Kind;
  readonly name: string;
  readonly say: string;
  /** The ways to the atoms that it holds. Without any its electrons are the same all round. */
  readonly bonds: readonly Vec[];
  /** Where the other atoms are now. */
  others(seed: number): () => readonly Vec[];
}

export const cloudOf = (atom: Atom): Level => ({
  id: `cloud/${atom.kind}/${atom.bonds.length}`,
  name: atom.name,
  say: atom.say,
  sure: 'measured',
  unit: 1e-10,
  from: 26,
  to: 0.012,
  named: 6,
  begin(seed) {
    const random = seeded(seed + 61);
    const electrons = electronsOf(atom.kind, atom.bonds);
    const balls: Places[] = [];
    const round = atom.others(seed);
    const [a, b, c] = atom.bonds;
    const up = b && a ? unit(cross(add(b, a, -1), c ? add(c, a, -1) : a)) : ([0, 1, 0] as const);
    const sorts: Strokes[] = [];
    sorts[CORE] = new Strokes('hot', STROKES * 2, up);
    sorts[BOUND] = new Strokes('ink', STROKES * 2, up);
    sorts[UPRIGHT] = new Strokes('mind', STROKES * 2, up);
    sorts[BETWEEN] = new Strokes(['warm', 'hot', 0.35], STROKES * 2, up);
    const pale = new Strokes('ink', MOST * OTHERS, up);
    const ball = (n: number): Places => {
      balls[n] ??= electrons.places(WIDEST / 2 ** n / BOHR, POOL, random);
      return balls[n];
    };
    const [own, theirs] = [new Blinks((BALLS + 1) * STROKES), new Blinks(MOST * OTHERS)];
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
          own.at(i + n * STROKES, sec);
          const k = own.place;
          const [x, y, z] = [all[k * 3]! * BOHR, all[k * 3 + 1]! * BOHR, all[k * 3 + 2]! * BOHR];
          const long = half * (0.65 + 0.7 * roll(i, 5));
          sorts[sort[k]!]!.round(x, y, z, HERE, long, much * own.there * 0.95, turn, tall);
        }
      }
      const seen = grows(0.9, 2.4, tall);
      if (seen > 0.02) {
        const { at: all, sort } = ball(0);
        const others = round().filter((at) => Math.hypot(...at) > 0.1 && Math.hypot(...at) < AROUND);
        others.slice(0, MOST).forEach((o, j) => {
          for (let i = 0; i < OTHERS; i++) {
            theirs.at(i + j * OTHERS, sec);
            const k = theirs.place;
            if (sort[k] === UPRIGHT) continue;
            const [x, y, z] = [all[k * 3]! * BOHR, all[k * 3 + 1]! * BOHR, all[k * 3 + 2]! * BOHR];
            pale.round(x + o[0], y + o[1], z + o[2], o, half, seen * theirs.there * 0.6, turn, tall);
          }
        });
      }
      const width = Math.min(2, 1.15 + px / 700);
      return [pale.piece(width), ...sorts.map((s) => s.piece(width))];
    };
  },
});
const HERE: Vec = [0, 0, 0];

/** The carbon in the DNA of a leaf. */
export const cloud: Level = {
  ...cloudOf({
    kind: 'C',
    name: 'The electrons of a carbon atom',
    say: 'Six electrons are all round the nucleus at once: two close in, three that hold the neighbours, and one above and below. It is darkest where they are most likely to be found.',
    bonds: BONDS,
    others: (seed) => {
      const all = atomsRound(seed).map(({ at }) => at);
      return () => all;
    },
  }),
  id: 'cloud',
};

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
