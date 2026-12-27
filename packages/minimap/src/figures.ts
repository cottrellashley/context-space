import { atom, cell, creature, dinosaur, earth, polyhedron, type Seen } from '@hkp/assets/solid';
import { TAU } from '@hkp/engine';
import {
  aboutX,
  aboutY,
  aboutZ,
  after,
  bead,
  GRAIN,
  Maker,
  type Piece,
  type Shape,
  type Vec,
} from '@hkp/solid';
import { LOOKS } from './looks.ts';

/** What stands for a type on the map. It is what such a thing looked like at the date. */
interface Told {
  readonly ago: number;
  readonly sec: number;
  readonly px: number;
}
export interface Figure {
  readonly tip?: number;
  pieces(told: Told): readonly Piece[];
}
const seen = (t: Told): Seen => ({ ...t, presence: 1, sway: 0, since: 99 });
const look = (id: string, age = 4e9): Figure => {
  const l = LOOKS[id]!;
  return { ...(l.tip !== undefined && { tip: l.tip }), pieces: (t) => l.pieces({ ...t, age }) };
};

/** A body turned on a wheel: how high, and how wide there. */
const wheeled = (key: string, line: readonly (readonly [number, number])[], cols = 30): Shape =>
  new Maker()
    .tube(
      line.map(([y, r]) => ({ at: [0, y, 0] as Vec, tall: r, wide: r })),
      [0, 0, 1],
      cols,
    )
    .shape(key);

const bell = wheeled('bell', [
  [-0.34, 0.001],
  [-0.34, 0.34],
  [-0.3, 0.355],
  [-0.24, 0.31],
  [-0.12, 0.245],
  [0.02, 0.215],
  [0.14, 0.2],
  [0.21, 0.165],
  [0.255, 0.09],
  [0.26, 0.001],
]);
const peak = wheeled('peak', [
  [-0.3, 0.001],
  [-0.3, 0.52],
  [-0.24, 0.42],
  [-0.12, 0.285],
  [0.02, 0.19],
  [0.16, 0.12],
  [0.22, 0.1],
  [0.17, 0.05],
  [0.16, 0.001],
]);
const beam = new Maker().block([0, 0.31, 0], [0.3, 0.035, 0.05]).shape('beam');
const pole = new Maker().block([-0.34, 0, 0], [0.014, 0.5, 0.014]).shape('pole');
const body = new Maker()
  .block([0, -0.12, 0], [0.42, 0.035, 0.15])
  .block([0.26, -0.01, 0], [0.13, 0.08, 0.1], 0.92)
  .block([-0.13, 0, 0], [0.26, 0.09, 0.15])
  .shape('car-body');
const roof = new Maker()
  .block([-0.12, 0.31, 0], [0.29, 0.02, 0.17])
  .block([0.13, 0.19, 0.14], [0.01, 0.11, 0.01])
  .block([0.13, 0.19, -0.14], [0.01, 0.11, 0.01])
  .block([-0.38, 0.19, 0.14], [0.01, 0.11, 0.01])
  .block([-0.38, 0.19, -0.14], [0.01, 0.11, 0.01])
  .shape('car-roof');
const tyre = new Maker()
  .tube(
    Array.from({ length: 25 }, (_, i) => {
      const a = (i / 24) * TAU;
      return { at: [Math.cos(a) * 0.14, Math.sin(a) * 0.14, 0] as Vec, tall: 0.018, wide: 0.022 };
    }),
    [0, 0, 1],
    8,
  )
  .shape('car-tyre');
const spokes = new Maker();
for (let i = 0; i < 5; i++) spokes.block([0, 0, 0], [0.13, 0.006, 0.006], 1, aboutZ((i / 5) * Math.PI));
const spoked = spokes.shape('car-spokes');
const WHEELS: readonly Vec[] = [
  [0.29, -0.2, 0.17],
  [-0.27, -0.2, 0.17],
  [0.29, -0.2, -0.17],
  [-0.27, -0.2, -0.17],
];
const hull = new Maker()
  .tube(
    [
      [-0.42, 0.02, 0.05],
      [-0.36, 0.09, 0.09],
      [-0.15, 0.11, 0.13],
      [0.12, 0.11, 0.13],
      [0.32, 0.08, 0.08],
      [0.46, 0.015, 0.01],
    ].map(([x, tall, wide]) => ({
      at: [x!, -0.27 + Math.abs(x!) * 0.12, 0] as Vec,
      tall: tall!,
      wide: wide!,
    })),
  )
  .shape('hull');
const mast = new Maker().block([0, 0.12, 0], [0.012, 0.36, 0.012]).shape('mast');

let waves = 0;
/** A sheet of cloth in the wind. `belly` is how far it is blown out. */
function cloth(key: string, at: Vec, w: number, h: number, sec: number, belly: number): Piece {
  const line = Array.from({ length: 15 }, (_, i) => {
    const u = i / 14;
    const z = belly ? belly * Math.sin(u * Math.PI) : 0.05 * u * Math.sin(u * 8 - sec * 3);
    return {
      at: [at[0] + u * w, at[1] + (belly ? 0 : 0.015 * Math.sin(u * 7 - sec * 3)), at[2] + z] as Vec,
      tall: h,
      wide: 0.006,
    };
  });
  return { shape: new Maker().tube(line, [0, 0, 1], 12).shape(key, ++waves), wash: 'mind', line: 'mind' };
}
function strokes(all: readonly (readonly [Vec, Vec, number, number])[], width: number): Piece {
  const g = new Float32Array(all.length * GRAIN);
  all.forEach(([at, way, long, dark], i) => {
    g.set([...at, ...way, long, dark], i * GRAIN);
  });
  return { grains: g, count: all.length, wash: 'ink', width };
}

export const FIGURES: Readonly<Record<string, Figure>> = {
  particles: { pieces: (t) => atom.pieces(seen(t)) },
  cells: { pieces: (t) => cell.pieces(seen(t)) },
  animals: {
    pieces: (t) =>
      t.ago > 6.6e7 && t.ago < 2.3e8
        ? dinosaur.pieces(seen(t))
        : creature.pieces(seen({ ...t, ago: Math.max(t.ago, 2.3e7) })),
  },
  people: { pieces: (t) => creature.pieces(seen(t)) },
  made: {
    pieces({ ago, sec }) {
      // a ship under sail, until there were engines
      if (ago > 130) {
        const m = after(aboutY(-0.45), aboutZ(0.05 * Math.sin(sec * 0.9)));
        const parts: Piece[] = [
          { shape: hull, wash: 'mind', line: 'mind', outline: 1.1 },
          { shape: mast, at: [0.14, 0, 0], wash: 'mind', line: 'mind' },
          { shape: mast, at: [-0.16, -0.04, 0], wash: 'mind', line: 'mind' },
          cloth('sail-a', [0.02, 0.2, 0.02], 0.27, 0.19, sec, 0.09),
          cloth('sail-b', [-0.28, 0.14, 0.02], 0.25, 0.17, sec, 0.08),
        ];
        return parts.map((p) => ('shape' in p ? { ...p, turn: m } : p));
      }
      const m = aboutY(-0.6);
      const roll = after(m, aboutZ(-sec * 1.4));
      const at = ([x, y, z]: Vec): Vec => [
        x * Math.cos(0.6) - z * Math.sin(0.6),
        y,
        x * Math.sin(0.6) + z * Math.cos(0.6),
      ];
      return [
        { shape: body, turn: m, wash: 'mind', line: 'mind', outline: 1.1 },
        { shape: roof, turn: m, wash: 'mind', line: 'mind' },
        ...WHEELS.flatMap((w): Piece[] => [
          { shape: tyre, at: at(w), turn: roll, wash: 'ink', line: 'mind', outline: 0.6 },
          { shape: spoked, at: at(w), turn: roll, wash: 'mind', line: 'mind', outline: 0.4 },
        ]),
      ];
    },
  },
  events: {
    pieces({ sec }) {
      const swing = 0.34 * Math.sin(sec * 1.5);
      const m = after(aboutY(0.5), aboutZ(swing));
      const about = (y: number): Vec => [
        Math.sin(swing) * (0.3 - y) * Math.cos(0.5),
        0.3 - (0.3 - y) * Math.cos(swing),
        0,
      ];
      return [
        { shape: beam, turn: aboutY(0.5), wash: 'mind', line: 'mind' },
        { shape: bell, at: about(0), turn: m, wash: 'mind', line: 'mind', outline: 1.1 },
        { shape: bead, at: about(-0.37), size: 0.055, wash: 'mind', line: 'mind' },
      ];
    },
  },
  nations: {
    pieces: ({ sec }) => [
      { shape: pole, wash: 'mind', line: 'mind' },
      cloth('flag', [-0.33, 0.27, 0], 0.72, 0.21, sec, 0),
    ],
  },
  lands: {
    tip: 0.22,
    pieces({ sec }) {
      const smoke = Array.from({ length: 60 }, (_, i): [Vec, Vec, number, number] => {
        const s = (i * 0.61803 + sec * 0.09) % 1;
        const a = i * 2.4 + s * 2;
        const r = 0.03 + 0.13 * s;
        return [
          [Math.cos(a) * r + s * s * 0.14, 0.2 + s * 0.34, Math.sin(a) * r],
          [-Math.sin(a), 0.4, Math.cos(a)],
          0.016,
          0.7 * (1 - s) * Math.min(1, s * 8),
        ];
      });
      return [{ shape: peak, wash: 'ochre', outline: 1.1 }, strokes(smoke, 1.3)];
    },
  },
  bodies: {
    pieces(t) {
      // a star, and what goes round it once there is anything
      const { sec, ago } = t;
      const sun: Piece[] = LOOKS.sun!.pieces({ ...t, age: 4.5e9 }).map((p) =>
        'shape' in p ? { ...p, at: [0, 0, 0] as Vec, size: 0.25 } : p,
      );
      const out: Piece[] = [sun[0]!];
      const rays: [Vec, Vec, number, number][] = [];
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * TAU + sec * 0.04;
        const u: Vec = [Math.cos(a), Math.sin(a), 0];
        const l = 0.016 + 0.012 * (i % 2);
        rays.push([[u[0] * (0.275 + l), u[1] * (0.275 + l), 0], u, l, 0.85]);
      }
      out.push(strokes(rays, 1.2));
      if (ago > 4.5e9) return out;
      const a = sec * 0.12 + 0.6;
      const at: Vec = [Math.cos(a) * 0.42, -0.1 - 0.1 * Math.sin(a), 0.4 * Math.sin(a)];
      const b = sec * 0.5;
      const ball = earth.pieces(seen(t))[0]!;
      if ('shape' in ball) out.push({ ...ball, at, size: 0.12, lamp: [0, 0, 0] });
      out.push({
        ...{ shape: bead, size: 0.032, wash: 'matter', outline: 0.7 },
        at: [at[0] + 0.19 * Math.cos(b), at[1] + 0.03, at[2] + 0.19 * Math.sin(b)],
      });
      return out;
    },
  },
  galaxies: look('galaxy'),
  ideas: { pieces: (t) => polyhedron.pieces(seen(t)) },
};
export const tipOf = (f: Figure) => aboutX(f.tip ?? 0.1);
