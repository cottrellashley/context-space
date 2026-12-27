import { ball, bead, GRAIN, type Grains, type Piece, unit, type Vec } from '@hkp/solid';
import type { Level } from '../level.ts';
import { type Copy, many } from './build.ts';
import { grows, roll } from './chance.ts';

/** The Planck length in metres, by CODATA 2022. */
export const PLANCK = 1.616255e-35;
/** A sheet of space through the point that the reader goes to, lying a little towards them: two ways along it, and up. */
const EAST: Vec = [1, 0, 0];
const NORTH: Vec = unit([0, 0.42, -0.91]);
const UP: Vec = unit([0, 0.91, 0.42]);
/** How far the sheet is drawn, as a share of the page, and in how many pieces each line is. */
const [REACH, PARTS] = [1.25, 26];
const MOST = 5200;

const smooth = (u: number): number => u * u * (3 - 2 * u);
/** Chance at the corners of a square of the sheet, smooth between them. */
function flat(i: number, j: number, u: number, v: number, salt: number): number {
  const a = roll(i, j, salt);
  const b = roll(i, j + 1, salt);
  const low = a + (roll(i + 1, j, salt) - a) * u;
  return low + (b + (roll(i + 1, j + 1, salt) - b) * u - low) * v;
}
/** Smooth chance over the sheet and in time, from -1 to 1. */
function wave(x: number, y: number, t: number, salt: number): number {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(t);
  const u = smooth(x - i);
  const v = smooth(y - j);
  const a = flat(i, j, u, v, k * 7919 + salt);
  return (a + (flat(i, j, u, v, (k + 1) * 7919 + salt) - a) * smooth(t - k)) * 2 - 1;
}
/**
 * How far space is out of its place, in Planck lengths. If space trembles as is thought, it does so by about one Planck
 * length however large the piece is that one looks at. So from far off it is flat, and close by there is nothing else.
 */
function foam(x: number, y: number, sec: number, tall: number): number {
  let sum = 0;
  for (let wide = 1; wide < tall * 0.9; wide *= 2) {
    // what is much finer than the lines on the page is not drawn
    if (wide < tall / 45) continue;
    sum += 0.62 * wave(x / wide, y / wide, (sec * 1.4) / wide ** 0.25, Math.log2(wide) * 31);
  }
  return sum;
}

/**
 * The sheet as lines at every power of ten. Where one comes closer, finer lines come in between the others. `metres` is how
 * large the unit is, and the sheet trembles if that is the Planck length.
 */
function sheet(grains: Float32Array, tall: number, metres: number, sec: number): Grains {
  const far = tall * REACH;
  const trembles = metres === PLANCK && tall < 900;
  let count = 0;
  const from = Math.floor(Math.log10(tall * metres * 0.03));
  for (let k = from; k <= from + 3; k++) {
    const gap = 10 ** k / metres;
    const strong = grows(0.028, 0.12, gap / tall) * (0.3 + 0.45 * grows(0.12, 0.7, gap / tall));
    if (strong < 0.02 || gap > far * 2) continue;
    const lines = Math.floor(far / gap);
    for (let i = -lines; i <= lines; i++) {
      // this one belongs to the wider lines
      if (i % 10 === 0 && k < from + 3 && (10 * gap) / tall < 8) continue;
      const off = i * gap;
      const half = Math.sqrt(Math.max(0, far * far - off * off));
      for (const across of [true, false]) {
        let [px, py, pz] = [0, 0, 0];
        for (let n = 0; n <= PARTS; n++) {
          const s = (n / PARTS) * 2 - 1;
          const a = across ? off : s * half;
          const b = across ? s * half : off;
          const h = trembles ? foam(a, b, sec, tall) : 0;
          const x = EAST[0] * a + NORTH[0] * b + UP[0] * h;
          const y = EAST[1] * a + NORTH[1] * b + UP[1] * h;
          const z = EAST[2] * a + NORTH[2] * b + UP[2] * h;
          if (n && count < MOST) {
            const dx = x - px;
            const dy = y - py;
            const dz = z - pz;
            const long = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
            const g = count++ * GRAIN;
            grains[g] = (x + px) / 2;
            grains[g + 1] = (y + py) / 2;
            grains[g + 2] = (z + pz) / 2;
            grains[g + 3] = dx / long;
            grains[g + 4] = dy / long;
            grains[g + 5] = dz / long;
            grains[g + 6] = long / 2;
            grains[g + 7] = strong * (1 - Math.min(1, (a * a + b * b) / (far * far)));
          }
          px = x;
          py = y;
          pz = z;
        }
      }
    }
  }
  return { grains, count, wash: 'ink', width: 0.9 };
}

export const space: Level = {
  id: 'space',
  name: 'Unmeasured depths',
  say: 'Nobody has looked as closely as this. The lines are drawn only to show how deep you go: the next finer ones are always ten times as close.',
  sure: 'unknown',
  unit: 1e-19,
  from: 6,
  to: 1.6e-14,
  named: 0.6,
  begin() {
    const grains = new Float32Array(MOST * GRAIN);
    return ({ tall, sec }) => [
      sheet(grains, tall, 1e-19, sec),
      { shape: bead, size: 0.0085 * tall, wash: 'warm', outline: 0.9 },
    ];
  },
};

const BUBBLES = 16;
export const planck: Level = {
  id: 'planck',
  name: 'The Planck length',
  say: 'Here space itself may seethe. What smaller would mean, nobody knows.',
  sure: 'unknown',
  unit: PLANCK,
  from: 1500,
  to: 0.3,
  named: 60,
  begin(seed) {
    const grains = new Float32Array(MOST * GRAIN);
    let version = 0;
    return ({ tall, sec }) => {
      const pieces: Piece[] = [sheet(grains, tall, PLANCK, sec)];
      const near = grows(26, 9, tall);
      if (near < 0.02) return pieces;
      // now and then a piece of it comes loose, and is taken back
      const copies: Copy[] = [];
      for (let i = 0; i < BUBBLES; i++) {
        const life = 1.6 + 1.8 * roll(i, seed, 31);
        const age = sec / life + roll(i, seed, 32);
        const t = Math.floor(age);
        const u = age - t;
        const [a, b] = [(roll(i, t, 33) - 0.5) * 9, (roll(i, t, 34) - 0.5) * 9];
        const h = foam(a, b, sec, tall) + 0.9 * u;
        const at: Vec = [a, NORTH[1] * b + UP[1] * h, NORTH[2] * b + UP[2] * h];
        copies.push({ at, size: near * (0.16 + 0.3 * roll(i, t, 35)) * Math.sin(Math.PI * u) ** 0.7 });
      }
      pieces.push({
        ...{
          shape: ball,
          many: many('depths/planck/bubbles', copies, ++version),
          wash: ['maths', 'paper', 0.6],
        },
        ...{ line: 'maths', skin: 'glass', how: [0.8, 1, 0, 0], fine: 0.3 },
      });
      return pieces;
    };
  },
};
