import {
  add,
  ball,
  bead,
  heave,
  Maker,
  type Mat,
  type Piece,
  type Shape,
  type Solid,
  type Tint,
  times,
  turned,
  unit,
  type Vec,
  type Wave,
} from '@hkp/solid';
import type { Level, Seen, Word } from '../level.ts';
import { type Copy, frame, many } from './build.ts';
import { grows, roll } from './chance.ts';

/** The Planck length in metres, by CODATA 2022. */
export const PLANCK = 1.616255e-35;

/**
 * Below the quarks there is nothing to see but space itself. It is drawn as one sheet, from there down to the Planck length:
 * x runs to the right, y away from the reader and z up, and it is counted in page heights.
 */
const [EAST, NORTH, UP]: readonly [Vec, Vec, Vec] = [
  [1, 0, 0],
  unit([0, 0.42, -0.91]),
  unit([0, 0.91, 0.42]),
];
const LIES: Mat = [EAST[0], NORTH[0], UP[0], EAST[1], NORTH[1], UP[1], EAST[2], NORTH[2], UP[2]];
const [ACROSS, AWAY, COLS, ROWS] = [2.3, 1.75, 190, 130];
/** It has the most corners where the reader looks. It always needs them all, so it is said to change. */
const sheet: Shape = (() => {
  const maker = new Maker();
  const from = (i: number, n: number): number => {
    const s = (i / n) * 2 - 1;
    return s * (0.36 + 0.64 * s * s);
  };
  return maker
    .sheet(ROWS, COLS, (row, col) => {
      const [x, y] = [from(col, COLS) * ACROSS, from(row, ROWS) * AWAY];
      maker.corner([x, y, 0], [0, 0, 1], [0, 0, 0], [y, x]);
    })
    .shape('depths/space/sheet', 1);
})();

/** What was caught that has waves as short as this. Everything that flies is a wave as well, and the harder the shorter. */
interface Caught {
  readonly id: string;
  /** From crest to crest: the speed of light times Planck's constant, over its energy. */
  readonly metres: number;
  /** Which way it goes over the sheet, how high its crests are, and its colour. They are chosen, and nobody has seen them. */
  readonly way: number;
  readonly high: number;
  readonly wash: Tint;
  readonly from: string;
  readonly name: string;
  readonly say: string;
}
const CAUGHT: readonly Caught[] = [
  {
    // 3.73 ± 0.41 PeV: LHAASO Collaboration, arXiv 2512.16638
    ...{ id: 'light', metres: 3.3e-22, way: 0.35, high: 0.11, wash: 'warm' },
    from: 'Light from Cygnus X-3',
    name: 'The shortest light',
    say: 'Nobody has caught light with shorter waves. It came to China from Cygnus X-3, where a star goes round something small and heavy.',
  },
  {
    // 220 PeV, and by its errors 110 to 790: KM3NeT Collaboration, Nature 638, 376 (2025)
    ...{ id: 'neutrino', metres: 5.6e-24, way: 2.55, high: 0.09, wash: 'maths' },
    from: 'A neutrino',
    name: 'The strongest neutrino',
    say: 'It went through the sea by Sicily on 13 February 2023. Whatever flies is a wave too, and the harder it flies, the shorter the wave.',
  },
  {
    // (3.2 ± 0.9) × 10^20 eV, or 51 joules: Bird and others, Astrophysical Journal 441, 144 (1995)
    ...{ id: 'ray', metres: 3.9e-27, way: 0.8, high: 0.12, wash: 'hot' },
    from: 'A particle from the sky',
    name: 'The hardest blow',
    say: 'On 15 October 1991 one particle hit the air over Utah as hard as a thrown ball. Nothing with shorter waves has ever been met.',
  },
];

/** A ring stands at every power of ten, and this is how wide it is. */
const DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const power = (n: number): string => `10⁻${[...String(-n)].map((d) => DIGITS[Number(d)]).join('')} m`;
/** The places of the measures on the rings, in units of `metres`. */
function rings(first: number, last: number, metres: number): Word[] {
  const words: Word[] = [];
  for (let n = first; n >= last; n--) {
    const r = (0.5 * 10 ** n) / metres;
    const at = turned(LIES, [r * Math.cos(-0.85), r * Math.sin(-0.85), 0]);
    words.push({ name: power(n), at, from: r / 0.045, to: r / 0.32, measure: true });
  }
  return words;
}

/** How far the sheet is drawn, in page heights. */
const far = ({ tall, wide }: Seen): readonly [number, number] => [Math.max(1.15, (wide / tall) * 1.02), 1.3];
/** The sheet as it is at one size. `trembling` is the page in Planck lengths. */
function field(
  seen: Seen,
  metres: number,
  trembling: number,
  wash: Tint,
  waves: readonly Wave[] = [],
): Solid {
  return {
    ...{ shape: sheet, size: seen.tall, turn: LIES, wash, skin: 'field', outline: 0, waves },
    how: [Math.log10(seen.tall * metres), ...far(seen), trembling],
  };
}
/** The waves that can be told at a size: from far off they are threads, and from too close they are flat. */
const passing = (page: number): Wave[] =>
  CAUGHT.map(({ metres, way, high, wash }) => ({
    ...{ long: metres / page, way, high, wash },
    much: grows(metres * 3000, metres * 250, page) * grows(metres * 0.2, metres * 0.8, page),
  })).filter((w) => w.much > 0.01);

const DEEP = 1e-19;
const drawn: Level = {
  id: 'space',
  name: 'The desert',
  say: 'Physicists call it so because there may be nothing new here, through thirteen powers of ten. Each ring is a tenth as wide as the last.',
  sure: 'unknown',
  unit: DEEP,
  from: 6,
  to: 1.6e-14,
  named: 0.6,
  words: [
    ...rings(-20, -32, DEEP),
    ...CAUGHT.map(({ metres, way, from }): Word => {
      const far = (metres / DEEP) * 9;
      const at = turned(LIES, [Math.cos(way) * far, Math.sin(way) * far, 0]);
      return { name: from, at, from: far / 0.05, to: far / 0.3 };
    }),
  ],
  begin() {
    return (seen) => [
      field(seen, DEEP, 0, 'paper', passing(seen.tall * DEEP)),
      { shape: bead, size: 0.0085 * seen.tall, wash: 'warm', outline: 0.9 },
    ];
  },
};
/** Only a name, for a size at which the same sheet is still there. */
const named = (id: string, metres: number, name: string, say: string, sure: Level['sure']): Level => ({
  ...{ id, name, say, sure, unit: metres, from: 1, to: 1, named: 1 },
  begin: () => () => [],
});
const met = ({ id, metres, name, say }: Caught): Level => named(id, metres * 14, name, say, 'measured');
const [light, neutrino, ray] = CAUGHT as readonly [Caught, Caught, Caught];
/** From where nobody has looked to where nobody can say what there is, with what was met on the way. */
export const desert: readonly Level[] = [
  drawn,
  met(light),
  met(neutrino),
  named('desert', neutrino.metres / 6, 'The desert', 'Nothing is known to be of this size.', 'unknown'),
  met(ray),
  named(
    ...(['ideas', ray.metres / 6, 'Only ideas from here on'] as const),
    'No light and no particle that was ever caught has waves as short as this.',
    'unknown',
  ),
];
export const forces: Level = named(
  ...(['forces', 1e-31, 'Where three forces may become one'] as const),
  'Three of the four forces change with size. If they go on as they do in our experiments, they are nearly alike here.',
  'unknown',
);

/** A handle of space: out of the sheet at one place and into it at another. Its legs go on below, where the sheet hides them. */
const handle: Shape = (() => {
  const [rows, cols, leg] = [34, 18, 1.1];
  const way = Math.PI + 2 * leg;
  return new Maker()
    .skin(
      (row, col) => {
        const along = (row / rows) * way - leg;
        const a = Math.min(Math.PI, Math.max(0, along));
        const down = Math.max(0, -along, along - Math.PI);
        const b = (col / cols) * 2 * Math.PI;
        const wider = 0.24 + 0.17 * Math.min(1, Math.abs(along / Math.PI - 0.5) * 1.6) ** 3;
        const thick = wider * Math.sqrt(Math.min(1, 2.6 * (leg - down)));
        const out = 1 + thick * Math.cos(b);
        return [Math.cos(a) * out, thick * Math.sin(b), Math.sin(a) * out - down];
      },
      rows,
      cols,
      (row, col) => [(row / rows) * way, col / 6],
    )
    .shape('depths/planck/handle');
})();

/** Where a bubble or a handle is at this moment, if there is one at this place of a net. */
interface Now {
  readonly x: number;
  readonly y: number;
  /** How far it has come in its life, from 0 to 1, and a number of its own. */
  readonly u: number;
  readonly own: number;
  readonly there: number;
}
/** Everything that comes and goes on the part of the sheet that is seen, one in each square of a net. */
function alive(seen: Seen, gap: number, share: number, salt: number): Now[] {
  const { tall, wide, sec } = seen;
  const [w, h] = [(0.24 + (0.5 * wide) / tall) * tall, 0.8 * tall];
  const [reach, deep] = far(seen);
  const now: Now[] = [];
  for (let i = Math.floor(-w / gap); i * gap < w; i++)
    for (let j = Math.floor((-0.5 * tall) / gap); j * gap < h; j++) {
      const life = 1.7 + 2.2 * roll(i, j, salt);
      const age = sec / life + roll(i, j, salt + 1);
      const t = Math.floor(age) * 97 + salt;
      if (roll(i, j, t + 2) > share) continue;
      const [x, y] = [(i + roll(i, j, t + 3)) * gap, (j + roll(i, j, t + 4)) * gap];
      // what stands far off is as faint as the sheet is there, and that is small
      const there = 1 - grows(0.5, 0.86, Math.hypot(x / reach, y / deep) / tall);
      if (there > 0.05) now.push({ x, y, u: age - Math.floor(age), own: roll(i, j, t + 5), there });
    }
  return now;
}

/**
 * John Wheeler thought of space as the sea: from high up it is smooth, lower down one sees waves, and close by there is foam
 * (Annals of Physics 2, 604, 1957). If it trembles as he thought, it does so by about one Planck length over every distance.
 */
export const planck: Level = {
  id: 'planck',
  name: 'The Planck length',
  say: 'John Wheeler thought that space is like the sea: smooth from high up, with waves lower down, and foam close by.',
  sure: 'unknown',
  unit: PLANCK,
  from: 1500,
  to: 0.3,
  named: 60,
  words: rings(-33, -35, PLANCK),
  begin() {
    let version = 0;
    return (seen) => {
      const { tall, sec } = seen;
      const near = grows(34, 9, tall);
      const pieces: Piece[] = [field(seen, PLANCK, tall, ['paper', 'maths', 0.22 * near])];
      if (near < 0.02) return pieces;
      version++;
      const on = (x: number, y: number, up: number): Vec =>
        turned(LIES, [x, y, heave(x / tall, y / tall, tall, sec) * tall + up]);
      const bubbles = alive(seen, 0.66, 0.85, 100).map(({ x, y, u, own, there }): Copy => {
        const size = near * there * (0.09 + 0.42 * own ** 3) * Math.sin(Math.PI * u) ** 0.6;
        return { at: on(x, y, size * (0.25 + 0.9 * u)), size };
      });
      const handles = alive(seen, 3.4, 0.62, 200).map(({ x, y, u, own, there }): Copy => {
        const size = near * there * (0.45 + 0.5 * own) * Math.sin(Math.PI * u) ** 0.7;
        const a = own * 40;
        const along = turned(LIES, [Math.cos(a), Math.sin(a), 0]);
        const side = turned(LIES, [-Math.sin(a), Math.cos(a), 0]);
        return { at: add(on(x, y, 0), times(UP, -0.12 * size)), size, spin: frame(along, side, UP) };
      });
      pieces.push(
        {
          ...{ shape: handle, many: many('depths/planck/handles', handles, version) },
          ...{ wash: ['paper', 'maths', 0.24], line: 'ink' },
        },
        {
          ...{ shape: tall < 14 ? ball : bead, many: many('depths/planck/bubbles', bubbles, version) },
          ...{ wash: ['maths', 'paper', 0.6], line: 'maths', skin: 'glass', how: [0.8, 1, 0, 0], fine: 0.3 },
        },
      );
      return pieces;
    };
  },
};
