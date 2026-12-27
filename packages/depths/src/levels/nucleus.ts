import { add, ball, bead, GRAIN, type Piece, times, turned, unit, type Vec } from '@hkp/solid';
import type { Level } from '../level.ts';
import { type Copy, many } from './build.ts';
import { anywhere, grows, roll } from './chance.ts';

/**
 * The corners of a body with twenty faces: twelve places, each as far from the next. With this distance from the middle the
 * charge reaches as far out as it was measured to, 2.47 femtometres on average (Angeli and Marinova, 2013).
 */
const GOLD = (1 + Math.sqrt(5)) / 2;
const OUT = 2.32;
const corners: readonly Vec[] = [
  [0, 1, GOLD],
  [0, -1, GOLD],
  [0, 1, -GOLD],
  [0, -1, -GOLD],
  [1, GOLD, 0],
  [-1, GOLD, 0],
  [1, -GOLD, 0],
  [-1, -GOLD, 0],
  [GOLD, 0, 1],
  [GOLD, 0, -1],
  [-GOLD, 0, 1],
  [-GOLD, 0, -1],
].map((c) => times(unit(c as unknown as Vec), OUT));
/** The first is the proton that the reader goes into. Six of the twelve are protons, and no three of them are together. */
const PROTONS = [0, 3, 5, 6, 8, 11];
/** How large a proton is: its charge reaches out 0.84 femtometres on average. */
export const PROTON = 0.84;

/** What is in a nucleus, and where each of them is from the proton that the reader goes into. */
export interface Nucleus {
  readonly name: string;
  readonly say: string;
  readonly protons: readonly Vec[];
  readonly neutrons: readonly Vec[];
}
/** The nucleus of carbon has twelve of them, and those stand at the corners of a body with twenty faces. */
const twelve: Pick<Nucleus, 'protons' | 'neutrons'> = {
  protons: PROTONS.map((i) => add(corners[i]!, corners[0]!, -1)),
  neutrons: corners.flatMap((c, i) => (PROTONS.includes(i) ? [] : [add(c, corners[0]!, -1)])),
};
/** How close two of them come: what holds them pushes when they are nearer. */
const APART = 1.85;

/** So many protons and neutrons as close together as they go, with a proton that lies in front as the first. */
export function packed(protons: number, neutrons: number): Pick<Nucleus, 'protons' | 'neutrons'> {
  const n = protons + neutrons;
  if (protons === 6 && neutrons === 6) return twelve;
  const all = new Float64Array(n * 3);
  for (let i = 0; i < n; i++) {
    const out = 1.1 * Math.cbrt(n) * Math.cbrt(roll(i, n, 3));
    all.set(times(anywhere(roll(i, n, 1), roll(i, n, 2)), out), i * 3);
  }
  for (let round = 0; round < 260; round++) {
    // they are drawn to the middle, less and less, and no two may be in one place
    const pull = 0.06 * (1 - round / 260);
    for (let k = 0; k < n * 3; k++) all[k]! -= all[k]! * pull;
    for (let a = 0; a < n * 3; a += 3)
      for (let b = a + 3; b < n * 3; b += 3) {
        const x = all[b]! - all[a]!;
        const y = all[b + 1]! - all[a + 1]!;
        const z = all[b + 2]! - all[a + 2]!;
        const square = x * x + y * y + z * z;
        if (square >= APART * APART) continue;
        const far = Math.sqrt(square) || 1e-3;
        const push = (0.5 * (APART - far)) / far;
        all[a]! -= x * push;
        all[a + 1]! -= y * push;
        all[a + 2]! -= z * push;
        all[b]! += x * push;
        all[b + 1]! += y * push;
        all[b + 2]! += z * push;
      }
  }
  const at = Array.from({ length: n }, (_, i): Vec => [all[i * 3]!, all[i * 3 + 1]!, all[i * 3 + 2]!]);
  // every second one that is met from the front is a proton, as long as there are any
  const front = [...at].sort(
    (a, b) => b[2] - 0.3 * Math.hypot(b[0], b[1]) - a[2] + 0.3 * Math.hypot(a[0], a[1]),
  );
  const [first] = front;
  const order = front.slice(1).sort((a, b) => a[1] + 0.3 * a[0] - b[1] - 0.3 * b[0]);
  const kinds = order.map(
    (_, i) => Math.floor(((i + 1) * (protons - 1)) / (n - 1)) > Math.floor((i * (protons - 1)) / (n - 1)),
  );
  const from = (which: boolean): Vec[] =>
    order.flatMap((p, i) => (kinds[i] === which ? [add(p, first!, -1)] : []));
  return { protons: [[0, 0, 0], ...from(true)], neutrons: from(false) };
}

export const nucleusOf = ({ name, say, protons: P, neutrons: N }: Nucleus): Level => ({
  id: `nucleus/${P.length}`,
  name,
  say,
  sure: 'drawn',
  unit: 1e-15,
  from: 170 * Math.cbrt((P.length + N.length) / 12),
  to: 0.16,
  named: 34,
  words: [
    { name: 'A proton', at: [0.15, 0.95, 0.4], from: 16, to: 5.4 },
    ...(N.length ? [{ name: 'A neutron', at: add(nearest(N), [0.1, 0.9, 0.5]), from: 16, to: 7 }] : []),
  ],
  begin(seed) {
    const home = [...P, ...N];
    const size = 0.98;
    // what holds them only reaches from one to the next
    const pairs = home.flatMap((a, i) =>
      home.flatMap((b, j) => (j > i && Math.hypot(...add(a, b, -1)) < 2.75 ? [[i, j] as const] : [])),
    );
    const grains = new Float32Array(pairs.length * 7 * GRAIN);
    let version = 0;
    return ({ tall, sec }) => {
      // each trembles in its place, and the one that the reader goes to is where all the others are seen from
      const shake = (i: number): Vec => {
        const w = (k: number): number =>
          Math.sin(sec * (2.1 + 1.7 * roll(i, k, seed)) + 6.3 * roll(i, k, seed + 1));
        return [0.13 * w(1) + 0.08 * w(4), 0.13 * w(2) + 0.08 * w(5), 0.13 * w(3) + 0.08 * w(6)];
      };
      const own = shake(0);
      const at = home.map((h, i): Vec => (i ? add(add(h, shake(i)), own, -1) : [0, 0, 0]));
      version++;
      const copies = at.map((p): Copy => ({ at: p, size }));
      let count = 0;
      for (const [i, j] of pairs) {
        const way = add(at[j]!, at[i]!, -1);
        const age = sec * 1.6 + roll(i, j) * 5;
        const beat = Math.floor(age);
        if (roll(i, j, beat) > 0.55) continue;
        for (let k = 0; k < 7; k++) {
          const s = (k + 0.5) / 7;
          const strong = Math.sin(Math.PI * (age - beat)) * Math.sin(Math.PI * s);
          grains.set([...add(at[i]!, way, s), ...unit(way), 0.13, strong], count++ * GRAIN);
        }
      }
      const pieces: Piece[] = [
        {
          shape: P.length + N.length > 20 ? bead : ball,
          many: many(`depths/nucleus/${P.length}/protons`, copies.slice(1, P.length), version),
          wash: 'hot',
          fine: 0.98,
        },
        {
          shape: P.length + N.length > 20 ? bead : ball,
          many: many(`depths/nucleus/${P.length}/neutrons`, copies.slice(P.length), version),
          wash: ['paper', 'matter', 0.45],
          fine: 0.98,
        },
        { grains, count, wash: 'warm', width: 2.2 },
      ];
      // the first one opens, and then only what is in it is left
      const open = grows(9, 2.4, tall);
      if (open < 1)
        pieces.push({
          ...{ shape: ball, size, wash: 'hot', skin: open ? 'glass' : 'plain' },
          ...{ how: [open * 2, 1, 0, 0], outline: Math.max(0, 1 - open * 5) },
        });
      return pieces;
    };
  },
});
const nearest = (all: readonly Vec[]): Vec =>
  [...all].sort((a, b) => Math.hypot(...a) - a[2] - Math.hypot(...b) + b[2])[0]!;

export const nucleus: Level = {
  ...nucleusOf({
    name: 'The nucleus of a carbon atom',
    say: 'Six protons and six neutrons, held together by the strong force. Nearly all the weight of the leaf is in such specks.',
    ...twelve,
  }),
  id: 'nucleus',
};

/** The three colours that quarks can have. They have nothing to do with light: together they come to nothing. */
const COLOURS = ['hot', 'life', 'sea'] as const;
const PAIRS = 15;
/** A gluon is drawn as a coil, as physicists draw it: so many times round, and in so many strokes. */
const [ROUND, COIL] = [9, 108];
/** Where the middle of the proton is from the quark that the reader goes to. */
const MIDDLE: Vec = [0.26, -0.22, -0.3];

export const proton: Level = {
  id: 'proton',
  name: 'A proton',
  say: 'Two up quarks and a down quark, bound by gluons. Between them other quarks come in pairs and go again.',
  sure: 'drawn',
  unit: 1e-15,
  from: 7,
  to: 0.1,
  named: 3.2,
  words: [
    { name: 'Up quark', at: [0.05, 0.12, 0.1], from: 2.4, to: 0.7 },
    { name: 'Down quark', at: [0.62, -0.5, -0.1], from: 2.4, to: 1.1 },
  ],
  begin(seed) {
    const strings = new Float32Array(3 * COIL * GRAIN);
    let version = 0;
    return ({ tall, sec, turn }) => {
      // the other two go round in the proton as seen from the first one
      const a = sec * 0.42;
      const second = add(MIDDLE, [
        0.42 * Math.cos(a) + 0.1 * Math.sin(sec * 1.3),
        0.36 * Math.sin(a * 1.2 + 1),
        0.34 * Math.sin(a),
      ]);
      const third = add(MIDDLE, [
        0.4 * Math.cos(a + 2.4),
        -0.34 + 0.12 * Math.sin(sec * 0.9),
        0.36 * Math.sin(a + 2.4) + 0.1 * Math.cos(sec * 1.1),
      ]);
      const quarks: readonly Vec[] = [[0, 0, 0], second, third];
      const heart = times(add(add(quarks[0]!, second), third), 1 / 3);
      // every gluon that goes from one quark to another changes the colours of both
      const beat = Math.floor(sec / 1.7);
      const own = [0, 1, 2];
      for (let b = Math.max(0, beat - 40); b < beat; b++) {
        const k = Math.floor(roll(b, seed, 7) * 3);
        const [i, j] = [k, (k + 1) % 3];
        [own[i], own[j]] = [own[j]!, own[i]!];
      }
      let n = 0;
      quarks.forEach((q, i) => {
        const way = add(heart, q, -1);
        const far = Math.hypot(...way) || 1e-6;
        const along = times(way, 1 / far);
        const [u, v] = across(along);
        for (let k = 0; k < COIL; k++) {
          const at = (s: number): Vec => {
            const w = s * ROUND * 2 * Math.PI + sec * 3 + i;
            const wide = 0.052 * Math.sin(Math.PI * Math.min(1, s * 1.05 + 0.02)) ** 0.5;
            return add(add(add(q, way, s), u, Math.cos(w) * wide), v, Math.sin(w) * wide);
          };
          const [p, r] = [at(k / COIL), at((k + 1) / COIL)];
          const d = add(r, p, -1);
          const long = Math.hypot(...d);
          strings.set(
            [...times(add(p, r), 0.5), ...times(d, 1 / (long || 1)), long * 0.55, 0.9],
            n++ * GRAIN,
          );
        }
      });
      const pairs: Record<string, Copy[]> = { hot: [], life: [], sea: [] };
      for (let i = 0; i < PAIRS; i++) {
        const life = 0.9 + 0.8 * roll(i, seed, 11);
        const age = sec / life + roll(i, seed, 12);
        const t = Math.floor(age);
        const u = age - t;
        const r = 0.74 * Math.cbrt(roll(i, t, 13));
        const at = add(MIDDLE, anywhere(roll(i, t, 14), roll(i, t, 15)), r);
        const d = anywhere(roll(i, t, 16), roll(i, t, 17));
        const apart = 0.085 * Math.sin(Math.PI * u);
        const small = 0.026 * Math.sin(Math.PI * u) ** 0.6;
        const c = COLOURS[Math.floor(roll(i, t, 18) * 3)]!;
        for (const s of [1, -1]) pairs[c]!.push({ at: add(at, d, s * apart), size: small });
      }
      version++;
      const open = turned(turn, MIDDLE)[2];
      const pieces: Piece[] = [
        {
          ...{ shape: ball, at: MIDDLE, size: PROTON, wash: ['hot', 'paper', 0.45], skin: 'glass' },
          // it is open towards the reader, and far enough for all three to be seen
          ...{ how: [0.62 + Math.max(0, open) * 0.4 + grows(1.2, 0.35, tall) * 1.4, 1, 0, 0], outline: 0 },
        },
        { grains: strings, count: n, wash: 'warm', width: Math.min(5, Math.max(1.3, 1.9 / Math.sqrt(tall))) },
        ...COLOURS.map(
          (c): Piece => ({
            ...{ shape: bead, many: many(`depths/proton/${c}`, pairs[c]!, version), wash: c },
            ...{ fine: 0.026, outline: 0.7 },
          }),
        ),
      ];
      quarks.forEach((at, i) => {
        // the one in the middle of the view belongs to the next level from close by
        const size = i ? 0.085 : Math.min(0.085, 0.024 * tall + 1e-5);
        pieces.push({ shape: i ? ball : bead, at, size, wash: COLOURS[own[i]!]! });
      });
      return pieces;
    };
  },
};

/** Two ways across a way, each at a right angle to the other. */
export function across(way: Vec): readonly [Vec, Vec] {
  const other: Vec = Math.abs(way[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0];
  const u = unit([
    way[1] * other[2] - way[2] * other[1],
    way[2] * other[0] - way[0] * other[2],
    way[0] * other[1] - way[1] * other[0],
  ]);
  return [u, [way[1] * u[2] - way[2] * u[1], way[2] * u[0] - way[0] * u[2], way[0] * u[1] - way[1] * u[0]]];
}
