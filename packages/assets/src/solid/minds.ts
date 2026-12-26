import { clamp, seeded, TAU } from '@hkp/engine';
import {
  aboutX,
  aboutY,
  aboutZ,
  after,
  ball,
  GRAIN,
  hewn,
  Maker,
  type Piece,
  type Shape,
  unit,
  type Vec,
} from '@hkp/solid';
import { since, type Thing } from './thing.ts';

const hemisphere = (side: number): Shape =>
  new Maker()
    .skin(
      (i, j) => {
        const a = (i / 34) * Math.PI;
        const b = (j / 40) * TAU;
        const [x, y, z] = [-Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)];
        // flat below, full at the back, and flat where the two halves meet
        const low = y < 0 ? 0.68 : 1;
        const temple = 0.16 * Math.exp(-((x - 0.25) ** 2) * 9) * clamp(-y * 1.6) * (z * side > 0 ? 1 : 0.3);
        return [
          x * 0.5 * (1 + 0.03 * y),
          (y * low - temple * 0.8) * 0.36 * (1 - 0.12 * x),
          (z * (z * side < 0 ? 0.2 : 1) * 0.29 * (1 - 0.18 * x) + side * 0.045) * (1 + temple),
        ];
      },
      34,
      40,
      (i, j) => [(j / 40) * 1.6, (i / 34) * 1.4],
    )
    .shape(`half${side}`);
const HALVES = [hemisphere(-1), hemisphere(1)];
const stem = new Maker()
  .tube(
    [
      [0, 0.05],
      [0.02, 0.05],
      [0.12, 0.044],
      [0.24, 0.036],
      [0.32, 0.03],
      [0.325, 0.002],
    ].map(([d, r]) => ({ at: [-0.12 - d! * 0.35, -0.14 - d!, 0] as Vec, tall: r!, wide: r! })),
    [0, 0, 1],
    14,
  )
  .shape('stem');
export const brain: Thing = {
  id: 'brain',
  name: 'Brain',
  phase: 2,
  scale: -0.8,
  complexity: 0.72,
  from: 5.2e8,
  rise: 5e7,
  out: ['creature', 'cell'],
  pull: 0.6,
  tall: 1.1,
  touch: 'A thought runs over it.',
  pieces({ ago, sec, since: t, sway }) {
    const folds = 0.12 + 0.88 * since(ago, 9e7, 1.5e6);
    const size = 0.62 + 0.38 * since(ago, 2.5e7, 2e5);
    const own = ((sec * 0.24) % 2.4) - 0.2;
    const wave = t < 3 ? t * 0.6 : own;
    const s = size * (1 + 0.03 * sway);
    const out: Piece[] = HALVES.map((shape) => ({
      shape,
      at: [0, 0.1, 0],
      size: s,
      wash: 'mind',
      line: 'mind',
      skin: 'folds',
      how: [folds, wave, 0, 0],
      outline: 1.2,
    }));
    out.push({
      shape: ball,
      at: [-0.29 * s, 0.1 - 0.23 * s, 0],
      size: [0.15 * s, 0.1 * s, 0.17 * s],
      wash: 'mind',
      line: 'mind',
      turn: aboutZ(0.35),
    });
    out.push({ shape: stem, at: [0, 0.1, 0], size: s, wash: 'mind', line: 'mind' });
    return out;
  },
};

const GOLD = (1 + Math.sqrt(5)) / 2;
const TWELVE: Vec[] = [];
const TWENTY: Vec[] = [];
for (const a of [-1, 1])
  for (const b of [-1, 1]) {
    TWELVE.push(unit([0, a, b * GOLD]), unit([a, b * GOLD, 0]), unit([b * GOLD, 0, a]));
    TWENTY.push(unit([0, a / GOLD, b * GOLD]), unit([a / GOLD, b * GOLD, 0]), unit([b * GOLD, 0, a / GOLD]));
    for (const c of [-1, 1]) TWENTY.push(unit([a, b, c]));
  }
let turnOver = 0;
export const polyhedron: Thing = {
  id: 'polyhedron',
  name: 'Mathematics',
  phase: 3,
  scale: null,
  complexity: 0.86,
  from: 5200,
  rise: 1500,
  out: ['brain', 'city'],
  turn: 0.3,
  tall: 1.05,
  touch: 'Its corners become faces, and its faces corners.',
  pieces({ sec, since: t }) {
    // twelve faces go over into twenty, and back
    const u = 0.5 - 0.5 * Math.cos(sec * 0.28 + (t < 6 ? 5 * (1 - Math.exp(-t)) : 5));
    const e = u * u * (3 - 2 * u);
    const [a, b] = [0.795 + 0.205 * e, 1 - 0.205 * e];
    const shape = hewn(new Maker(), [
      ...TWELVE.map((n) => ({ n, d: a })),
      ...TWENTY.map((n) => ({ n, d: b })),
    ]).shape('poly', ++turnOver);
    return [
      {
        shape,
        size: 0.47,
        turn: after(aboutX(0.35), aboutY(sec * 0.22)),
        wash: 'maths',
        line: 'maths',
        outline: 1.2,
      },
    ];
  },
};

const random = seeded(11);
interface Plot {
  readonly at: Vec;
  readonly far: number;
  readonly turn: number;
  readonly w: number;
  readonly d: number;
  readonly chance: number;
}
const PLOTS: readonly Plot[] = Array.from({ length: 21 * 21 }, (_, i): Plot => {
  const [x, z] = [(i % 21) - 10, Math.floor(i / 21) - 10];
  const p: Vec = [x * 0.044 + (random() - 0.5) * 0.008, 0, z * 0.044 + (random() - 0.5) * 0.008];
  return {
    at: p,
    far: Math.hypot(p[0], p[2]),
    turn: (random() - 0.5) * 0.2,
    w: 0.012 + 0.005 * random(),
    d: 0.012 + 0.005 * random(),
    chance: random(),
  };
})
  .filter((p) => p.far < 0.45)
  .sort((a, b) => a.far - b.far);
const plate = new Maker()
  .skin(
    (i, j) => {
      const r = [0, 0.5, 0.5, 0.47, 0][i]!;
      const y = [0, 0, -0.03, -0.05, -0.05][i]!;
      const a = (j / 56) * TAU;
      return [Math.cos(a) * r, y, Math.sin(a) * r];
    },
    4,
    56,
    (i) => [i * 0.02, 0],
  )
  .shape('plate');
let built: { at: number; shapes: Shape[]; roofs: Shape } | undefined;
function build(ago: number): NonNullable<typeof built> {
  const now = Math.log(ago + 1);
  if (built && Math.abs(built.at - now) < 0.012) return built;
  const grown = since(ago, 1.25e4, 200);
  const spreadOut =
    0.07 + 0.2 * since(ago, 1.2e4, 5000) + 0.1 * since(ago, 3000, 600) + 0.1 * since(ago, 300, 60);
  const high = since(ago, 145, 12);
  const temple = since(ago, 6200, 4300) * (1 - since(ago, 900, 350));
  const walls = new Maker();
  const towers = new Maker();
  const roofs = new Maker();
  for (const p of PLOTS) {
    const here = clamp((spreadOut - p.far) * 22 + (p.chance - 0.5) * 1.4);
    if (here <= 0.02 || (temple > 0.02 && p.far < 0.1) || (p.chance > 0.86 && p.far > 0.06)) continue;
    const middle = Math.exp(-((p.far / 0.19) ** 2));
    const house = 0.007 + 0.006 * p.chance + 0.006 * grown;
    const tower = high * (0.05 + 0.34 * p.chance ** 2.2) * middle * (p.chance > 0.3 ? 1 : 0.2);
    const h = (house + tower) * here;
    const m = aboutY(p.turn * (1 - high));
    const tall = tower > 0.03;
    (tall ? towers : walls).block([p.at[0], h, p.at[2]], [p.w, h, p.d], tall && p.chance > 0.8 ? 0.72 : 1, m);
    if (!tall)
      roofs.block([p.at[0], h * 2 + 0.006 * here, p.at[2]], [p.w * 1.12, 0.006 * here, p.d * 1.12], 0.05, m);
  }
  if (temple > 0.02)
    for (let i = 0; i < 5; i++) {
      const w = 0.085 - i * 0.016;
      const k = clamp(temple * 5 - i);
      if (k > 0) walls.block([0, 0.019 + i * 0.036 * k, 0], [w, 0.018 * k, w]);
    }
  built = {
    at: now,
    shapes: [walls.shape('walls', ++turnOver), towers.shape('towers', turnOver)],
    roofs: roofs.shape('roofs', turnOver),
  };
  return built;
}
const LANES = Array.from({ length: 130 }, () => ({
  lane: Math.round((random() - 0.5) * 16),
  way: random() > 0.5,
  at: random(),
  pace: 0.5 + random(),
}));
export const city: Thing = {
  id: 'city',
  name: 'City',
  phase: 2,
  scale: 4.2,
  complexity: 0.8,
  from: 1.2e4,
  rise: 4000,
  out: ['creature', 'brain', 'earth'],
  pull: 0.8,
  tip: 0.55,
  tall: 1.4,
  rest: 1.2,
  touch: 'Everyone sets off at once.',
  pieces({ ago, sec, since: t }) {
    const { shapes, roofs } = build(ago);
    const y: Vec = [0, -0.16, 0];
    const turn = aboutY(0.6 + sec * 0.05);
    const reach = 0.1 + 0.33 * since(ago, 1.1e4, 150);
    const g = new Float32Array(LANES.length * GRAIN);
    let n = 0;
    const rush = t < 5 ? 1 - Math.exp(-t * 2) : 0;
    const [c, s] = [turn[0], turn[2]];
    for (const l of LANES) {
      if (n > 20 + 110 * since(ago, 6000, 60) + 60 * rush) break;
      const u =
        (((l.at + sec * 0.03 * l.pace * (1 + since(ago, 130, 60) * 2) + rush * l.pace * 0.4 * t) % 1) * 2 -
          1) *
        reach;
      const v = (l.lane + 0.5) * 0.044;
      const [x, z] = l.way ? [u, v] : [v, u];
      if (Math.hypot(x, z) > reach + 0.03) continue;
      const d = l.way ? [c, -s] : [s, c];
      g.set([x * c + z * s, 0.006 + y[1], -x * s + z * c, d[0]!, 0, d[1]!, 0.006, 1], n++ * GRAIN);
    }
    const all: Piece[] = [
      { shape: plate, at: y, size: [1, 1, 1], turn, wash: ago > 9000 ? 'life' : 'ochre', outline: 1.1 },
    ];
    if (shapes[0]!.data.length)
      all.push({ shape: shapes[0]!, at: y, turn, wash: 'paper', line: 'ink', outline: 0.8, fine: 0.05 });
    if (shapes[1]!.data.length)
      all.push({ shape: shapes[1]!, at: y, turn, wash: 'mind', line: 'mind', outline: 0.8, fine: 0.1 });
    if (roofs.data.length)
      all.push({ shape: roofs, at: y, turn, wash: 'ochre', line: 'ink', outline: 0.6, fine: 0.05 });
    all.push({ grains: g, count: n, wash: 'ink', width: 1.8 });
    return all;
  },
};
