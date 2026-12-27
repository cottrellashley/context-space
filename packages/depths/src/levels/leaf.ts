import { seeded, TAU } from '@hkp/engine';
import { Maker, type Piece, type Shape, type Vec } from '@hkp/solid';
import type { Level } from '../level.ts';
import { type Copy, capsule, many, pip, towards } from './build.ts';
import { AXIS } from './cell.ts';

/** One unit is a tenth of a millimetre. */
const UNIT = 1e-4;
/** The skin repeats after so many units, and each piece of it has so many squares. */
const SIDE = 3;
const TOP = 0.62;

/** The skin of a leaf, whose cells hold one another like the pieces of a jigsaw. */
function skin(seed: number, FINE: number): Shape {
  const random = seeded(seed);
  const n = 5;
  const middles = Array.from({ length: n * n }, (_, i) => [
    ((i % n) + 0.5 + (random() - 0.5) * 0.7) * (SIDE / n),
    (Math.floor(i / n) + 0.5 + (random() - 0.5) * 0.7) * (SIDE / n),
  ]);
  const waves = Array.from({ length: 7 }, () => {
    const a = random() * TAU;
    const k = 4 + random() * 4;
    return [
      Math.round(Math.cos(a) * k),
      Math.round(Math.sin(a) * k),
      random() * TAU,
      random() * TAU,
    ] as const;
  });
  const wrap = (d: number): number => d - SIDE * Math.round(d / SIDE);
  /** How far it is to the border between two cells. */
  const border = (x: number, y: number): number => {
    let [u, v] = [x, y];
    for (const [a, b, p, q] of waves) {
      const t = ((a * x + b * y) / SIDE) * TAU;
      u += 0.05 * Math.sin(t + p);
      v += 0.05 * Math.sin(t + q);
    }
    let [one, two] = [9, 9];
    for (const [mx, my] of middles) {
      const d = Math.hypot(wrap(u - mx!), wrap(v - my!));
      if (d < one) [one, two] = [d, one];
      else if (d < two) two = d;
    }
    return two - one;
  };
  const high = (x: number, y: number): number => {
    const edge = Math.min(1, border(x, y) / 0.3);
    return TOP + 0.085 * Math.sqrt(edge * (2 - edge));
  };
  const step = SIDE / FINE;
  const maker = new Maker();
  const corner = (i: number, j: number): void => {
    const p: Vec = [
      (i + 0.5) * step - SIDE / 2,
      (j + 0.5) * step - SIDE / 2,
      high((i + 0.5) * step, (j + 0.5) * step),
    ];
    const e = step;
    const [px, py] = [(i + 0.5) * step, (j + 0.5) * step];
    const dx = (high(px + e * 0.5, py) - high(px - e * 0.5, py)) / e;
    const dy = (high(px, py + e * 0.5) - high(px, py - e * 0.5)) / e;
    const l = Math.hypot(dx, dy, 1);
    const n: Vec = [-dx / l, -dy / l, 1 / l];
    maker.corner(p, n, n, [px * 1.4 + py * 0.5, py * 1.4 - px * 0.5], [border(px, py) - 0.028, 8, 8]);
  };
  for (let j = -1; j < FINE - 1; j++)
    for (let i = -1; i < FINE - 1; i++)
      for (const [a, b] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ] as const)
        corner(i + a, j + b);
  return maker.shape(`depths/skin/${seed}/${FINE}`);
}

/** The round-ended green cells that stand under the skin, side by side. */
const LONG = 0.4;
const WIDE = 0.108;
const long = capsule('depths/palisade', WIDE, LONG, 18, 26);
const MIDDLE: Vec = [AXIS[0] * 0.1, AXIS[1] * 0.1, AXIS[2] * 0.1];

export const leaf: Level = {
  id: 'leaf',
  name: 'Inside a leaf',
  say: 'Under a clear skin the green cells stand side by side, their ends to the light.',
  sure: 'drawn',
  unit: UNIT,
  from: 12,
  to: 0.02,
  named: 1.1,
  words: [
    { name: 'Skin of the leaf', at: [0.55, 0.42, TOP + 0.07], from: 6, to: 1.25 },
    { name: 'Green cells', at: [0.2, 0.17, 0.3], from: 0.95, to: 0.42 },
  ],
  begin(seed) {
    const [near, far] = [skin(seed, 96), skin(seed, 40)];
    const random = seeded(seed + 5);
    const cells: Copy[] = [];
    const green: Copy[] = [];
    const STEP = WIDE * 2.06;
    for (let i = -7; i <= 7; i++)
      for (let j = -7; j <= 7; j++) {
        if (!i && !j) continue;
        const x = MIDDLE[0] + (i + j / 2) * STEP + (random() - 0.5) * 0.014;
        const y = MIDDLE[1] + j * STEP * 0.866 + (random() - 0.5) * 0.014;
        const r = Math.hypot(x, y);
        if (r > 1.15) continue;
        const z = MIDDLE[2] + (random() - 0.5) * 0.07;
        cells.push({ at: [x, y, z], size: 1 });
        for (let k = 0; k < (r < 0.6 ? 17 : 9); k++) {
          const a = random() * TAU;
          const h = z + LONG * (0.98 - 1.3 * random() ** 1.3);
          const w = WIDE * (h > z + LONG - WIDE ? 0.5 : 0.8);
          green.push({
            at: [x + Math.cos(a) * w, y + Math.sin(a) * w, h],
            size: 0.026,
            spin: towards([Math.cos(a), Math.sin(a), h > z + LONG - WIDE ? 0.8 : 0]),
          });
        }
      }
    const sheets: Copy[] = [];
    for (let i = -4; i <= 4; i++)
      for (let j = -3; j <= 3; j++) sheets.push({ at: [i * SIDE, j * SIDE, 0], size: 1 });
    sheets.sort((a, b) => Math.hypot(a.at[0], a.at[1]) - Math.hypot(b.at[0], b.at[1]));
    const all = many('depths/leaf/skin', sheets);
    const stand = many('depths/leaf/cells', cells);
    const grains = many('depths/leaf/green', green);
    // under the green cells it is loose and dark
    const floor: Piece = {
      shape: capsule('depths/leaf/floor', 6, 6.01, 8, 24),
      at: [0, 0, -6.55],
      wash: ['life', 'ink', 0.32],
      outline: 0,
    };
    return ({ tall }) => {
      const out: Piece[] = [];
      if (tall < 7) {
        out.push(floor);
        out.push({
          shape: long,
          many: stand,
          wash: ['life', 'paper', 0.35],
          skin: 'glass',
          how: [0.42, 1, 0.035, 0],
          fine: 0.2,
          outline: 0.8,
        });
        out.push({
          shape: pip,
          size: [1, 1, 0.5],
          many: grains,
          wash: ['life', 'ink', 0.12],
          fine: 0.026,
          outline: 0.7,
        });
      }
      if (tall > 0.35)
        out.push({
          shape: tall > 5 ? far : near,
          many: { ...all, count: tall > 5 ? sheets.length : tall > 2.4 ? 21 : 9 },
          wash: ['life', 'paper', 0.42],
          fine: 0.5,
          outline: 0,
        });
      return out;
    };
  },
};
