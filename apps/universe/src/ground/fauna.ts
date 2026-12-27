import { add, cross, dot, Maker, type Shape, times, unit, type Vec } from '@hkp/solid';

/**
 * Animals on four legs. One body is drawn for all of them, and what makes a cow a cow is written down as numbers: how deep the
 * chest is, where the head is held, how long the ears are, and what grows on the head. Lengths go by the length of the
 * animal, and heights by the height of its shoulders.
 */
interface Beast {
  /** Half of how deep and how wide the body is, at the chest and at the hips. */
  readonly chest: readonly [deep: number, wide: number];
  readonly hips: readonly [deep: number, wide: number];
  /** How much further the belly hangs than chest and hips. */
  readonly belly?: number;
  /** How far the back rises over the shoulders. */
  readonly hump?: number;
  readonly humps?: 1 | 2;
  /** Where the back of the head is, and how thick the neck is there. */
  readonly head: Vec;
  readonly neck: number;
  /** How long and how thick the head is, how far it points down, and how blunt it ends. */
  readonly face: readonly [long: number, thick: number, down: number, blunt: number];
  readonly leg: number;
  readonly foot?: 'hoof' | 'paw' | 'pillar';
  readonly ear: readonly [long: number, wide: number, up: number];
  readonly horn?: 'cow' | 'long' | 'back' | 'spiral' | 'deer' | 'nose' | 'curl';
  readonly tail: readonly [long: number, thick: number, tuft: number];
  readonly mane?: number;
  readonly nose?: 'trunk' | 'snout';
  readonly tusks?: true;
  readonly stripes?: true;
}
const HORSE: Beast = {
  ...{ chest: [0.25, 0.115], hips: [0.235, 0.12], belly: 0.01, head: [0.41, 1.26, 0], neck: 0.085 },
  ...{ face: [0.2, 0.095, 0.95, 0.62], leg: 0.03, ear: [0.075, 0.018, 1], tail: [0.55, 0.035, 0.03] },
  mane: 0.06,
};
const COW: Beast = {
  ...{ chest: [0.3, 0.125], hips: [0.28, 0.13], belly: 0.05, head: [0.4, 1.02, 0], neck: 0.095 },
  ...{ face: [0.17, 0.105, 0.75, 0.75], leg: 0.032, ear: [0.07, 0.03, 0.05], tail: [0.6, 0.012, 0.022] },
  horn: 'cow',
};
const DEER: Beast = {
  ...{ chest: [0.22, 0.095], hips: [0.21, 0.1], head: [0.38, 1.3, 0], neck: 0.055 },
  ...{ face: [0.15, 0.075, 0.6, 0.45], leg: 0.021, ear: [0.095, 0.03, 0.7], tail: [0.12, 0.022, 0] },
};
const CAT: Beast = {
  ...{ chest: [0.2, 0.085], hips: [0.19, 0.08], head: [0.37, 0.98, 0], neck: 0.08 },
  ...{ face: [0.115, 0.115, 0.3, 0.7], leg: 0.032, foot: 'paw', ear: [0.035, 0.03, 0.9] },
  tail: [0.75, 0.018, 0],
};
const DOG: Beast = {
  ...{ chest: [0.22, 0.085], hips: [0.17, 0.075], head: [0.37, 1.12, 0], neck: 0.07 },
  ...{ face: [0.16, 0.09, 0.3, 0.42], leg: 0.024, foot: 'paw', ear: [0.065, 0.032, 1] },
  tail: [0.42, 0.035, 0],
};
const SHEEP: Beast = {
  ...{ chest: [0.33, 0.165], hips: [0.33, 0.17], belly: 0.02, head: [0.4, 1.08, 0], neck: 0.085 },
  ...{ face: [0.15, 0.085, 0.8, 0.6], leg: 0.024, ear: [0.075, 0.025, 0], tail: [0.2, 0.03, 0] },
};
const GOAT: Beast = {
  ...{ chest: [0.27, 0.11], hips: [0.26, 0.115], belly: 0.03, head: [0.38, 1.18, 0], neck: 0.06 },
  ...{ face: [0.15, 0.08, 0.8, 0.5], leg: 0.025, ear: [0.085, 0.025, -0.1], tail: [0.1, 0.02, 0] },
  horn: 'back',
};
const PIG: Beast = {
  ...{ chest: [0.33, 0.135], hips: [0.33, 0.14], belly: 0.05, head: [0.36, 0.78, 0], neck: 0.125 },
  ...{ face: [0.19, 0.15, 0.42, 0.4], leg: 0.036, ear: [0.085, 0.045, 0.6], tail: [0.16, 0.01, 0] },
  nose: 'snout',
};
const BEAR: Beast = {
  ...{ chest: [0.32, 0.15], hips: [0.33, 0.16], belly: 0.03, head: [0.39, 0.95, 0], neck: 0.12 },
  ...{ face: [0.18, 0.125, 0.4, 0.4], leg: 0.055, foot: 'paw', ear: [0.035, 0.035, 0.9] },
  tail: [0.05, 0.03, 0],
};
const ELEPHANT: Beast = {
  ...{ chest: [0.32, 0.155], hips: [0.3, 0.16], belly: 0.03, head: [0.33, 1.0, 0], neck: 0.14 },
  ...{ face: [0.15, 0.19, 0.9, 0.55], leg: 0.062, foot: 'pillar', ear: [0.17, 0.15, -0.35] },
  ...{ tail: [0.45, 0.012, 0.015], nose: 'trunk', tusks: true },
};
const MAMMOTH: Beast = {
  ...ELEPHANT,
  ...{ hump: 0.1, head: [0.33, 1.12, 0], ear: [0.07, 0.06, -0.35] },
};
const RHINO: Beast = {
  ...{ chest: [0.33, 0.145], hips: [0.33, 0.15], belly: 0.05, head: [0.36, 0.82, 0], neck: 0.13 },
  ...{ face: [0.2, 0.13, 0.6, 0.65], leg: 0.055, foot: 'pillar', ear: [0.06, 0.03, 1], horn: 'nose' },
  tail: [0.3, 0.013, 0.015],
};
const BISON: Beast = {
  ...{ chest: [0.36, 0.135], hips: [0.25, 0.115], belly: 0.02, hump: 0.12, head: [0.4, 0.84, 0], neck: 0.15 },
  ...{ face: [0.17, 0.15, 0.95, 0.7], leg: 0.033, ear: [0.05, 0.025, 0], horn: 'cow' },
  ...{ tail: [0.35, 0.012, 0.02] },
};
const CAMEL: Beast = {
  ...{ chest: [0.22, 0.11], hips: [0.2, 0.11], belly: 0.02, humps: 1, head: [0.44, 1.16, 0], neck: 0.05 },
  ...{ face: [0.15, 0.075, 0.25, 0.6], leg: 0.028, ear: [0.035, 0.02, 0.9], tail: [0.35, 0.014, 0.015] },
};
const LLAMA: Beast = {
  ...{ chest: [0.24, 0.125], hips: [0.24, 0.13], head: [0.36, 1.56, 0], neck: 0.065 },
  ...{ face: [0.13, 0.07, 0.35, 0.55], leg: 0.026, ear: [0.085, 0.022, 1], tail: [0.14, 0.035, 0] },
};
const GIRAFFE: Beast = {
  ...{ chest: [0.16, 0.12], hips: [0.13, 0.11], head: [0.42, 1.72, 0], neck: 0.05 },
  ...{ face: [0.17, 0.045, 0.45, 0.5], leg: 0.034, ear: [0.07, 0.022, 0.2], tail: [0.28, 0.01, 0.02] },
};
/** One that sits and climbs. */
const APE: Beast = {
  ...{ chest: [0.27, 0.2], hips: [0.22, 0.17], belly: 0.03, head: [0.34, 1.02, 0], neck: 0.14 },
  ...{ face: [0.1, 0.17, 0.4, 0.7], leg: 0.065, foot: 'paw', ear: [0.04, 0.03, 0.3], tail: [0, 0, 0] },
};
const STOUT: Beast = {
  ...{ chest: [0.34, 0.15], hips: [0.35, 0.16], belly: 0.06, head: [0.36, 0.8, 0], neck: 0.13 },
  ...{
    face: [0.17, 0.13, 0.35, 0.6],
    leg: 0.045,
    foot: 'paw',
    ear: [0.04, 0.03, 0.7],
    tail: [0.06, 0.02, 0],
  },
};
const HIPPO: Beast = {
  ...STOUT,
  ...{ belly: 0.09, face: [0.21, 0.15, 0.5, 1], leg: 0.055, foot: 'pillar', head: [0.33, 0.78, 0] },
};

/** Which of them a kind is like, by its name in the tables. The first that fits is taken. */
const LIKE: readonly (readonly [RegExp, string, Beast])[] = [
  [/zebra/, 'zebra', { ...HORSE, neck: 0.09, stripes: true, tail: [0.42, 0.016, 0.022] }],
  [/donkey/, 'donkey', { ...HORSE, ear: [0.13, 0.026, 1], head: [0.4, 1.2, 0] }],
  [/horse|hipparion|litoptern|eohippus/, 'horse', HORSE],
  [/longhorn/, 'longhorn', { ...COW, horn: 'long' }],
  [/zebu|water-buffalo/, 'zebu', { ...COW, hump: 0.09, horn: 'long' }],
  [/modern-cow/, 'dairy', { ...COW, horn: undefined, belly: 0.08 } as unknown as Beast],
  [/bison|muskox|yak/, 'bison', BISON],
  [/cow|cattle|ox-|aurochs/, 'cow', COW],
  [/wildebeest/, 'wildebeest', { ...COW, chest: [0.28, 0.1], hips: [0.2, 0.09], hump: 0.05, mane: 0.05 }],
  [
    /moose/,
    'moose',
    { ...DEER, hump: 0.08, horn: 'deer', face: [0.19, 0.095, 0.7, 0.75], head: [0.37, 1.12, 0] },
  ],
  [/red-deer|elk|sika|reindeer|chital/, 'stag', { ...DEER, horn: 'deer' }],
  [/deer|pudu/, 'doe', DEER],
  [/addax|eland|blackbuck/, 'spiral', { ...DEER, chest: [0.25, 0.1], hips: [0.23, 0.1], horn: 'spiral' }],
  [/antelope|gazelle|saiga|pronghorn|chamois/, 'gazelle', { ...DEER, horn: 'back' }],
  [/sheep/, 'sheep', SHEEP],
  [/goat/, 'goat', GOAT],
  [/pig|boar|peccary|oreodont/, 'pig', PIG],
  [/dromedary|camel-herded/, 'camel', CAMEL],
  [/bactrian/, 'bactrian', { ...CAMEL, humps: 2 }],
  [/llama|alpaca|guanaco|vicuna/, 'llama', LLAMA],
  [/giraffe/, 'giraffe', GIRAFFE],
  [/mammoth/, 'mammoth', MAMMOTH],
  [/elephant|gomphothere|deinotherium/, 'elephant', ELEPHANT],
  [/rhino|uintatherium|coryphodon|paraceratherium/, 'rhino', RHINO],
  [/hippo/, 'hippo', HIPPO],
  [/bear|megatherium|diprotodon|anteater/, 'bear', BEAR],
  [/gorilla|orangutan|monkey|langur/, 'ape', APE],
  [/lion/, 'lion', { ...CAT, mane: 0.07, tail: [0.6, 0.014, 0.024] }],
  [/cat|tiger|jaguar|leopard|lemur/, 'cat', CAT],
  [/dog|wolf|dingo|gorgonops|cynognathus|marsupial/, 'dog', DOG],
];
const OTHERWISE = ['stout', STOUT] as const;

type Ring = readonly [x: number, y: number, tall: number, wide: number, tilt?: number];
/** What the points of a part are marked with, so that they are drawn in another colour. The shader has the same numbers. */
export const MARK = {
  ...{ coat: 0, scales: 40, stripes: 50, dark: 99, horn: -99 },
  ...{ skin: 70, lips: 80, hair: 60, white: 110, under: 30 },
} as const;

/** A smooth way through all the rings, in so many steps between two of them. */
export function smoothed(rings: readonly Ring[], steps: number): Ring[] {
  const out: Ring[] = [];
  const at = (i: number): Ring => rings[Math.min(rings.length - 1, Math.max(0, i))]!;
  for (let i = 0; i < rings.length - 1; i++)
    for (let k = 0; k < steps; k++) {
      const u = k / steps;
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push(
        b.map((v, n) => {
          const [p, q, r] = [a[n]!, c[n]!, d[n]!];
          const w = v! + 0.5 * u * (q - p + u * (2 * p - 5 * v! + 4 * q - r + u * (3 * (v! - q) + r - p)));
          return n === 2 || n === 3 ? Math.max(w, 0.0005) : w;
        }) as unknown as Ring,
      );
    }
  out.push(rings[rings.length - 1]!);
  return out;
}
/** A body along places in space, closed at both ends. */
/** By how much each place of a part goes along with a step, or with a beat of the wings. */
export type Sway = (p: Vec) => number;
export function limb(
  m: Maker,
  line: readonly { readonly at: Vec; readonly tall: number; readonly wide: number }[],
  cols: number,
  mark: number,
  side: Vec = [0, 0, 1],
  sway?: Sway,
): void {
  const n = line.length - 1;
  const frame = line.map((p, i) => {
    const t = unit(add(line[Math.min(n, i + 1)]!.at, line[Math.max(0, i - 1)]!.at, -1));
    const s = unit(add(side, t, -dot(side, t)));
    return { ...p, s, u: cross(s, t) };
  });
  const [a, b] = [frame[0]!, frame[n]!];
  rounds(m, [{ ...a, tall: 1e-4, wide: 1e-4 }, ...frame, { ...b, tall: 1e-4, wide: 1e-4 }], cols, mark, sway);
}
/** The skin over rounds whose own directions are known. */
function rounds(
  m: Maker,
  frame: readonly {
    readonly at: Vec;
    readonly tall: number;
    readonly wide: number;
    readonly s: Vec;
    readonly u: Vec;
  }[],
  cols: number,
  mark: number,
  sway?: Sway,
): void {
  const at_ = (i: number, j: number): Vec => {
    const { at, tall, wide, s, u } = frame[i]!;
    const a = (j / cols) * Math.PI * 2;
    const [c, d] = [Math.cos(a) * tall, Math.sin(a) * wide];
    return [at[0] + u[0] * c + s[0] * d, at[1] + u[1] * c + s[1] * d, at[2] + u[2] * c + s[2] * d];
  };
  m.skin(at_, frame.length - 1, cols, (i, j) => [
    mark === MARK.stripes ? mark + frame[i]!.at[0] : mark,
    sway ? sway(at_(i, j)) : 0,
  ]);
}
/** A horn, an ear or a tail: thick at its root and thin at its end. */
export function taper(
  m: Maker,
  way: readonly Vec[],
  thick: number,
  mark: number,
  flat = 1,
  cols = 6,
  sway?: Sway,
): void {
  const n = way.length - 1;
  limb(
    m,
    way.map((at, i) => {
      const w = thick * (i === n ? 0.02 : i ? 1 - (0.8 * i) / n : 1);
      return { at, tall: w, wide: w * flat };
    }),
    cols,
    mark,
    [0, 0, 1],
    sway,
  );
}
/** Brings a drawing to the size of one, and its facings with it. `by` is what the steps go by. */
export function fitted(data: Float32Array, ux: number, uy: number, x0 = 0, by = ux): void {
  for (let i = 0; i < data.length; i += 14) {
    data[i] = (data[i]! - x0) * ux;
    data[i + 1] = data[i + 1]! * uy;
    data[i + 2] = data[i + 2]! * ux;
    data[i + 10] = data[i + 10]! * by;
    for (const o of [3, 6]) {
      const n = unit([data[i + o]! / ux, data[i + o + 1]! / uy, data[i + o + 2]! / ux]);
      for (let c = 0; c < 3; c++) data[i + o + c] = n[c]!;
    }
  }
}

function drawn(name: string, b: Beast, fine: boolean): Shape {
  const m = new Maker();
  const [steps, cols] = fine ? [5, 22] : [1, 8];
  const coat = b.stripes ? MARK.stripes : MARK.coat;
  const [deep, wide] = b.chest;
  const [back, broad] = b.hips;
  const hump = b.hump ?? 0;
  const [hx, hy] = b.head;
  const [long, thick, down, blunt] = b.face;
  const top = 0.98;
  const belly = b.belly ?? 0;
  /** How much taller than long a thing is on the page, for what is round in both. */
  const T = 1.65;
  const nose: Vec = [hx + long * Math.cos(down), hy - long * T * Math.sin(down), 0];
  const mid = (u: number): readonly [number, number] => [hx + (nose[0] - hx) * u, hy + (nose[1] - hy) * u];
  // ---- the body, from the root of the tail to the end of the nose
  const chestY = top - deep;
  const from: readonly [number, number] = [0.25, chestY + 0.03 + hump * 0.3];
  /** Which way the neck goes, and the head from there. */
  const rise = Math.atan2((hy - from[1]) / T, hx - from[0]);
  const rings: Ring[] = [
    [-0.482, top - back * 0.8, 0.004, 0.003, 0],
    [-0.477, top - back * 0.8, back * 0.36, broad * 0.36, 0],
    [-0.455, top - back * 0.86, back * 0.66, broad * 0.66, 0],
    [-0.4, top - back * 0.95, back * 0.9, broad * 0.92, 0],
    [-0.3, top - back, back, broad, 0],
    [-0.12, top - back - belly * 0.7 - 0.012, back + belly * 0.6 - 0.008, broad + belly * 0.35, 0],
    [0.04, chestY + hump * 0.35 - 0.01, deep + belly * 0.5 + hump * 0.35, wide + belly * 0.3, 0.02],
    [0.16, chestY + hump * 0.5, deep + hump * 0.5, wide, 0.08],
    [from[0], from[1], deep * 0.9, wide * 0.86, rise * 0.3],
  ];
  // the neck goes from the breast to the back of the head
  for (const u of [0.3, 0.6, 0.86]) {
    const w = (1 - u) ** 1.5;
    rings.push([
      from[0] + (hx - from[0]) * (0.2 * u + 0.72 * u * u) + 0.03 * Math.sin(u * 3.14),
      from[1] + (hy - from[1]) * u * 0.97,
      deep * 0.8 * w + b.neck * T * (1 - w),
      wide * 0.72 * w + b.neck * 0.68 * (1 - w),
      rise * (0.45 + 0.5 * Math.sin(Math.min(1, u * 1.5) * 1.57)),
    ]);
  }
  const [q1, q2, q3, q4] = [mid(0.1), mid(0.42), mid(0.76), mid(0.95)];
  const slant = -down;
  rings.push([q1[0], q1[1], thick * T * 0.98, thick * 0.66, rise * 0.25 + slant * 0.6]);
  rings.push([q2[0], q2[1], thick * T * 0.86, thick * 0.6, slant]);
  rings.push([q3[0], q3[1], thick * T * (0.34 + 0.34 * blunt), thick * (0.2 + 0.32 * blunt), slant]);
  rings.push([q4[0], q4[1], thick * T * (0.2 + 0.42 * blunt), thick * (0.16 + 0.34 * blunt), slant]);
  rings.push([nose[0], nose[1], thick * T * 0.44 * blunt, thick * 0.36 * blunt, slant]);
  rings.push([nose[0] + 0.004, nose[1] - 0.003, 0.002, 0.001, slant]);
  rounds(
    m,
    smoothed(rings, steps).map(([x, y, tall, w, t = 0]) => ({
      ...{ at: [x, y, 0] as Vec, tall, wide: w },
      ...{ s: [0, 0, 1] as Vec, u: [-Math.sin(t) / T, Math.cos(t), 0] as Vec },
    })),
    cols,
    coat,
  );
  for (const k of b.humps ? (b.humps === 1 ? [-0.06] : [-0.2, 0.1]) : [])
    limb(
      m,
      [0, 0.15, 0.4, 0.7, 0.92, 1].map((u) => ({
        at: [k, 0.8 + 0.42 * u, 0],
        tall: 0.12 * Math.sqrt(Math.max(1e-4, 1 - u ** 2.2)),
        wide: 0.075 * Math.sqrt(Math.max(1e-4, 1 - u ** 2.2)),
      })),
      fine ? 14 : 7,
      MARK.coat,
    );
  // ---- the legs: the hind ones bend back at the hock, and the front ones are straight
  const shin = fine ? 9 : 6;
  for (const z of [1, -1])
    for (const hind of [true, false]) {
      const [x0, w] = hind ? [-0.33, broad] : [0.2, wide];
      const stand = z > 0 ? 0.02 : -0.03;
      const L = b.leg;
      const pillar = b.foot === 'pillar';
      // the legs that stand across from each other step together
      const way: Sway = (p) => (((z > 0 === hind ? -1 : 1) * 0.3) / T) * Math.max(0, 0.75 - p[1]);
      const bend = pillar ? 0.012 : 0.05;
      const line: readonly (readonly [number, number, number, number])[] = hind
        ? [
            [x0 + stand + 0.012, 0.045, L * 0.95, 0.62],
            [x0 + stand - 0.004, 0.12, L * (pillar ? 1 : 0.66), 0.62],
            [x0 + stand - bend * 0.55, 0.36, L * (pillar ? 1.02 : 0.8), 0.6],
            [x0 + stand - bend * 0.3, 0.45, L * 1.15, 0.6],
            [x0 + stand * 0.5 + 0.02, 0.6, L * 1.5 + 0.02, 0.58],
            [x0 + 0.02, 0.72, L * 1.6 + 0.045, 0.55],
            [x0 + 0.02, 0.84, L * 1.2 + 0.03, 0.3],
          ]
        : [
            [x0 + stand + 0.008, 0.045, L * 0.95, 0.7],
            [x0 + stand, 0.12, L * (pillar ? 1 : 0.66), 0.7],
            [x0 + stand + 0.004, 0.36, L * (pillar ? 1.02 : 0.9), 0.7],
            [x0 + stand * 0.5, 0.56, L * 1.35, 0.66],
            [x0, 0.78, L * 1.9, 0.5],
          ];
      limb(
        m,
        smoothed(
          line.map(([x, y, r]) => [x, y, r, r * 0.85] as const),
          fine ? 3 : 1,
        ).map(([x, y, tall, thin], i, all) => {
          const u = i / (all.length - 1);
          const [low, high] = [line[0]![3], line[line.length - 1]![3]];
          return { at: [x, y, z * w * (low + (high - low) * u)], tall, wide: Math.min(thin, w * 0.62) };
        }),
        shin,
        b.stripes ? MARK.stripes : MARK.coat,
        [0, 0, 1],
        way,
      );
      const paw = b.foot === 'paw';
      const at = (y: number, more = 0): Vec => [line[0]![0] + more, y, z * w * line[0]![3]];
      limb(
        m,
        [
          { at: at(0, paw ? L * 0.5 : 0), tall: 0.001, wide: 0.001 },
          { at: at(0.002, paw ? L * 0.5 : 0), tall: L * (paw ? 1.5 : 1.12), wide: L * 1.02 },
          { at: at(0.03, paw ? L * 0.4 : 0), tall: L * (paw ? 1.35 : 1.0), wide: L * 0.95 },
          { at: at(0.06), tall: L * 0.85, wide: L * 0.75 },
        ],
        shin,
        paw || pillar ? MARK.coat : MARK.dark,
        [0, 0, 1],
        way,
      );
    }
  // ---- the tail
  const [tl, tt, tuft] = b.tail;
  if (tl) {
    const lift = tl > 0.6 && b.foot === 'paw' ? 0.12 : 0;
    const way = [0, 0.3, 0.65, 1].map(
      (u): Vec => [
        -0.465 - (0.06 + lift) * Math.sin(Math.min(1, u * 1.6) * 1.57),
        top - back * 0.42 - tl * u * u * 0.4 - tl * u * 0.6 + lift * 2.4 * u * u,
        0,
      ],
    );
    taper(m, way, tt, MARK.coat, 0.8);
    if (tuft) {
      const end = way[3]!;
      limb(
        m,
        [0, 0.3, 0.7, 1].map((u) => ({
          at: add(end, [0, 0.05 - 0.17 * u, 0]),
          tall: tuft * [0.3, 1, 0.9, 0.05][Math.round(u * 3)]!,
          wide: tuft * [0.3, 0.9, 0.8, 0.05][Math.round(u * 3)]!,
        })),
        6,
        MARK.dark,
      );
    }
  }
  if (b.nose === 'trunk') {
    const way = [0, 0.18, 0.4, 0.62, 0.82, 0.96, 1].map(
      (u): Vec => [
        nose[0] - 0.02 + 0.05 * Math.sin(u * 2.6) + 0.05 * u ** 6,
        nose[1] + 0.08 - (nose[1] - 0.02) * u * 0.96,
        0,
      ],
    );
    limb(
      m,
      way.map((at, i) => ({ at, tall: 0.052 * (1 - 0.1 * i), wide: 0.042 * (1 - 0.1 * i) })),
      fine ? 10 : 6,
      MARK.coat,
    );
  }
  if (!fine && b.horn !== 'deer' && b.horn !== 'long' && b.ear[0] < 0.1 && !b.tusks)
    return m.shape(`beast-${name}-far`);

  // ---- what is on the head
  const [el, ew, eu] = b.ear;
  const crown = mid(-0.02);
  const over = thick * T;
  for (const z of [1, -1]) {
    const root: Vec = [crown[0] - 0.012, crown[1] + over * 0.62, z * thick * 0.4];
    // the ears of an elephant lie back along its neck
    const [aft, out] = b.nose === 'trunk' ? [0.8, 0.5] : [0.3, 1.02 - Math.max(0, eu) * 0.72];
    const tip = add(root, [-el * aft, el * T * eu, z * el * out]);
    limb(
      m,
      [0, 0.25, 0.6, 1].map((u) => ({
        at: add(times(root, 1 - u), tip, u),
        tall: ew * [0.55, 1, 0.8, 0.03][Math.round(u * 3)]! * (eu > 0.5 ? 1 : 1.5),
        wide: ew * 0.22,
      })),
      6,
      MARK.coat,
      [1, 0, 0],
    );
    const s = (x: number, y: number, w: number): Vec => [crown[0] + x, crown[1] + over * 0.75 + y, z * w];
    const t = thick;
    if (b.horn === 'cow')
      taper(m, [s(0.01, 0, t * 0.3), s(0.02, 0.05, t * 0.85), s(0.04, 0.14, t * 0.95)], 0.013, MARK.horn);
    if (b.horn === 'long')
      taper(
        m,
        [s(0.01, 0, t * 0.3), s(0.01, 0.02, t * 1.1), s(0.02, 0.08, t * 1.9), s(0, 0.2, t * 2.2)],
        0.015,
        MARK.horn,
      );
    if (b.horn === 'back')
      taper(m, [s(0.02, 0, t * 0.28), s(0, 0.12, t * 0.34), s(-0.05, 0.22, t * 0.5)], 0.013, MARK.dark);
    if (b.horn === 'spiral')
      taper(
        m,
        Array.from({ length: 13 }, (_, i) =>
          s(-0.006 * i + 0.01 * Math.sin(i * 1.3), 0.035 * i, t * 0.3 + 0.004 * i + 0.01 * Math.cos(i * 1.3)),
        ),
        0.013,
        MARK.dark,
      );
    if (b.horn === 'deer') {
      const beam = [
        s(0.01, 0, t * 0.3),
        s(-0.04, 0.15, t * 0.9),
        s(-0.02, 0.32, t * 1.5),
        s(0.05, 0.47, t * 1.4),
      ];
      taper(m, beam, 0.011, MARK.horn);
      for (const [k, x, y, w] of [
        [1, 0.07, 0.1, 0.1],
        [2, 0.07, 0.1, 0.1],
        [2, -0.05, 0.16, 0.1],
      ] as const)
        taper(m, [beam[k]!, add(beam[k]!, [x, y, z * w * 0.3])], 0.008, MARK.horn);
    }
    if (b.tusks) {
      const j = mid(0.75);
      taper(
        m,
        [0, 0.33, 0.66, 1].map(
          (u): Vec => [
            j[0] + 0.17 * Math.sin(u * 1.7),
            j[1] - 0.06 - 0.3 * Math.sin(u * 2.1) * 0.8,
            z * (0.055 + 0.02 * u),
          ],
        ),
        0.016,
        MARK.horn,
      );
    }
    if (!fine) continue;
    // the eyes, and the holes of the nose
    const e = mid(0.36);
    const bead = (at: Vec, r: number): void =>
      limb(
        m,
        [-1, -0.6, 0, 0.6, 1].map((u) => ({
          at: add(at, [0, u * r * T, 0]),
          tall: r * Math.sqrt(Math.max(1e-4, 1 - u * u)),
          wide: r * 0.8 * Math.sqrt(Math.max(1e-4, 1 - u * u)),
        })),
        8,
        MARK.dark,
      );
    bead([e[0] + thick * 0.12, e[1] + over * 0.3, z * thick * 0.5], Math.min(0.0085, thick * 0.11));
    if (b.nose !== 'trunk') {
      const f = mid(0.98);
      bead([f[0], f[1] + over * 0.14 * blunt, z * thick * 0.2 * blunt], thick * 0.05);
    }
  }
  if (b.horn === 'nose') {
    const j = mid(0.86);
    taper(
      m,
      [
        [j[0] + 0.01, j[1] + over * 0.35, 0],
        [j[0] + 0.05, j[1] + over * 0.35 + 0.12, 0],
        [j[0] + 0.05, j[1] + over * 0.35 + 0.28, 0],
      ],
      0.026,
      MARK.horn,
    );
  }
  if (b.mane) {
    // hair along the top of the neck
    const way = smoothed(rings.slice(8, 13), fine ? 4 : 1);
    limb(
      m,
      way.map(([x, y, tall], i) => {
        const u = i / (way.length - 1);
        return {
          at: [x - 0.02, y + tall * 0.72, 0],
          tall: 0.03 + b.mane! * Math.sin(Math.PI * Math.min(1, 0.15 + u * 0.9)) * 0.9,
          wide: 0.016 + b.mane! * 0.22,
        };
      }),
      8,
      MARK.dark,
    );
  }
  return m.shape(`beast-${name}${fine ? '' : '-far'}`);
}

/** An animal from close by, and the same one with fewer corners for further off. */
export interface Drawing {
  /** Kinds that look the same share one. */
  readonly name: string;
  readonly fine: Shape;
  readonly plain: Shape;
  /** How high the middle of the body is, as a part of the whole. */
  readonly core: number;
}
/** A drawing of which each of the two is made when somebody first asks for it, since that takes a while. */
export function drawing(name: string, make: (fine: boolean) => Shape, core: () => number): Drawing {
  let [fine, plain] = [undefined as Shape | undefined, undefined as Shape | undefined];
  return {
    name,
    get fine() {
      fine ??= make(true);
      return fine;
    },
    get plain() {
      plain ??= make(false);
      return plain;
    },
    get core() {
      return core();
    },
  };
}
const made = new Map<string, Drawing>();
/** What an animal on four legs looks like. */
export function beastOf(kind: string): Drawing {
  const [name, b] = LIKE.find(([like]) => like.test(kind))?.slice(1) ?? OTHERWISE;
  let own = made.get(name as string);
  if (!own) {
    own = drawing(
      `beast-${name}`,
      (fine) => drawn(name as string, b as Beast, fine),
      () => 0.78,
    );
    made.set(name as string, own);
  }
  return own;
}
