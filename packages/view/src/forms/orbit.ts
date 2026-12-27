import { ball, type Piece, type Vec } from '@hkp/solid';
import type { Form, Living, Numbers, Told } from '../form.ts';
import { sayLength, sayNumber } from '../form.ts';
import { facing, Pen } from './pen.ts';

/** Metres from the Earth to the Sun, and seconds in a year. */
const AU = 1.495978707e11;
const YEAR = 365.25 * 86400;
const TAU = Math.PI * 2;
/** The shares of a year that are marked, and swept with strokes. */
const PARTS = 12;

/** Years for once round, by Kepler's third law. */
export const round = (n: Numbers): number => Math.sqrt(n.across! ** 3 / n.mass!);
/** Where it is at a share of its year: along the long way and the short way of the path, from the middle of the path. */
export function where(out: number, share: number): readonly [x: number, y: number] {
  const mean = (share - Math.floor(share)) * TAU;
  let e = mean + out * Math.sin(mean);
  for (let i = 0; i < 12; i++) {
    const d = (e - out * Math.sin(e) - mean) / (1 - out * Math.cos(e));
    e -= d;
    if (Math.abs(d) < 1e-12) break;
  }
  return [Math.cos(e), Math.sqrt(1 - out * out) * Math.sin(e)];
}
/** Kilometres a second, at so many of its longer halves from the star. */
export const quick = (n: Numbers, far: number): number =>
  ((TAU * AU) / YEAR / 1000) * Math.sqrt((n.mass! / n.across!) * (2 / far - 1));

/** Half the length of the path, where the picture is 1 tall. All of it is in the picture, also when it is seen from above. */
const wideOf = (out: number): number => Math.min(0.62, 0.47 / Math.sqrt(1 - out * out));

/** Strokes across a shape that lies flat, all one way and this far apart. */
function hatch(shape: readonly Vec[], apart: number, line: (from: Vec, to: Vec) => void): void {
  const [c, s] = [Math.cos(0.9), Math.sin(0.9)];
  // along the strokes, and across them
  const turned = shape.map((p) => [p[0] * c + p[2] * s, p[2] * c - p[0] * s] as const);
  const across = turned.map((p) => p[1]);
  for (let k = Math.ceil(Math.min(...across) / apart); k * apart < Math.max(...across); k++) {
    const y = k * apart;
    const cuts: number[] = [];
    turned.forEach((a, i) => {
      const b = turned[(i + 1) % turned.length]!;
      if (a[1] > y !== b[1] > y) cuts.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
    });
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const on = (x: number): Vec => [x * c - y * s, 0, x * s + y * c];
      line(on(cuts[i]!), on(cuts[i + 1]!));
    }
  }
}

class Path implements Living {
  readonly #pen = new Pen(700);
  readonly #rays = new Pen(26);

  pieces({ numbers, t, turn, sec, px }: Told): readonly Piece[] {
    const out = numbers.out!;
    const R = wideOf(out);
    const at = (share: number): Vec => {
      const [x, y] = where(out, share);
      return [x * R, 0, -y * R];
    };
    const star: Vec = [out * R, 0, 0];
    const share = t / (round(numbers) * YEAR);
    const planet = at(share);
    const pen = this.#pen.begin();
    // the path, darker where it has just been
    const steps = 260;
    let last = at(0);
    for (let i = 1; i <= steps; i++) {
      const next = at(i / steps);
      const ago = share - i / steps - Math.floor(share - i / steps);
      pen.line(last, next, 0.42 + 0.5 * Math.max(0, 1 - ago * 2.2));
      last = next;
    }
    // what the line from the star sweeps over in a twelfth of its year. It is always as much, so it is always
    // as much ink: the strokes are as far apart on the page wherever it is
    const swept: Vec[] = [star];
    for (let i = 0; i <= 40; i++) swept.push(at(share - i / 40 / PARTS));
    hatch(swept, 4.6 / px, (p, q) => pen.line(p, q, 0.6));
    pen.line(star, swept[1]!, 0.9);
    pen.line(star, swept[41]!, 0.6);
    // where it is at the end of each twelfth
    for (let i = 0; i < PARTS; i++) {
      const p = at(i / PARTS);
      const o: Vec = [p[0] - star[0], 0, p[2] - star[2]];
      const l = Math.hypot(o[0], o[2]) || 1;
      const s = 0.016;
      pen.line(
        [p[0] - (o[0] / l) * s, 0, p[2] - (o[2] / l) * s],
        [p[0] + (o[0] / l) * s, 0, p[2] + (o[2] / l) * s],
        0.95,
      );
    }
    const rays = this.#rays.begin();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * TAU + sec * 0.05;
      const long = 0.022 * (0.75 + 0.5 * (i % 2) + 0.2 * Math.sin(sec * 1.7 + i * 2.4));
      const d = facing(turn, [Math.cos(a), Math.sin(a), 0]);
      const on = (far: number): Vec => [star[0] + d[0] * far, d[1] * far, star[2] + d[2] * far];
      rays.line(on(0.064), on(0.064 + long), 0.85);
    }
    const size = Math.max(0.017, 4.5 / px);
    return [
      pen.piece('ink', 1.1),
      { shape: ball, at: star, size: 0.052, wash: 'warm', skin: 'star', outline: 1.1 },
      rays.piece('ink', 1.2),
      { shape: ball, at: planet, size, wash: 'sea', lamp: star, outline: 1.2 },
    ];
  }

  words({ numbers }: Told): string {
    const out = numbers.out!;
    const year = round(numbers);
    const once = `Once round takes ${sayTime(year * YEAR)}`;
    const [near, far] = [quick(numbers, 1 - out), quick(numbers, 1 + out)].map((v) => sayNumber(v));
    return near === far
      ? `${once}, always at ${near} kilometres a second.`
      : `${once}, at ${near} kilometres a second near the star and at ${far} far from it.`;
  }
}

export function sayTime(seconds: number): string {
  const [n, word] =
    seconds < 90
      ? [seconds, 'second']
      : seconds < 5400
        ? [seconds / 60, 'minute']
        : seconds < 2 * 86400
          ? [seconds / 3600, 'hour']
          : seconds < 2 * YEAR
            ? [seconds / 86400, 'day']
            : [seconds / YEAR, 'year'];
  const text = sayNumber(n);
  return `${text} ${word}${text === '1' ? '' : 's'}`;
}

export const orbit: Form = {
  id: 'orbit',
  name: 'A planet on its way round a star',
  say: 'A planet goes round a star on an oval path. The line between them sweeps over the same area in the same time.',
  numbers: {
    out: { name: 'How stretched the path is', from: 0, to: 0.9, at: 0.4 },
    across: {
      name: 'How far out it is',
      from: 0.01,
      to: 60,
      at: 1,
      log: true,
      say: (v) => sayLength(v * AU),
    },
    mass: {
      name: 'How heavy the star is',
      from: 0.08,
      to: 60,
      at: 1,
      log: true,
      say: (v) => (Math.abs(v - 1) < 0.02 ? 'as the Sun' : `${sayNumber(v)} Suns`),
    },
  },
  clock: {
    pace: (n) => (round(n) * YEAR) / 9,
    say: (t: number) => sayTime(t),
  },
  tall: (n) => (n.across! * AU) / wideOf(n.out!),
  scaleOf: 'along the path',
  wide: 1.4,
  stand: [0, 0.95],
  begin: () => new Path(),
};
