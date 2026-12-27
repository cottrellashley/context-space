import { type Thing, thing } from '@hkp/chosen';
import { clamp, mix } from '@hkp/engine';
import { add, long, times, unit, type Vec } from '@hkp/solid';
import { smooth } from './eye.ts';
import { called, earlier, own, stagesOf } from './kin.ts';
import type { Span } from './pace.ts';
import { PAIR, SIRIUS, SMALL_HOLE } from './places.ts';

/** Metres. */
export const SUN = 6.957e8;
export type StarId = 'sun' | 'supergiant' | 'red-dwarf' | 'neutron-star' | 'white-dwarf' | 'black-hole';

interface Stage {
  /** Years before today, so what is still to come is below nothing. */
  readonly from: number;
  readonly to: number;
  /** How long it should take to watch. Nothing, when the end of the star sets the pace. */
  readonly seconds: number;
  readonly say: string;
}
/** The end of a star that throws its outer layers away, and what is left in the middle. */
interface End {
  readonly at: number;
  /** The years after which there is more to see in the middle than in the cloud: when to begin to go in, and to be there. */
  readonly calm: readonly [number, number];
  readonly left: 'white dwarf' | 'neutron star' | 'black hole';
  /** The first years, in which it all happens. */
  readonly first: number;
}
/** What the drawing needs to know of a star beside its history. */
interface Told {
  readonly name: string;
  /** The last moment to go to. */
  readonly last: number;
  readonly end: End;
  /** Where so much happens in a stage that a part of it needs more time: from when until when, and in how many seconds. */
  readonly slow?: readonly (readonly [from: number, to: number, seconds: number])[];
}
interface Life extends Told {
  readonly born: number;
  readonly stages: readonly Stage[];
}

const TIP = -7.59e9;
const LATE = -7.72715e9;
const told: Readonly<Record<StarId, Told>> = {
  sun: {
    name: 'The Sun',
    last: -8.4e9,
    end: { at: LATE, calm: [8e4, 2.1e5], left: 'white dwarf', first: 2e4 },
    slow: [
      [-7.55e9, -7.585e9, 3],
      [-7.585e9, -7.5895e9, 4],
      [-7.5895e9, -7.5912e9, 3],
      [-7.7235e9, -7.72712e9, 5],
      [-7.72717e9, -7.727352e9, 6],
    ],
  },
  supergiant: {
    name: 'Betelgeuse',
    last: -1.3e5,
    end: { at: -1e5, calm: [900, 2600], left: 'neutron star', first: 0.3 },
  },
  // it only fades, and throws nothing off
  'red-dwarf': {
    name: 'Proxima Centauri',
    last: -5e12,
    end: { at: Number.NEGATIVE_INFINITY, calm: [1, 2], left: 'white dwarf', first: 1 },
  },
  'neutron-star': {
    name: 'The Crab pulsar',
    last: -2e7,
    end: { at: 972, calm: [600, 930], left: 'neutron star', first: 0.3 },
    // it swells in a few hundred thousand years, after nearly thirty million of calm
    slow: [[3.55e6, 3.1e6, 4]],
  },
  'white-dwarf': {
    name: 'Sirius B',
    last: -1.3e10,
    end: { at: 126077316, calm: [4e4, 1.1e5], left: 'white dwarf', first: 1e4 },
    // it swells in half a million years, after nearly ninety of calm
    slow: [
      [1.4028e8, 1.3965e8, 4],
      [126067316, 1.26e8, 6],
    ],
  },
  // nothing is thrown off: the core falls in, and the rest goes with it
  'black-hole': {
    name: 'Cygnus X-1',
    last: -2e6,
    end: { at: 5e4, calm: [600, 1.5e4], left: 'black hole', first: 1000 },
    slow: [
      [6.7e5, 6.47e5, 2],
      [6.47e5, 6.4e5, 5],
      [6.4e5, 6e5, 3],
      [7e4, 5e4, 4],
    ],
  },
};
const storyOf = (id: StarId): Thing => thing(id)!;
function lifeOf(id: StarId): Life {
  const by = earlier(id);
  const l = told[id];
  const last = l.last + by;
  const end = { ...l.end, at: l.end.at + by };
  const stages = stagesOf(id)
    // the words about its end begin when the drawing of it does
    .map((s) => (s.looks === 'burst' || (id === 'sun' && s.id === 'nebula') ? { ...s, at: end.at } : s))
    .filter((s) => s.at > last)
    .map(
      (s, i, all): Stage => ({
        from: s.at,
        to: all[i + 1]?.at ?? last,
        // the Sun is made together with its planets, and they say how fast that goes
        seconds: s.looks === 'burst' || (id === 'sun' && s.at > 4.53e9) ? 0 : s.watch,
        say: s.say,
      }),
    );
  const slow = l.slow?.map(([a, b, seconds]) => [a + by, b + by, seconds] as const);
  return { name: called(id), last, end, ...(slow && { slow }), born: storyOf(id).began + by, stages };
}
const known = new Map<StarId, { readonly by: number; readonly life: Life }>();
function life(id: StarId): Life {
  const by = earlier(id);
  const k = known.get(id);
  if (k?.by === by) return k.life;
  const fresh = lifeOf(id);
  known.set(id, { by, life: fresh });
  return fresh;
}
/**
 * The stars that can be gone to. Their stages, widths, heats and clouds are the sourced histories in `packages/chosen`.
 * Each is a real one, or another of its kind that lived earlier: see `kin.ts`.
 */
export const lives = Object.defineProperties(
  {},
  Object.fromEntries(
    (Object.keys(told) as StarId[]).map((id) => [id, { enumerable: true, get: () => life(id) }]),
  ),
) as Readonly<Record<StarId, Life>>;
export const isStar = (id: string): id is StarId => Object.hasOwn(told, id);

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
/** A line through an amount of the history, in the logarithm, because these go through many sizes. */
function amount(id: StarId, of: 'across' | 'kelvin' | 'cloud'): (ago: number) => number {
  const keys = (storyOf(id).amounts[of]?.keys ?? []).filter((k) => k[1] !== null);
  if (!keys.length) return () => 0;
  const line = through(keys.map((k) => [-k[0], Math.log(k[1]!)] as const));
  return (ago) => Math.exp(line(-ago));
}
const each = (of: 'across' | 'kelvin' | 'cloud'): Record<StarId, (ago: number) => number> =>
  Object.fromEntries((Object.keys(told) as StarId[]).map((id) => [id, amount(id, of)])) as Record<
    StarId,
    (ago: number) => number
  >;
const [across, heat_, clouds] = [each('across'), each('kelvin'), each('cloud')];

/** Half of its width in metres, for the star itself or for what is left of it. */
export const wide = (id: StarId, ago: number): number => across[id](own(id, ago)) / 2;
export const kelvin = (id: StarId, ago: number): number => heat_[id](own(id, ago));
/** Whether its end has come, so that only its cloud and its middle are left. */
export const over = (id: StarId, ago: number): boolean => ago < lives[id].end.at;
/** How far the outer layers have come since they were thrown off, or nothing. */
export const cast = (id: StarId, ago: number): number => (over(id, ago) ? clouds[id](own(id, ago)) / 2 : 0);
/** How much can still be seen of the cloud. After the last date that is known for it, it thins away. */
export function haze(id: StarId, ago: number): number {
  const { at } = lives[id].end;
  const last = storyOf(id).amounts.cloud?.keys.findLast((k) => k[1] !== null)?.[0];
  if (last === undefined || !over(id, ago)) return 0;
  const long = at - earlier(id) - last;
  return smooth(long * 3, long * 0.8, at - ago);
}
/** How much of the Sun's weight it still has, which is how tightly it holds its planets. */
export const weight = (ago: number): number =>
  1 - 0.332 * smooth(TIP + 6e6, TIP, ago) - 0.122 * smooth(LATE + 3e6, LATE, ago);

// ---- the star beside the black hole
const ALONE = -1.3e6;
/** How far apart the two are. Only the last distance is measured: they were further apart while the first was so wide. */
export const apart = (ago: number): number =>
  PAIR.apart * (1 + 1.1 * smooth(6.1e5, 6.5e5, own('black-hole', ago)));
/** Half the width of the other star. It has grown to what is measured now, and in the end it falls in as well. */
export function mateWide(ago: number): number {
  const t = own('black-hole', ago);
  return t < ALONE ? 0 : PAIR.wide * (0.45 + 0.55 * smooth(4.7e6, 0, t));
}
/** How much gas goes from one to the other: above nothing it falls to the hole, and below it falls to the other star. */
export function flow(ago: number): number {
  const t = own('black-hole', ago);
  return (
    smooth(5e4, 4.6e4, t) * smooth(ALONE, ALONE + 5e4, t) - smooth(6.6e5, 6.5e5, t) * smooth(6e5, 6.3e5, t)
  );
}

// ---- the bright star beside the white dwarf
const SWELLS = -1.064e9;
/**
 * How far the two are from each other in the mean, and how stretched their path is. When one of them loses weight they
 * drift apart. How they kept out of each other's way before that is not understood, so the path is drawn round.
 */
export function twins(ago: number): readonly [apart: number, stretch: number] {
  const t = own('white-dwarf', ago);
  const first = smooth(1.265e8, 1.26077e8, t);
  const second = smooth(SWELLS + 1e6, SWELLS - 2e6, t);
  return [SIRIUS.apart * mix(0.44, 1, first) * (1 + 0.9 * second), SIRIUS.stretch * first];
}
/** Half the width of the bright one, and its heat. It is measured for today, and in the end it goes the same way. */
export function bright(ago: number): readonly [wide: number, kelvin: number] {
  const t = own('white-dwarf', ago);
  const swell = smooth(SWELLS + 6e7, SWELLS, t);
  const bare = smooth(SWELLS - 1e6, SWELLS - 4e6, t);
  const wide_ = mix(mix(Math.log(SIRIUS.wide), Math.log(1.2e11), swell ** 2), Math.log(8e6), bare);
  const cool = mix(26000, 6500, smooth(SWELLS - 4e6, -5e9, t)) * (1 - 0.55 * smooth(-5e9, -1.2e10, t));
  return [Math.exp(wide_), mix(mix(SIRIUS.kelvin, 3600, smooth(0, 0.5, swell)), cool, bare)];
}

/** How far off the eye should stand to see what matters about it at that moment. */
export function stand(id: StarId, ago: number): number {
  const L = lives[id];
  // while it was an ordinary star
  const r0 = wide(
    id,
    id === 'sun' ? 0 : earlier(id) + storyOf(id).began * (id === 'white-dwarf' ? 0.85 : 0.5),
  );
  const body = (r: number): number => 4.3 * r0 * (r / r0) ** 0.9;
  const { at, calm, left } = L.end;
  if (left === 'black hole') {
    // far enough off for both stars, and then close to the one that has gone dark
    const both = apart(ago) * 4.9;
    const u = smooth(calm[0], calm[1], at - ago);
    return Math.exp(Math.log(both) * (1 - u) + Math.log(SMALL_HOLE * 26) * u);
  }
  const out = cast(id, ago);
  if (!out) return body(wide(id, ago));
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
  for (const [from, to, seconds] of L.slow ?? []) out.push({ from, to, speed: (from - to) / seconds });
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
  blue: smooth(6500, 15000, T),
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
/**
 * Gas that goes from one of a pair to the other, with the hole in the middle and the other star at 1 along the first
 * axis. `way` is 1 when the hole takes it and winds it into a ring, and -1 when the other star does.
 */
export function torn(sec: number, way: number, from: number): Float32Array {
  const g: number[] = [];
  const put = (p: Vec, d: Vec, half: number, wide_: number, dark: number, heat: number): void => {
    g.push(...p, ...unit(d), half, wide_, dark, heat);
  };
  const RING = 0.17;
  /** The way of the gas: straight at first, and then bent aside by the turning of the pair. */
  const at = (u: number): Vec => {
    const x = way > 0 ? from + (RING * 0.8 - from) * u : from + (1 - from) * u;
    return [x, 0, (way > 0 ? 0.2 : -0.14) * Math.sin(u * Math.PI * 0.86) * (way > 0 ? u : 1)];
  };
  for (let i = 0; i < 420; i++) {
    const u = (hash(i, 21) + sec * (0.1 + 0.05 * hash(i, 22))) % 1;
    const loose = 0.075 * (1 - u) ** 1.2 + 0.012;
    const off: Vec = [0, (hash(i, 23) - 0.5) * loose * 2, (hash(i, 24) - 0.5) * loose * 2];
    const p = at(u);
    const q = at(Math.min(1, u + 0.02));
    const ends = Math.min(1, u * 8, (1 - u) * 8);
    put(
      add(p, off),
      add(q, p, -1),
      0.01 + 0.02 * hash(i, 25),
      1.2,
      0.85 * ends,
      0.15 + 0.6 * u * hash(i, 26),
    );
  }
  if (way > 0)
    for (let i = 0; i < 1100; i++) {
      const r = RING * (0.05 + 0.95 * hash(i, 31) ** 0.8);
      const a = -(hash(i, 32) * TAU + (sec * 0.028) / r ** 1.5);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const y = (hash(i, 33) - 0.5) * 0.12 * r;
      const heat = clamp(1.05 - r / RING + 0.25 * hash(i, 34), 0.1, 1);
      put(
        [c * r, y, -s * r],
        [s, 0, c],
        (0.05 + 0.16 * hash(i, 35)) * r,
        1.1 + 0.6 * hash(i, 36),
        0.85,
        heat,
      );
    }
  return new Float32Array(g);
}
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
