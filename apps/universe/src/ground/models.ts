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
  readonly green: Shape;
  readonly plain?: Shape;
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
  return { wood: wood.shape(`wood${k}`), green: green.shape(`green${k}`), plain: plain.shape(`plain${k}`) };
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
  return {
    wood: wood.shape(`cwood${k}`),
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
  for (let i = 0; i < 3; i++) {
    const [u, v] = [i / 3, (i + 1) / 3];
    const [p, q] = [at(u), at(v)];
    const c = [add(p, side, 1 - u), add(p, side, u - 1), add(q, side, 1 - v), add(q, side, v - 1)];
    for (const j of [0, 1, 2, 2, 1, 3]) m.corner(c[j]!, n, n, [c[j]![1] * 9, j]);
  }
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
/** One that goes on four legs, one long and one high at the back. A saurian has a long tail and a small head. */
function beast(k: number, saurian: boolean): Model {
  const green = new Maker();
  const leg = (x: number, z: number, to: number, thick: number): void => {
    green.tube(
      [0, 0.5, 1].map((u) => ({
        at: [x + 0.02 * Math.sin(u * 3), u * to, z] as Vec,
        tall: thick * (0.7 + 0.6 * u),
        wide: thick * (0.7 + 0.6 * u),
      })),
      [0, 0, 1],
      5,
    );
  };
  const thick = saurian ? 0.034 : 0.024;
  const stride = 0.03 * (chance(k, 3, 3) - 0.5);
  for (const z of [0.07, -0.07]) {
    leg(-0.24 + (z > 0 ? stride : -stride), z, 0.6, thick * 1.2);
    leg(0.2 + (z > 0 ? -stride : stride), z, 0.58, thick);
  }
  const grazes = chance(k, 5, 3) > 0.5;
  const head: Vec = grazes ? [0.5, 0.36, 0] : [0.46, saurian ? 1.12 : 1.06, 0];
  lump(green, [-0.02, 0.76, 0], [0.31, 0.25, 0.115], k + 21, 8, 12);
  green.tube(
    [0, 0.5, 1].map((u) => ({
      at: [0.2 + (head[0] - 0.2) * u, 0.82 + (head[1] - 0.82) * u, 0] as Vec,
      tall: 0.1 - 0.055 * u,
      wide: 0.06 - 0.025 * u,
    })),
    [0, 0, 1],
    7,
  );
  lump(green, [head[0] + 0.05, head[1] - 0.02, 0], [0.09, 0.07, 0.042], k + 22, 6, 8);
  const [out, thin] = saurian ? [0.42, 0.075] : [0.07, 0.014];
  green.tube(
    [0, 0.4, 1].map((u) => ({
      at: [-0.27 - out * u, 0.8 - (saurian ? 0.22 : 0.4) * u, 0] as Vec,
      tall: thin * (1.05 - u),
      wide: thin * (1.05 - u) * 0.7,
    })),
    [0, 0, 1],
    6,
  );
  return { green: green.shape(`beast${saurian}${k}`) };
}
/** One that goes on two legs, with its tail held out behind it. */
function strider(k: number): Model {
  const green = new Maker();
  for (const z of [0.05, -0.05])
    green.tube(
      [
        { at: [0.06 * Math.sign(z), 0, z], tall: 0.012, wide: 0.012 },
        { at: [-0.05, 0.22, z], tall: 0.02, wide: 0.02 },
        { at: [0.03, 0.42, z], tall: 0.034, wide: 0.03 },
        { at: [0, 0.6, z], tall: 0.055, wide: 0.036 },
      ],
      [0, 0, 1],
      6,
    );
  green.tube(
    [
      { at: [-0.5, 0.7, 0], tall: 0.006, wide: 0.004 },
      { at: [-0.2, 0.66, 0], tall: 0.05, wide: 0.035 },
      { at: [0.02, 0.66, 0], tall: 0.13, wide: 0.07 },
      { at: [0.2, 0.74, 0], tall: 0.09, wide: 0.05 },
      { at: [0.29, 0.92, 0], tall: 0.05, wide: 0.034 },
    ],
    [0, 0, 1],
    9,
  );
  lump(green, [0.36, 0.94, 0], [0.1, 0.06, 0.036], k + 31, 6, 8);
  return { green: green.shape(`strider${k}`) };
}
/** Somebody in a coat or a long skirt, and a hat. */
function person(k: number): Model {
  const green = new Maker();
  const skirt = k % 2 === 1;
  const rows = skirt
    ? [
        [0, 0.42],
        [0.3, 0.32],
        [0.6, 0.16],
        [0.7, 0.2],
        [0.82, 0.2],
        [0.86, 0.07],
      ]
    : [
        [0.26, 0.26],
        [0.45, 0.24],
        [0.6, 0.2],
        [0.72, 0.23],
        [0.82, 0.22],
        [0.86, 0.07],
      ];
  green.tube(
    rows.map(([y, r]) => ({ at: [0, y!, 0] as Vec, tall: r! * 0.75, wide: r! })),
    [0, 0, 1],
    9,
  );
  if (!skirt)
    for (const z of [0.11, -0.11])
      green.tube(
        [0, 1].map((u) => ({
          at: [(z > 0 ? 0.08 : -0.08) * (1 - u), u * 0.34, z] as Vec,
          tall: 0.075,
          wide: 0.075,
        })),
        [0, 0, 1],
        6,
      );
  for (const z of [0.25, -0.25])
    green.tube(
      [0, 0.5, 1].map((u) => ({
        at: [(z > 0 ? 0.14 : -0.1) * (1 - u), 0.44 + 0.36 * u, z * (1.15 - 0.25 * u)] as Vec,
        tall: 0.05 + 0.02 * u,
        wide: 0.05 + 0.02 * u,
      })),
      [0, 0, 1],
      5,
    );
  lump(green, [0, 0.925, 0], [0.13, 0.068, 0.12], k + 41, 6, 9);
  green.tube(
    [
      [0.955, 0.3],
      [0.965, 0.3],
      [0.968, 0.15],
      [1, 0.13],
      [1.004, 0.01],
    ].map(([y, r]) => ({ at: [0, y!, 0] as Vec, tall: r!, wide: r! })),
    [0, 0, 1],
    10,
  );
  return { green: green.shape(`person${k}`) };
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
  }
  return { walls: walls.shape('walls'), roof: roof.shape('roof'), holes: holes.shape('holes') };
})();
/** A fence of split rails that lie on each other in a zigzag, as farmers in Pennsylvania laid them. One long. */
function rails(): Model {
  const green = new Maker();
  for (let i = 0; i < 4; i++)
    for (const [x, turn] of [
      [-0.25, 0.32],
      [0.25, -0.32],
    ] as const)
      green.tube(
        [-0.29, 0.29].map((u) => ({
          at: [x + u * Math.cos(turn), 0.12 + 0.24 * i + (turn > 0 ? 0.05 : 0), u * Math.sin(turn)] as Vec,
          tall: 0.045,
          wide: 0.02,
        })),
        [0, 0, 1],
        4,
      );
  return { green: green.shape('rails') };
}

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
  for (let i = 0; i < N; i++)
    for (let j = -M; j < M; j++) {
      const p = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
      for (const k of [0, 2, 1, 1, 2, 3]) {
        const q = p[k]!;
        const n: Vec = [0.18 * (q[0] / 1), 1, -0.16 * Math.sign(q[2] || 1)];
        const e = (k > 1 ? j + 1 : j) / M;
        m.corner(q, n, [0, 0, Math.sign(q[2])], [q[0], q[2]], [1 - Math.abs(e), 9, 9]);
      }
    }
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
type Going = 'beast' | 'saurian' | 'strider' | 'person';
export const models: Readonly<Record<Growing | Going | 'fence', readonly Model[]>> = {
  broadleaf: [0, 1, 2].map(broadleaf),
  conifer: [0, 1].map(conifer),
  palm: [0].map(palm),
  fern: [0].map(fern),
  herb: [0].map(herb),
  grass: [0, 1].map(grass),
  beast: [0, 1].map((k) => beast(k, false)),
  saurian: [0, 1].map((k) => beast(k, true)),
  strider: [0].map(strider),
  person: [0, 1].map(person),
  fence: [rails()],
};
