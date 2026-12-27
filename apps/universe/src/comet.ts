import { thing } from '@hkp/chosen';
import { clamp, mix } from '@hkp/engine';
import { add, cross, long, times, unit, type Vec } from '@hkp/solid';
import { smooth } from './eye.ts';
import type { Span } from './pace.ts';
import { AU, anomaly } from './places.ts';

/**
 * Halley's Comet. The planets pull it about, so no two of its rounds take equally long. Between the returns that people
 * saw it is where it would be if each round had been even, and before and after them the rounds are of the mean length.
 */
const story = thing('comet')!;
export const MADE = story.began;
export const GONE = story.ends!;
const NOW = 2026;
/** When it was closest to the Sun, in years, from the first return that was written down to the next but one. */
const RETURNS = [
  -238.75, -162.12, -85.41, -10.24, 66.07, 141.22, 218.37, 295.3, 374.13, 451.48, 530.74, 607.2, 684.82,
  760.39, 837.16, 912.52, 989.69, 1066.22, 1145.3, 1222.75, 1301.81, 1378.86, 1456.44, 1531.65, 1607.82,
  1682.71, 1759.2, 1835.88, 1910.3, 1986.11, 2061.57, 2134.24,
] as const;
const MEAN = 75.4;
/** How many times it has come round since the first of those returns. It is whole when the comet is closest to the Sun. */
export function rounds(ago: number): number {
  const year = NOW - ago;
  const [first, last] = [RETURNS[0], RETURNS.at(-1)!];
  if (year <= first) return (year - first) / MEAN;
  if (year >= last) return RETURNS.length - 1 + (year - last) / MEAN;
  const i = RETURNS.findIndex((r) => r > year) - 1;
  return i + (year - RETURNS[i]!) / (RETURNS[i + 1]! - RETURNS[i]!);
}

// ---- its path
const D = Math.PI / 180;
const [HALF, STRETCH, TILT, NODE, TURN] = [17.857, 0.9668, 161.96 * D, 59.396 * D, 112.05 * D];
/** Two directions in the plane of its path, along it and across it, with the plane of the planets as the ground. */
const [P, Q] = ((): readonly [Vec, Vec] => {
  const [cn, sn, ct, st, ci, si] = [
    Math.cos(NODE),
    Math.sin(NODE),
    Math.cos(TURN),
    Math.sin(TURN),
    Math.cos(TILT),
    Math.sin(TILT),
  ];
  const flat = (x: number, y: number, z: number): Vec => [x, z, -y];
  return [
    flat(cn * ct - sn * st * ci, sn * ct + cn * st * ci, st * si),
    flat(-cn * st - sn * ct * ci, -sn * st + cn * ct * ci, ct * si),
  ];
})();
/** Half the length of its path in AU, and how stretched it is. It was made among the giants, thrown far out, and caught again. */
function shape(ago: number): readonly [half: number, stretch: number] {
  const out = smooth(4.5073e9, 4.45e9, ago);
  const in_ = smooth(1e5, 7e4, ago);
  const far = mix(Math.log(12), Math.log(2e4), out);
  return [Math.exp(mix(far, Math.log(HALF), in_)), mix(0.05 + 0.3 * out, STRETCH, in_)];
}
const on = (E: number, a: number, e: number): Vec =>
  add(times(P, a * (Math.cos(E) - e)), Q, a * Math.sqrt(1 - e * e) * Math.sin(E));
/** Where it is from the Sun, in metres, in the frame of the Solar System. */
export function cometAt(ago: number, turns: number): Vec {
  const [a, e] = shape(ago);
  return times(on(anomaly(turns * 2 * Math.PI, e), a, e), AU);
}
/** Its whole path as strokes, in AU from the Sun. */
export function cometPath(ago: number): Float32Array {
  const [a, e] = shape(ago);
  const g: number[] = [];
  const N = 300;
  let p = on(0, a, e);
  for (let i = 1; i <= N; i++) {
    const q = on((i / N) * 2 * Math.PI, a, e);
    const d = add(q, p, -1);
    const l = long(d);
    g.push(...times(add(p, q), 0.5), ...times(d, 1 / l), l / 2, 1, 0.75, -1);
    p = q;
  }
  return new Float32Array(g);
}

// ---- what it looks like
/** Half its length in metres. It is about half as wide as it is long, and the history gives the mean of the three. */
export function cometLong(ago: number): number {
  const keys = story.amounts.across.keys;
  const i = keys.findIndex(([at]) => at <= ago);
  const [a, b] = [keys[Math.max(0, i - 1)]!, i < 0 ? keys.at(-1)! : keys[i]!];
  const u = a[0] === b[0] ? 1 : clamp((a[0] - ago) / (a[0] - b[0]));
  return (mix(a[1]!, b[1]!, u) / 2) * 1.36;
}
/** How much of its ice is boiling away. Beyond the path of Mars there is little, and beyond Jupiter none. */
export const awake = (fromSun: number): number => smooth(3.6, 0.9, fromSun / AU);

const hash = (i: number, k: number): number => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
/** The jets that burst from the side that the Sun is on, in half the length of the comet. `sun` is the way to the Sun. */
export function jets(sun: Vec, sec: number): Float32Array {
  const g: number[] = [];
  const side = unit(cross(sun, Math.abs(sun[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));
  const up = cross(sun, side);
  for (let i = 0; i < 620; i++) {
    const j = i % 9;
    const [a, lean] = [hash(j, 1) * Math.PI * 2, 0.2 + 0.75 * hash(j, 2)];
    const f = (hash(i, 3) + sec * (0.1 + 0.05 * hash(i, 4))) % 1;
    const loose = 0.05 + 0.2 * f;
    const way = unit(
      add(
        add(sun, side, Math.cos(a) * lean + (hash(i, 5) - 0.5) * loose),
        up,
        Math.sin(a) * lean + (hash(i, 6) - 0.5) * loose,
      ),
    );
    const l = 0.02 + 0.07 * f;
    g.push(...times(way, 0.5 + 3.2 * f), ...way, l, 1.1, 0.8 * (1 - f) ** 1.4 * smooth(0, 0.08, f), -1);
  }
  return new Float32Array(g);
}
/**
 * Its head and its two tails, one long for the length of the tail. The gas goes straight away from the Sun, and the dust
 * is slower and stays behind on the way that the comet has come. `sun` is the way to the Sun and `ahead` the way it goes.
 */
export function tails(sun: Vec, ahead: Vec, sec: number): Float32Array {
  const g: number[] = [];
  const away = times(sun, -1);
  const behind = unit(add(times(ahead, -1), sun, ahead[0] * sun[0] + ahead[1] * sun[1] + ahead[2] * sun[2]));
  const over = unit(cross(away, behind));
  for (let i = 0; i < 900; i++) {
    const gas = i % 3 === 0;
    const f = (hash(i, 7) ** 1.3 + sec * (gas ? 0.05 : 0.02)) % 1;
    const w = (hash(i, 8) - 0.5) * 2;
    const at = (t: number): Vec => {
      const wide = gas ? 0.012 + 0.03 * t : 0.016 + 0.13 * t;
      const bent = gas ? 0 : 0.34 * t * t;
      return add(
        add(times(away, gas ? t : t * 0.8), behind, bent + w * wide),
        over,
        (hash(i, 9) - 0.5) * 2 * wide * (gas ? 1 : 0.5),
      );
    };
    const [p, q] = [at(f), at(f + 0.01)];
    g.push(...p, ...unit(add(q, p, -1)), 0.012 + 0.022 * hash(i, 10), 1.1);
    g.push((gas ? 0.6 : 0.85) * (1 - f) ** 1.3 * smooth(0, 0.02, f), gas ? -1 : 0.5 + 0.4 * (1 - f));
  }
  // the head
  for (let i = 0; i < 260; i++) {
    const r = 0.004 + 0.016 * hash(i, 11) ** 1.5;
    const [a, z] = [hash(i, 12) * Math.PI * 2, hash(i, 13) * 2 - 1];
    const s = Math.sqrt(1 - z * z);
    const u: Vec = [Math.cos(a) * s, z, Math.sin(a) * s];
    g.push(...times(u, r), ...u, 0.0022, 1.1, 0.9 * (1 - r / 0.021), 0.9);
  }
  return new Float32Array(g);
}

// ---- how to see it
/** From how far off its path is seen, with all the planets that it goes past. */
const PATH = 1.4e13;
const CLOSE = 5e4;
/** While people have watched it, what there is to see is that it comes and goes. Only in 1986 did they see it from close by. */
export function cometStand(ago: number): number {
  const seen =
    smooth(2700, 2350, ago) * smooth(-1500, -400, ago) * (1 - smooth(48, 41, ago) * smooth(36, 39, ago));
  return Math.exp(mix(Math.log(CLOSE), Math.log(PATH), seen));
}
/** How long each stage is watched. So many returns belong to the written ones that these get time to be seen. */
const WATCH: Readonly<Record<string, number>> = { 'first-record': 34, halley: 16, 'heart-seen': 9 };
export const cometSpans: readonly Span[] = [
  ...story.stages.map((s, i, all): Span => {
    const to = all[i + 1]?.at ?? GONE;
    return {
      from: s.at,
      to,
      speed: (s.at - to) / (WATCH[s.id] ?? s.watch),
      ...(s.at < 3000 && { ease: 1.8 }),
    };
  }),
  // in 1986 for a while at its heart, and then slowly enough to see it go out and come back in 2061
  { from: 40.2, to: 39.6, speed: 0.1 },
  { from: 39.6, to: -115, speed: 9 },
];
export const cometSay = (ago: number): string => story.stages.findLast((s) => s.at >= ago)?.say ?? '';
