import { aboutY, aboutZ, add, after, Maker, type Shape, type Vec } from '@hkp/solid';
import { chance, wave } from './setting.ts';

const TAU = Math.PI * 2;
/** A crown or a bush: a ball that has grown unevenly. */
function lump(m: Maker, at: Vec, size: Vec, seed: number, rows: number, cols: number): void {
  m.skin(
    (i, j) => {
      const a = (i / rows) * Math.PI;
      const b = (j / cols) * TAU;
      const n: Vec = [Math.sin(a) * Math.cos(b), -Math.cos(a), -Math.sin(a) * Math.sin(b)];
      const r =
        1 +
        0.2 * wave(n[0] * 2.1 + seed, n[1] * 2.1 + n[2] * 1.7, seed) +
        0.1 * wave(n[0] * 5 + 3, n[2] * 5 + n[1] * 4, seed + 1);
      return add(at, [n[0] * size[0] * r, n[1] * size[1] * r, n[2] * size[2] * r]);
    },
    rows,
    cols,
    (i, j) => [(i / rows) * Math.PI, (j / cols) * 3.7],
  );
}
const trunk = (m: Maker, to: number, thick: number, lean = 0, cols = 7): void => {
  m.tube(
    [0, 0.12, 0.5, 1].map((u) => ({
      at: [lean * u * u, u * to, 0] as Vec,
      tall: thick * (u === 0 ? 1.5 : 1 - 0.45 * u),
      wide: thick * (u === 0 ? 1.5 : 1 - 0.45 * u),
    })),
    [0, 0, 1],
    cols,
  );
};
/** Two shapes for each plant: the wood and the green, each one metre tall. A plain one has fewer corners, for far off. */
export interface Model {
  readonly wood?: Shape;
  /** The trunk alone, for whoever stands beside it. */
  readonly bole?: Shape;
  readonly green: Shape;
  readonly plain?: Shape;
  /** Fewer still, for what is no larger than a letter on the page, and next to none for what is only a few pixels high. */
  readonly small?: Shape;
  readonly tiny?: Shape;
}
/**
 * The trunk of a tree that is gone up to, which goes round the one that it has from afar. It has roots that spread, and
 * the two measures of each corner are how far round and how far up it is, both against its thickness, for the bark.
 */
function bole(to: number, thick: number, lean: number, k: number): Shape {
  const m = new Maker();
  const [rows, cols] = [44, 48];
  const up = (i: number): number => (i / rows) ** 2.2;
  m.skin(
    (i, j) => {
      const [u, b] = [up(i), (j / cols) * TAU];
      // as thick as the plain one is there, and a little more
      const plain = u < 0.12 ? 1.5 - (u / 0.12) * 0.554 : 1 - 0.45 * u;
      const foot = Math.exp(-u * to * 40);
      const roots =
        foot * (0.3 + 0.5 * Math.max(0, Math.sin(b * 5 + k * 2 + 0.8 * Math.sin(b * 2 + k))) ** 2);
      const r = thick * (plain * 1.12 + roots + 0.05 * wave(Math.cos(b) * 2 + k, Math.sin(b) * 2 + u * 9, k));
      return [lean * u * u + Math.cos(b) * r, u * (to + 0.02) - 0.02, -Math.sin(b) * r];
    },
    rows,
    cols,
    (i, j) => [(j / cols) * TAU, (up(i) * (to + 0.02)) / thick],
  );
  return m.shape(`bole${to}${k}`);
}
function broadleaf(k: number): Model {
  const [wood, green, plain] = [new Maker(), new Maker(), new Maker()];
  trunk(wood, 0.62, 0.021, 0.03 * (chance(k, 1, 3) - 0.5));
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + k;
    const up = 0.3 + 0.07 * i;
    wood.tube(
      [0, 0.5, 1].map((u) => ({
        at: [Math.cos(a) * 0.26 * u, up + 0.2 * u, Math.sin(a) * 0.26 * u] as Vec,
        tall: 0.009 * (1 - 0.6 * u),
        wide: 0.009 * (1 - 0.6 * u),
      })),
      [0, 0, 1],
      5,
    );
  }
  lump(green, [0, 0.74, 0], [0.34, 0.25, 0.34], k * 7 + 1, 11, 16);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + k * 0.7;
    const s = 0.17 + 0.06 * chance(k, i, 4);
    lump(
      green,
      [Math.cos(a) * 0.27, 0.56 + 0.14 * chance(k, i, 5), Math.sin(a) * 0.27],
      [s, s * 0.78, s],
      k * 7 + i + 2,
      8,
      12,
    );
  }
  trunk(plain, 0.5, 0.022, 0, 3);
  lump(plain, [0, 0.68, 0], [0.42, 0.33, 0.42], k * 7 + 1, 6, 9);
  const small = new Maker();
  small.tube(
    [
      { at: [0, 0, 0], tall: 0.028, wide: 0.028 },
      { at: [0, 0.5, 0], tall: 0.013, wide: 0.013 },
    ],
    [0, 0, 1],
    3,
  );
  lump(small, [0, 0.68, 0], [0.42, 0.33, 0.42], k * 7 + 1, 4, 7);
  const tiny = new Maker();
  lump(tiny, [0, 0.62, 0], [0.42, 0.38, 0.42], k * 7 + 1, 3, 5);
  return {
    wood: wood.shape(`wood${k}`),
    bole: bole(0.62, 0.021, 0.03 * (chance(k, 1, 3) - 0.5), k),
    green: green.shape(`green${k}`),
    plain: plain.shape(`plain${k}`),
    small: small.shape(`small${k}`),
    tiny: tiny.shape(`tiny${k}`),
  };
}
function conifer(k: number): Model {
  const [wood, green, plain] = [new Maker(), new Maker(), new Maker()];
  trunk(wood, 0.9, 0.018);
  const tier = (m: Maker, y: number, r: number, tall: number, cols: number): void => {
    m.skin(
      (i, j) => {
        const u = i / 3;
        const b = (j / cols) * TAU;
        const w = i === 0 ? 0.02 : r * u ** 0.85 * (1 + (i === 3 ? 0.16 * (j % 2 ? 1 : -1) : 0));
        return [Math.cos(b) * w, y + tall * (1 - u) - (i === 3 && j % 2 ? 0.02 : 0), Math.sin(b) * w];
      },
      3,
      cols,
      (i, j) => [i * 0.6, (j / cols) * 5],
    );
  };
  for (let i = 0; i < 8; i++) {
    const u = i / 8;
    tier(green, 0.17 + 0.74 * u, 0.5 * (1 - u) ** 0.8 * (0.85 + 0.3 * chance(k, i, 9)) + 0.04, 0.2, 14);
  }
  for (let i = 0; i < 3; i++) tier(plain, 0.14 + 0.26 * i, 0.48 - 0.13 * i, 0.38, 7);
  const tiny = new Maker();
  tier(tiny, 0.12, 0.44, 0.88, 5);
  return {
    tiny: tiny.shape(`ctiny${k}`),
    wood: wood.shape(`cwood${k}`),
    bole: bole(0.9, 0.018, 0, k),
    green: green.shape(`cgreen${k}`),
    plain: plain.shape(`cplain${k}`),
  };
}
/** One long leaf that bends over, with leaflets along it, from the middle of a plant. */
function frond(m: Maker, from: Vec, a: number, out: number, up: number, wide: number, parts: number): void {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const spine = (u: number): Vec => add(from, [c * out * u, up * Math.sin(u * 2.3) * 0.9, s * out * u]);
  for (let i = 1; i < parts; i++) {
    const u = i / parts;
    const [p, q] = [spine(u), spine(u + 0.9 / parts)];
    const w = wide * Math.sin(Math.PI * Math.min(1, u * 0.85 + 0.12));
    for (const side of [1, -1]) {
      const tip = add(
        add(p, [-s * side * w + c * w * 0.35, -w * 0.28, c * side * w + s * w * 0.35]),
        [0, 0, 0],
      );
      const face = side > 0 ? [p, q, tip] : [q, p, tip];
      const n: Vec = [-s * side * 0.72, 0.62, c * side * 0.72];
      for (const v of face) m.corner(v, n, n, [v[0] * 9, v[2] * 9]);
    }
  }
}
function palm(k: number): Model {
  const [wood, green] = [new Maker(), new Maker()];
  trunk(wood, 0.8, 0.022, 0.06);
  for (let i = 0; i < 13; i++)
    frond(green, [0.06, 0.79, 0], i * 2.4 + k, 0.36 + 0.06 * chance(k, i, 2), 0.2 - 0.022 * i, 0.075, 16);
  return { wood: wood.shape(`pwood${k}`), green: green.shape(`pgreen${k}`) };
}
function fern(k: number): Model {
  const green = new Maker();
  for (let i = 0; i < 9; i++)
    frond(green, [0, 0.02, 0], i * 2.4 + k, 0.6 + 0.2 * chance(k, i, 2), 0.85 - 0.05 * i, 0.12, 13);
  return { green: green.shape(`fern${k}`) };
}
const blade = (m: Maker, a: number, lean: number, tall: number, wide: number): void => {
  const at = (u: number): Vec => [
    Math.cos(a) * lean * u * u,
    tall * u * (1 - 0.18 * u),
    Math.sin(a) * lean * u * u,
  ];
  const side: Vec = [-Math.sin(a) * wide, 0, Math.cos(a) * wide];
  const n: Vec = [Math.cos(a) * -0.4, 0.85, Math.sin(a) * -0.4];
  m.sheet(3, 1, (i, j) => {
    const p = add(at(i / 3), side, (j ? -1 : 1) * (1 - i / 3));
    m.corner(p, n, n, [p[1] * 9, 2 * i + j]);
  });
};
function grass(k: number): Model {
  const green = new Maker();
  for (let i = 0; i < 11; i++)
    blade(green, i * 2.4 + k, 0.2 + 0.7 * chance(k, i, 6), 0.55 + 0.45 * chance(k, i, 7), 0.025);
  return { green: green.shape(`grass${k}`) };
}
function herb(k: number): Model {
  const green = new Maker();
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + k;
    const h = 0.35 + 0.6 * chance(k, i, 8);
    const o = 0.15 + 0.35 * chance(k, i, 9);
    blade(green, a, o, h, 0.012);
    const top: Vec = [Math.cos(a) * o, h * 0.82, Math.sin(a) * o];
    for (let j = 0; j < 3; j++) {
      const b = a + (j * TAU) / 3;
      const [e, f] = [
        add(top, [Math.cos(b - 0.5) * 0.17, 0.05, Math.sin(b - 0.5) * 0.17]),
        add(top, [Math.cos(b + 0.5) * 0.17, 0.05, Math.sin(b + 0.5) * 0.17]),
      ];
      for (const v of [top, f, e]) green.corner(v, [0, 1, 0], [0, 1, 0], [v[0] * 9, v[2] * 9]);
    }
  }
  return { green: green.shape(`herb${k}`) };
}
/** A brick house of the middle of the 18th century: two floors and a steep roof. It is one long each way at the ground. */
export const house = ((): { readonly walls: Shape; readonly roof: Shape; readonly holes: Shape } => {
  const [walls, roof, holes] = [new Maker(), new Maker(), new Maker()];
  walls.block([0, 0.5, 0], [0.5, 0.5, 0.5]);
  const [a, b] = [0.54, 0.54];
  const r = (x: number, y: number, z: number): Vec => [x * a, y, z * b];
  const middle: Vec = [0, 1.2, 0];
  const lines: readonly [Vec, Vec] = [
    [0, 5, 0],
    [3, 0, 0],
  ];
  roof.face([r(-1, 1, 1), r(1, 1, 1), r(1, 1.62, 0), r(-1, 1.62, 0)], middle, lines);
  roof.face([r(1, 1, -1), r(-1, 1, -1), r(-1, 1.62, 0), r(1, 1.62, 0)], middle, lines);
  roof.face([r(1, 1, 1), r(1, 1, -1), r(1, 1.62, 0)], middle, lines);
  roof.face([r(-1, 1, -1), r(-1, 1, 1), r(-1, 1.62, 0)], middle, lines);
  walls.block([0.36, 1.55, 0], [0.07, 0.28, 0.06]);
  for (const side of [1, -1]) {
    for (const [x, y, w, h] of [
      [-0.27, 0.27, 0.07, 0.11],
      [0.27, 0.27, 0.07, 0.11],
      [-0.27, 0.73, 0.07, 0.1],
      [0, 0.73, 0.07, 0.1],
      [0.27, 0.73, 0.07, 0.1],
      [0, 0.17, 0.075, 0.17],
    ] as const)
      holes.block([x, y, 0.5 * side], [w, h, 0.012]);
    for (const z of [-0.24, 0.24])
      for (const y of [0.27, 0.73]) holes.block([0.5 * side, y, z], [0.012, 0.1, 0.07]);
  }
  return { walls: walls.shape('walls'), roof: roof.shape('roof'), holes: holes.shape('holes') };
})();
/**
 * A leaf, one long, lying flat with its stalk at the left. It bends a little, and its edge has lobes or none. The
 * two measures that go with each corner are where it lies in the leaf, for the veins.
 */
export function leaf(lobes: number): Shape {
  const m = new Maker();
  const N = 72;
  const M = 10;
  const edge = (u: number): number => {
    const plain = Math.sin(Math.PI * Math.min(1, u) ** (lobes ? 0.8 : 1.05)) ** (lobes ? 0.6 : 0.9);
    const cutIn = lobes ? 0.66 + 0.34 * Math.cos((u * lobes + 0.42) * TAU) : 1;
    return 0.27 * plain * cutIn + 0.004;
  };
  const at = (i: number, j: number): Vec => {
    const u = i / N;
    const v = (j / M) * edge(u);
    return [u - 0.55, 0.05 * Math.abs(v) ** 0.9 * (1 + 0.2 * Math.sin(u * 40)) - 0.09 * (u - 0.55) ** 2, v];
  };
  m.sheet(N, 2 * M, (i, col) => {
    const j = col - M;
    const q = at(i, j);
    const n: Vec = [0.18 * q[0], 1, -0.16 * Math.sign(q[2] || 1)];
    m.corner(q, n, [0, 0, Math.sign(q[2])], [q[0], q[2]], [1 - Math.abs(j / M), 9, 9]);
  });
  return m.shape(`leaf${lobes}`);
}
/** The twig that the leaves hang from, from the left of the picture. One unit is a metre. */
export const twig = new Maker()
  .tube(
    [
      [-4.9, 2.4, -2.9, 0.13],
      [-3.2, 0.9, -1.9, 0.07],
      [-1.7, 0.62, -1.1, 0.05],
      [-0.8, 0.22, -0.5, 0.022],
      [-0.32, 0.03, -0.17, 0.009],
      [-0.12, -0.012, -0.05, 0.004],
      [0.12, -0.03, -0.06, 0.003],
      [0.3, -0.07, -0.1, 0.0016],
    ].map(([x, y, z, r]) => ({ at: [x, y, z] as unknown as Vec, tall: r!, wide: r! })),
    [0, 0, 1],
    10,
  )
  .shape('twig');
/** How the other leaves on the twig lie: where, how turned, how large. */
export const leaves = Array.from({ length: 17 }, (_, i) => {
  const u = i / 16;
  const a = i * 2.4;
  const at: Vec = [
    -0.62 + 0.95 * u + 0.05 * Math.cos(a),
    0.06 - 0.13 * u + 0.09 * Math.sin(a * 1.7) - 0.05,
    -0.3 + 0.3 * u - 0.12 - 0.1 * Math.abs(Math.sin(a)),
  ];
  return {
    at,
    turn: after(aboutY(a), after(aboutZ(-0.25 - 0.35 * chance(i, 1, 3)), aboutY(0.4))),
    size: 0.75 + 0.4 * chance(i, 2, 3),
  };
});
type Growing = 'broadleaf' | 'conifer' | 'palm' | 'fern' | 'herb' | 'grass';
export const models: Readonly<Record<Growing, readonly Model[]>> = {
  broadleaf: [0, 1, 2].map(broadleaf),
  conifer: [0, 1].map(conifer),
  palm: [0].map(palm),
  fern: [0].map(fern),
  herb: [0].map(herb),
  grass: [0, 1].map(grass),
};
