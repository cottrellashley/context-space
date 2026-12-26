import { clamp } from '@hkp/engine';
import { add, long, times, unit, type Vec } from '@hkp/solid';
import { sunWide } from './data.ts';
import { smooth } from './eye.ts';
import type { Span } from './pace.ts';

/** Metres. */
export const SUN = 6.957e8;
export type StarId = 'sun' | 'supergiant' | 'red-dwarf' | 'neutron-star';

interface Stage {
  /** Years before today, so what is still to come is below nothing. */
  readonly from: number;
  readonly to: number;
  /** How long it should take to watch. */
  readonly seconds: number;
  readonly say: string;
}
/** The end of a star that throws its outer layers away, and what is left in the middle. */
interface End {
  readonly at: number;
  /** How fast the layers fly, in metres a second. */
  readonly speed: number;
  /** The years after which there is more to see in the middle than in the cloud: when to begin to go in, and to be there. */
  readonly calm: readonly [number, number];
  readonly left: 'white dwarf' | 'neutron star';
  /** The first years, in which it all happens. */
  readonly first: number;
}
interface Life {
  readonly name: string;
  readonly born: number;
  /** The last moment that there is something to say about. */
  readonly last: number;
  /** When, how wide in Suns, and how hot its face is in kelvin. */
  readonly keys: readonly (readonly [ago: number, wide: number, kelvin: number])[];
  readonly end: End;
  readonly stages: readonly Stage[];
}

const TIP = -7.59e9;
const LATE = -7.72e9;
/**
 * Four real stars. Sizes and heats at the corners of each life are published values, and the way between them is only
 * a smooth line. Sources: the Sun, Schröder and Smith (2008), table 1; Betelgeuse, Joyce and others (2020), for its
 * width, heat and mass; red dwarfs, Laughlin, Bodenheimer and Adams (1997); the Crab, its light seen in 1054.
 */
export const lives: Readonly<Record<StarId, Life>> = {
  sun: {
    name: 'The Sun',
    born: 4.568e9,
    last: -8.4e9,
    keys: [
      [4.5e9, 0.89, 5596],
      [0, 1, 5774],
      [-2.55e9, 1.11, 5820],
      [-5.42e9, 1.37, 5751],
      [-6.6e9, 2.1, 5100],
      [-7.1e9, 3.4, 4850],
      [TIP + 2e8, 9, 4500],
      [TIP + 5e7, 26, 4050],
      [TIP + 5e6, 83, 3400],
      [TIP + 8e5, 160, 2950],
      [TIP, 256, 2602],
      [TIP - 9e6, 40, 3900],
      [TIP - 2.6e7, 11.2, 4667],
      [TIP - 1e8, 13, 4600],
      [LATE + 1.5e7, 24, 4200],
      [LATE + 2e6, 80, 3500],
      [LATE + 1e3, 179, 3467],
      [LATE, 170, 3500],
      [LATE - 10, 1.5, 20000],
      [LATE - 3e3, 0.03, 110000],
      [LATE - 2e4, 0.0135, 90000],
      [LATE - 1e8, 0.0125, 20000],
      [-8.4e9, 0.0123, 9000],
    ],
    end: { at: LATE, speed: 2e4, calm: [1.6e4, 6e4], left: 'white dwarf', first: 900 },
    stages: [
      {
        from: 4.5665e9,
        to: 4.3e9,
        seconds: 0,
        say: 'The young Sun shrinks and heats up, until hydrogen begins to burn in its middle.',
      },
      {
        from: 4.3e9,
        to: -5.42e9,
        seconds: 22,
        say: 'It turns hydrogen into helium, and it slowly grows brighter as it does.',
      },
      {
        from: -5.42e9,
        to: TIP + 6e7,
        seconds: 12,
        say: 'The hydrogen in its middle is used up. The middle shrinks and the outside swells.',
      },
      {
        from: TIP + 6e7,
        to: TIP,
        seconds: 9,
        say: 'A red giant. It grows past the paths of Mercury and Venus, and probably takes in the Earth.',
      },
      {
        from: TIP,
        to: LATE + 1.6e7,
        seconds: 9,
        say: 'Helium begins to burn. The Sun shrinks again, and is quiet for a hundred million years.',
      },
      { from: LATE + 1.6e7, to: LATE, seconds: 7, say: 'It swells for the last time.' },
      {
        from: LATE,
        to: LATE - 6e4,
        seconds: 0,
        say: 'Its outer layers drift away, and the bare middle is left.',
      },
      {
        from: LATE - 6e4,
        to: -8.4e9,
        seconds: 14,
        say: 'A white dwarf: half of the Sun in a ball as small as the Earth. It has nothing left to burn, and only cools.',
      },
    ],
  },
  supergiant: {
    name: 'Betelgeuse',
    born: 9e6,
    last: -1.2e5 - 4e3,
    keys: [
      [9e6, 9, 31000],
      [8.8e6, 6.2, 34500],
      [3e6, 9, 31500],
      [9e5, 14, 26500],
      [8e5, 15, 27000],
      [7.7e5, 90, 11000],
      [7.4e5, 480, 3800],
      [6e5, 620, 3650],
      [0, 764, 3600],
      [-1e5, 850, 3500],
      [-1.2e5, 880, 3480],
      [-1.2e5 - 0.001, 1.72e-5, 1e6],
      [-2e5, 1.72e-5, 1e6],
    ],
    end: { at: -1.2e5, speed: 4e6, calm: [900, 2600], left: 'neutron star', first: 0.3 },
    stages: [
      {
        from: 9e6,
        to: 9e5,
        seconds: 14,
        say: 'Nearly twenty times as heavy as the Sun, so it burns hot and blue, and it will not last long.',
      },
      { from: 9e5, to: 7e5, seconds: 7, say: 'Its hydrogen runs out, and it swells into a red supergiant.' },
      {
        from: 7e5,
        to: -1.1e5,
        seconds: 12,
        say: 'A red supergiant. In the place of the Sun it would reach almost to Jupiter.',
      },
      {
        from: -1.1e5,
        to: -1.2e5,
        seconds: 6,
        say: 'It will explode one day. Nobody knows when, so the date here is only a guess.',
      },
      {
        from: -1.2e5,
        to: -1.2e5 - 900,
        seconds: 0,
        say: 'Its middle falls in on itself in less than a second, and the rest is thrown out.',
      },
      {
        from: -1.2e5 - 900,
        to: -1.24e5,
        seconds: 0,
        say: 'What is left is probably a neutron star, as heavy as the Sun and as wide as a city.',
      },
    ],
  },
  'red-dwarf': {
    name: 'Proxima Centauri',
    born: 4.85e9,
    last: -4.4e12,
    keys: [
      [4.85e9, 0.9, 2900],
      [4.84e9, 0.45, 2950],
      [4.7e9, 0.2, 2980],
      [4.3e9, 0.154, 2990],
      [0, 0.154, 2990],
      [-1.5e12, 0.17, 3150],
      [-3.2e12, 0.19, 3700],
      [-3.9e12, 0.2, 5000],
      [-4.05e12, 0.17, 5700],
      [-4.15e12, 0.06, 5200],
      [-4.25e12, 0.03, 4200],
      [-4.4e12, 0.025, 3000],
    ],
    end: { at: -9e12, speed: 1, calm: [1, 2], left: 'white dwarf', first: 1 },
    stages: [
      {
        from: 4.85e9,
        to: 4.3e9,
        seconds: 6,
        say: 'Newly made. It takes hundreds of millions of years to shrink to its lasting size.',
      },
      {
        from: 4.3e9,
        to: -2e9,
        seconds: 12,
        say: 'The nearest star to the Sun, and an eighth of its weight. It is cool and dim, and often flares.',
      },
      {
        from: -2e9,
        to: -3.6e12,
        seconds: 18,
        say: 'It uses its fuel so slowly that it lasts for trillions of years. No red dwarf has grown old yet.',
      },
      {
        from: -3.6e12,
        to: -4.1e12,
        seconds: 9,
        say: 'Near its end it does not swell. It only grows hotter, and turns from red towards white.',
      },
      { from: -4.1e12, to: -4.4e12, seconds: 9, say: 'Its fuel is gone, and it fades.' },
    ],
  },
  'neutron-star': {
    name: 'The Crab pulsar',
    born: 2.2e7,
    last: 0,
    keys: [
      [2.2e7, 5, 23000],
      [2.17e7, 3.9, 25500],
      [6e6, 6, 24000],
      [2.4e6, 9, 21000],
      [2.1e6, 300, 3900],
      [1.6e6, 420, 3700],
      [1e4, 560, 3500],
      [971.5, 600, 3450],
      [971.5 - 0.001, 1.72e-5, 1e6],
      [0, 1.72e-5, 1e6],
    ],
    end: { at: 971.5, speed: 1.5e6, calm: [600, 930], left: 'neutron star', first: 0.3 },
    stages: [
      {
        from: 2.2e7,
        to: 2.4e6,
        seconds: 13,
        say: 'It began as a blue star, about ten times as heavy as the Sun.',
      },
      {
        from: 2.4e6,
        to: 971.5,
        seconds: 11,
        say: 'It has swollen into a red supergiant, and is near its end.',
      },
      {
        from: 971.5,
        to: 971.5 - 600,
        seconds: 0,
        say: 'In 1054 people in China wrote down a new star, bright enough to be seen by day. This was it.',
      },
      {
        from: 971.5 - 600,
        to: 0,
        seconds: 0,
        say: 'A neutron star, heavier than the Sun and about 24 kilometres wide. It turns 30 times each second, and is slowed here.',
      },
    ],
  },
};
export const isStar = (id: string): id is StarId => id in lives;

/** A smooth line through points that never goes past any of them. */
function through(points: readonly (readonly [number, number])[]): (x: number) => number {
  const n = points.length;
  const s = points.slice(1).map(([x, y], i) => (y - points[i]![1]) / (x - points[i]![0]));
  const m = points.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const [a, b] = [s[i - 1]!, s[i]!];
    if (a * b <= 0) return 0;
    const [h0, h1] = [points[i]![0] - points[i - 1]![0], points[i + 1]![0] - points[i]![0]];
    const [w0, w1] = [2 * h1 + h0, h1 + 2 * h0];
    return (w0 + w1) / (w0 / a + w1 / b);
  });
  return (x) => {
    if (x <= points[0]![0]) return points[0]![1];
    if (x >= points[n - 1]![0]) return points[n - 1]![1];
    let i = 0;
    while (points[i + 1]![0] < x) i++;
    const [x0, y0] = points[i]!;
    const [x1, y1] = points[i + 1]!;
    const h = x1 - x0;
    const u = (x - x0) / h;
    const v = 1 - u;
    return (
      y0 * v * v * (1 + 2 * u) + y1 * u * u * (3 - 2 * u) + h * (m[i]! * u * v * v - m[i + 1]! * u * u * v)
    );
  };
}
const lines = Object.fromEntries(
  Object.entries(lives).map(([id, l]) => [
    id,
    [1, 2].map((k) => through(l.keys.map((p) => [-p[0], Math.log(p[k]!)] as const))),
  ]),
) as unknown as Record<StarId, [(x: number) => number, (x: number) => number]>;

/** Half of its width in metres, for the star itself or for what is left of it. */
export function wide(id: StarId, ago: number): number {
  if (id === 'sun' && ago > 4.5e9) return SUN * sunWide(ago);
  return SUN * Math.exp(lines[id][0](-ago));
}
export const kelvin = (id: StarId, ago: number): number => Math.exp(lines[id][1](-ago));
const YEAR = 3.15576e7;
/** How far the outer layers have come since they were thrown off, or nothing. */
export function cast(id: StarId, ago: number): number {
  const { at, speed } = lives[id].end;
  return ago < at ? (at - ago) * YEAR * speed + wide(id, at + 1e-9) * 0.5 : 0;
}
/** How much of the Sun's weight it still has, which is how tightly it holds its planets. */
export const weight = (ago: number): number =>
  1 - 0.332 * smooth(TIP + 6e6, TIP, ago) - 0.122 * smooth(LATE + 3e6, LATE, ago);

/** How far off the eye should stand to see what matters about it at that moment. */
export function stand(id: StarId, ago: number): number {
  const L = lives[id];
  const r0 = wide(id, id === 'sun' ? 0 : L.born * 0.5);
  const body = (r: number): number => 4.3 * r0 * (r / r0) ** 0.9;
  const out = cast(id, ago);
  if (!out) return body(wide(id, ago));
  const { at, calm, left } = L.end;
  const before = body(wide(id, at + 1e-9));
  const close = left === 'neutron star' ? 1.3e5 : wide(id, ago) * 4.5;
  const cloud = Math.max(before, out * 2.9);
  const u = smooth(calm[0], calm[1], at - ago);
  return Math.exp(Math.log(cloud) * (1 - u) + Math.log(close) * u);
}
export function spansOf(id: StarId): readonly Span[] {
  const L = lives[id];
  const out: Span[] = L.stages
    .filter((s) => s.seconds)
    .map((s) => ({ from: s.from, to: s.to, speed: (s.from - s.to) / s.seconds }));
  if (L.end.at > L.last)
    out.push({
      from: L.end.at + L.end.first * 0.4,
      to: L.end.at - L.end.first,
      speed: L.end.first / 4,
      ease: 1.8,
      after: 0.75,
    });
  return out;
}
export const sayOf = (id: StarId, ago: number): string =>
  lives[id].stages.find((s) => ago <= s.from && ago >= s.to)?.say ?? '';

/** The colours of its face: how far it is towards blue, and how far towards deep red. */
export const colour = (T: number): { blue: number; red: number } => ({
  blue: smooth(6500, 24000, T),
  red: smooth(5300, 2700, T),
});

// ---- strokes
const TAU = Math.PI * 2;
const hash = (i: number, k: number): number => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const cross3 = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
/** A rolling field. The threads of a burst star lie where it goes through nothing, so they join up into a net. */
const field = (p: Vec, k: number): number =>
  Math.sin(p[0] * 4.1 + 1.7 * Math.sin(p[1] * 3.3 + k)) +
  Math.sin(p[1] * 4.7 + 1.9 * Math.sin(p[2] * 3.7 + k * 2)) +
  Math.sin(p[2] * 4.3 + 1.6 * Math.sin(p[0] * 3.9 + k * 3));
interface Thread {
  readonly p: Vec;
  readonly lie: Vec;
  readonly size: number;
  readonly id: number;
  readonly fine: boolean;
}
let net: readonly Thread[] | undefined;
function threads(): readonly Thread[] {
  const out: Thread[] = [];
  for (let i = 0; out.length < 6500 && i < 90000; i++) {
    const z = 2 * hash(i, 1) - 1;
    const a = hash(i, 2) * TAU;
    const r = Math.sqrt(1 - z * z);
    const d: Vec = [r * Math.cos(a), z, r * Math.sin(a)];
    const p = times(d, 0.42 + 0.58 * hash(i, 3) ** 0.55);
    const f = field(p, 1);
    const fine = hash(i, 4) < 0.07;
    if (!fine && Math.abs(f) > 0.13) continue;
    const e = 0.01;
    const slope: Vec = [
      field(add(p, [e, 0, 0]), 1) - f,
      field(add(p, [0, e, 0]), 1) - f,
      field(add(p, [0, 0, e]), 1) - f,
    ];
    const along = cross3(slope, d);
    const lie = fine || long(along) < 1e-6 ? d : unit(add(unit(along), d, 0.12 * Math.sin(p[0] * 9)));
    out.push({ p: [p[0] * 1.15, p[1] * 0.84, p[2]], lie, size: hash(i, 5), id: hash(i, 6), fine });
  }
  return out;
}
/** The cloud of what was thrown out, one long each way. `heat` is how much of it still glows. */
export function cloud(heat: number, few: number): Float32Array {
  net ??= threads();
  const g: number[] = [];
  for (const t of net) {
    if (t.id > few) continue;
    const near = long(t.p);
    const glow = t.id < 0.35 + 0.6 * heat && near < 0.75 + heat;
    g.push(...t.p, ...t.lie, t.fine ? 0.004 + 0.012 * t.size : 0.018 + 0.034 * t.size);
    g.push(0.6 + 0.9 * t.size ** 2, (t.fine ? 0.3 : 0.4) + 0.4 * t.size);
    g.push(glow ? clamp(0.2 + 0.6 * t.id + 0.45 * heat) : -1);
  }
  return new Float32Array(g);
}

/** What two worlds throw up when they meet: a hot ring that gathers into the Moon. In the radius of the Earth. */
export function ring(sec: number, heat: number, eye: Vec): Float32Array {
  const g: number[] = [];
  for (let i = 0; i < 1500; i++) {
    const r = 1.25 + 2.3 * hash(i, 11) ** 1.4;
    const a = hash(i, 12) * TAU + (sec * 1.6) / r ** 1.5;
    const y = (hash(i, 13) - 0.5) * 0.34 * r * (0.25 + heat);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const p: Vec = [c * r, y, -s * r];
    // what is behind the Earth is not seen
    const deep = (p[0] * eye[0] + p[1] * eye[1] + p[2] * eye[2]) / long(eye);
    if (deep < 0 && long(p) ** 2 - deep ** 2 < 1.05) continue;
    g.push(...p, -s, 0, -c, 0.02 + 0.07 * hash(i, 14), 0.8 + 1.4 * hash(i, 15) ** 2, 0.8);
    g.push(hash(i, 16) < 0.25 + heat ? clamp(0.15 + 0.5 * hash(i, 17) + 0.5 * heat) : -1);
  }
  return new Float32Array(g);
}

const TILT = 1.05;
/**
 * The space close to a neutron star, in its own radius: the lines that its magnet makes and the two beams, turned by
 * `turn`. What lies behind the star comes first, so that the star can be drawn between the two.
 */
export function magnet(turn: number, eye: Vec, sec: number): readonly [Float32Array, Float32Array] {
  const parts: [number[], number[]] = [[], []];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [ct, st] = [Math.cos(TILT), Math.sin(TILT)];
  const lay = (v: Vec): Vec => {
    const t: Vec = [v[0] * ct + v[1] * st, -v[0] * st + v[1] * ct, v[2]];
    return [t[0] * c + t[2] * s, t[1], -t[0] * s + t[2] * c];
  };
  const put = (a: Vec, b: Vec, w: number, k: number, heat: number): void => {
    const [A, B] = [lay(a), lay(b)];
    const m = times(add(A, B), 0.5);
    const d = add(B, A, -1);
    const l = long(d);
    parts[m[0] * eye[0] + m[1] * eye[1] + m[2] * eye[2] > 0 ? 1 : 0].push(
      ...m,
      ...times(d, 1 / l),
      l / 2,
      w,
      k,
      heat,
    );
  };
  for (const [L, n, k] of [
    [2.6, 8, 0.7],
    [4.4, 8, 0.55],
    [6.8, 8, 0.38],
  ] as const)
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU + L;
      const edge = Math.asin(Math.sqrt(1 / L));
      let was: Vec | undefined;
      for (let i = 0; i <= 44; i++) {
        const t = edge + ((Math.PI - 2 * edge) * i) / 44;
        const r = L * Math.sin(t) ** 2;
        const p: Vec = [r * Math.sin(t) * Math.cos(a), r * Math.cos(t), r * Math.sin(t) * Math.sin(a)];
        if (was) put(was, p, 1, k, -1);
        was = p;
      }
    }
  for (let i = 0; i < 520; i++) {
    const side = i % 2 ? 1 : -1;
    const f = (hash(i, 5) + sec * (0.25 + 0.2 * hash(i, 6))) % 1;
    const y = 1 + 27 * f ** 1.4;
    const a = hash(i, 7) * TAU;
    const q = Math.sqrt(hash(i, 8)) * 0.13;
    const go: Vec = [Math.cos(a) * q, side, Math.sin(a) * q];
    const l = 0.12 + 0.7 * f;
    put(
      times(go, y),
      times(go, y + l * 2),
      1.2,
      (1 - f) ** 1.2 * 0.95,
      clamp(1 - 1.1 * f + 0.2 * hash(i, 9)),
    );
  }
  return [new Float32Array(parts[0]), new Float32Array(parts[1])];
}
