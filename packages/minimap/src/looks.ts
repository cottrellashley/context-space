import { earth, galaxy, type Seen, since, system } from '@hkp/assets/solid';
import { clamp, mix, seeded, TAU } from '@hkp/engine';
import {
  aboutX,
  aboutY,
  aboutZ,
  after,
  ball,
  GRAIN,
  type Grains,
  type Piece,
  turned,
  type Vec,
  type Wash,
} from '@hkp/solid';

/** What a picture is told: the date, its own age in years, and the seconds that the reader has been watching. */
export interface Told {
  readonly ago: number;
  readonly age: number;
  readonly sec: number;
  readonly px: number;
}
export interface Look {
  /** How far it is tipped towards the reader. */
  readonly tip?: number;
  pieces(told: Told): readonly Piece[];
}

const random = seeded(11);
const seen = ({ ago, sec, px }: Told): Seen => ({ ago, sec, px, presence: 1, sway: 0, since: 99 });
/** From 0 to 1 while an age goes from `a` to `b`. */
const grown = (age: number, a: number, b: number): number => {
  const t = clamp((age - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Strokes are written one by one, and only as many as are used are sent. */
class Pen {
  readonly #to: Float32Array;
  #n = 0;
  constructor(most: number) {
    this.#to = new Float32Array(most * GRAIN);
  }
  put(at: Vec, way: Vec, long: number, dark: number): void {
    this.#to.set([...at, ...way, long, dark], this.#n++ * GRAIN);
  }
  piece(wash: Wash, width: number): Grains {
    return { grains: this.#to, count: this.#n, wash, width };
  }
}

/** A star's light, as strokes that stand round it. They always face the reader. */
function rays(r: number, long: number, sec: number, many: number): Grains {
  const pen = new Pen(many);
  for (let i = 0; i < many; i++) {
    const a = (i / many) * TAU + sec * 0.04;
    const l = long * (0.7 + 0.5 * (i % 2) + 0.25 * Math.sin(sec * 1.7 + i * 2.4));
    const u: Vec = [Math.cos(a), Math.sin(a), 0];
    pen.put([u[0] * (r + 0.02 + l), u[1] * (r + 0.02 + l), 0], u, l, 0.85);
  }
  return pen.piece('ink', 1.2);
}
const star = (r: number, wash: Wash, sec: number, glow = 1): Piece[] => [
  {
    shape: ball,
    size: r,
    turn: aboutY(sec * 0.12),
    wash,
    skin: 'star',
    how: [wash === 'hot' ? 0.8 : 0, 0, 0, 0],
    outline: 1.1,
  },
  rays(r, 0.026 * glow, sec, 34),
];
const PUFF = Array.from({ length: 420 }, () => {
  const [a, y] = [random() * TAU, random() * 2 - 1];
  const s = Math.sqrt(1 - y * y);
  return { u: [Math.cos(a) * s, y, Math.sin(a) * s] as Vec, r: random(), id: random() };
});
/** What a star has thrown off, or has not gathered yet. */
function shell(from: number, to: number, dark: number, wash: Wash = 'ink'): Grains {
  const pen = new Pen(PUFF.length);
  for (const { u, r, id } of PUFF) {
    const d = from + (to - from) * Math.sqrt(r);
    pen.put([u[0] * d, u[1] * d, u[2] * d], u, 0.012 + 0.012 * id, dark * (0.5 + 0.5 * id));
  }
  return pen.piece(wash, 1.2);
}

const NODES = Array.from({ length: 90 }, () => {
  const [a, y, r] = [random() * TAU, random() * 2 - 1, 0.52 * Math.cbrt(random())];
  const s = Math.sqrt(1 - y * y);
  return [Math.cos(a) * s * r, y * r, Math.sin(a) * s * r] as Vec;
});
const THREADS = NODES.flatMap((p, i) =>
  NODES.map((q, j) => ({ q, j, d: Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }))
    .filter(({ j }) => j !== i)
    .sort((a, b) => a.d - b.d)
    .slice(0, 3)
    .flatMap(({ q, d }) =>
      Array.from({ length: Math.ceil(d * 42) }, () => {
        const s = random();
        const off = 0.05 * Math.abs(2 * s - 1) ** 3 + 0.014;
        return {
          at: [0, 1, 2].map((k) => mix(p[k]!, q[k]!, s) + (random() - 0.5) * off) as unknown as Vec,
          loose: [random() - 0.5, random() - 0.5, random() - 0.5] as Vec,
          way: [0, 1, 2].map((k) => (q[k]! - p[k]!) / d) as unknown as Vec,
        };
      }),
    ),
);

const GAS = Array.from({ length: 1500 }, () => ({
  r: 0.2 + 0.33 * random() ** 1.4,
  a: random() * TAU,
  id: random(),
}));

/** A ball of gas, with its clouds in bands. */
const giant = (size: number, wash: Wash, tilt: number, bands: number): Look => ({
  pieces: ({ sec }) => [
    {
      ...{ shape: ball, size, wash, skin: 'bands', how: [bands, 0, 0, 0], outline: 1.2 },
      turn: after(aboutZ(tilt), aboutY(sec * 0.2)),
    },
  ],
});

const looks: Readonly<Record<string, Look>> = {
  universe: {
    pieces({ ago, sec }) {
      // matter was even at first, and gathered into threads
      const drawn = since(ago, 13.75e9, 9e9);
      const spin = aboutY(sec * 0.05);
      const pen = new Pen(THREADS.length);
      for (const t of THREADS) {
        const at = t.at.map((v, k) => mix(t.loose[k]! * 0.9, v, 0.25 + 0.75 * drawn)) as unknown as Vec;
        pen.put(turned(spin, at), turned(spin, t.way), 0.0055, 0.75);
      }
      return [pen.piece('ink', 1.2)];
    },
  },
  galaxy: { tip: 0.95, pieces: (t) => galaxy.pieces(seen(t)) },
  'solar-system': { tip: 0.5, pieces: (t) => system.pieces(seen(t)) },
  'red-dwarf': {
    pieces: ({ sec }) => {
      // small and restless: now and then it flares
      const flare = Math.max(0, Math.sin(sec * 0.7)) ** 12;
      const pen = new Pen(26);
      for (let i = 0; i < 26; i++) {
        const s = i / 25;
        const a = 0.5 + s * 0.7;
        const h = 0.36 + 0.13 * flare * Math.sin(s * Math.PI);
        pen.put([Math.cos(a) * h, Math.sin(a) * h, 0], [-Math.sin(a), Math.cos(a), 0], 0.014, flare);
      }
      return [...star(0.36, 'hot', sec, 0.7), pen.piece('hot', 1.8)];
    },
  },
  sun: {
    pieces: ({ age, sec }) => {
      const giant = grown(age, 1.05e10, 1.215e10);
      const gone = grown(age, 1.215e10, 1.225e10);
      if (age < 0) return [shell(0.05, 0.45, 0.8)];
      if (gone > 0.5)
        return [
          { shape: ball, size: 0.07, wash: 'ice', skin: 'star' },
          rays(0.07, 0.03, sec, 22),
          shell(0.3, 0.48, 0.7, 'hot'),
        ];
      return star(mix(0.34, 0.47, giant), giant > 0.5 ? 'hot' : 'warm', sec);
    },
  },
  supergiant: {
    pieces: ({ age, sec }) => {
      if (age > 1e7)
        return [
          { shape: ball, size: 0.05, wash: 'ice', skin: 'star' },
          shell(0.26, 0.5, 0.95, 'hot'),
          shell(0.16, 0.46, 0.6),
        ];
      const red = grown(age, 7.5e6, 8.6e6);
      // it swells and sinks as it nears its end
      return star(mix(0.2, 0.44, red) + 0.012 * red * Math.sin(sec * 0.9), red > 0.4 ? 'hot' : 'ice', sec);
    },
  },
  'white-dwarf': {
    // a small hot point beside a large white star, which it goes round
    pieces: ({ sec }) => {
      const a = sec * 0.35;
      const at: Vec = [Math.cos(a) * 0.4, Math.sin(a) * 0.13, Math.sin(a) * 0.38];
      const pen = new Pen(80);
      for (let i = 0; i < 80; i++) {
        const b = (i / 80) * TAU;
        const [c, s] = [Math.cos(b), Math.sin(b)];
        const way: Vec = [-s * 0.4, c * 0.13, c * 0.38];
        const l = Math.hypot(...way);
        pen.put([c * 0.4, s * 0.13, s * 0.38], [way[0] / l, way[1] / l, way[2] / l], 0.009, 0.5);
      }
      return [
        pen.piece('ink', 1),
        { shape: ball, size: 0.2, wash: 'ice', skin: 'star', outline: 1.1 },
        { shape: ball, size: 0.055, at, wash: 'sea', skin: 'star', outline: 1.1 },
      ];
    },
  },
  comet: {
    pieces: ({ sec }) => {
      const [gas, dust] = [new Pen(150), new Pen(330)];
      for (let i = 0; i < 480; i++) {
        const f = (((i * 0.61803) % 1) + sec * 0.04) % 1;
        const w = (((i * 0.7548) % 1) - 0.5) * 2;
        const thin = i % 16 < 5;
        const y = thin ? w * (0.02 + 0.03 * f) : w * (0.05 + 0.11 * f) - 0.3 * f * f;
        const slope = thin ? 0 : -0.6 * f;
        const l = Math.hypot(1, slope);
        const pen = thin ? gas : dust;
        pen.put([-0.3 + 0.78 * f, y + 0.12, 0], [1 / l, slope / l, 0], 0.018, (1 - f) * 0.9);
      }
      return [
        dust.piece('ochre', 1.4),
        gas.piece('ink', 1.1),
        { shape: ball, size: 0.075, at: [-0.33, 0.12, 0], wash: 'ice', skin: 'star', outline: 1.1 },
      ];
    },
  },
  'neutron-star': {
    pieces: ({ sec }) => {
      const pen = new Pen(700);
      const turn = after(aboutZ(0.35), after(aboutY(sec * 1.7), aboutZ(0.62)));
      for (const side of [1, -1])
        for (let i = 0; i < 90; i++) {
          const s = ((i * 0.61803) % 1) ** 0.8;
          // not by the golden angle, which goes round once as s goes from 0 to 1 and would bend the beam
          const a = i * 3.5802;
          const w = 0.012 + 0.11 * s;
          const r = w * Math.sqrt((i * 0.7548) % 1);
          const p = turned(turn, [Math.cos(a) * r, side * (0.11 + 0.42 * s), Math.sin(a) * r]);
          pen.put(p, turned(turn, [0, side, 0]), 0.016, 0.7 * (1 - s * 0.8));
        }
      // the lines of its field leave by one pole and come back by the other
      for (let k = 0; k < 8; k++)
        for (let i = 1; i < 30; i++) {
          const t = (i / 30) * Math.PI;
          const at = (u: number): Vec => {
            const r = 0.36 * Math.sin(u) ** 2;
            const b = (k / 8) * TAU;
            return turned(turn, [
              Math.sin(u) * r * Math.cos(b),
              Math.cos(u) * r,
              Math.sin(u) * r * Math.sin(b),
            ]);
          };
          const [p, q] = [at(t), at(t + 0.05)];
          const d: Vec = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
          const l = Math.hypot(...d) || 1;
          pen.put(p, [d[0] / l, d[1] / l, d[2] / l], 0.012, 0.42);
        }
      return [{ shape: ball, size: 0.105, turn, wash: 'ice', outline: 1.2 }, pen.piece('ink', 1.2)];
    },
  },
  'black-hole': {
    pieces: ({ sec }) => {
      const [disc, inner] = [new Pen(GAS.length), new Pen(GAS.length + 260)];
      const tip = after(aboutZ(-0.16), aboutX(0.24));
      for (const g of GAS) {
        const a = g.a + (sec * 0.055) / g.r ** 1.5;
        const p = turned(tip, [Math.cos(a) * g.r, 0, Math.sin(a) * g.r]);
        (g.r < 0.33 ? inner : disc).put(
          p,
          turned(tip, [-Math.sin(a), 0, Math.cos(a)]),
          0.011 + 0.014 * g.id,
          0.9,
        );
      }
      // the far side of the ring is seen above and below, because light bends round the hole
      for (let i = 0; i < 260; i++) {
        const a = i * 2.39996;
        const r = 0.178 + 0.075 * ((i * 0.7548) % 1) ** 2 * (Math.sin(a) > -0.1 ? 1 : 0.35);
        inner.put([Math.cos(a) * r, Math.sin(a) * r, 0], [-Math.sin(a), Math.cos(a), 0], 0.014, 0.95);
      }
      return [
        { shape: ball, size: 0.165, wash: 'ink', skin: 'void', outline: 0 },
        inner.piece('hot', 1.6),
        disc.piece('ochre', 1.6),
      ];
    },
  },
  venus: {
    pieces: ({ sec }) => [
      {
        shape: ball,
        size: 0.4,
        turn: after(aboutZ(0.12), aboutY(-sec * 0.1)),
        wash: 'warm',
        skin: 'bands',
        how: [0.7, 0, 0, 0],
        outline: 1.2,
      },
    ],
  },
  earth: { pieces: (t) => earth.pieces(seen(t)).slice(0, 1) },
  moon: {
    pieces: ({ ago, sec }) => [
      {
        shape: ball,
        size: 0.4,
        turn: aboutY(sec * 0.06),
        wash: 'matter',
        skin: 'moon',
        how: [1 - since(ago, 4.48e9, 4.4e9), since(ago, 4.4e9, 3.9e9), since(ago, 3.9e9, 3.2e9), 0],
        outline: 1.2,
      },
    ],
  },
  mars: {
    pieces: ({ sec }) => {
      const turn = after(aboutZ(-0.44), aboutY(sec * 0.13));
      const cap = (y: number, r: number): Piece => ({
        shape: ball,
        at: turned(turn, [0, y, 0]),
        size: [r, 0.02, r],
        turn,
        wash: 'ice',
        outline: 0.5,
      });
      return [
        { shape: ball, size: 0.4, turn, wash: 'ochre', skin: 'moon', how: [0, 0.75, 0.55, 0], outline: 1.2 },
        cap(0.388, 0.12),
        cap(-0.39, 0.09),
      ];
    },
  },
  mercury: {
    pieces: ({ sec }) => [
      {
        ...{ shape: ball, size: 0.3, turn: aboutY(sec * 0.05), wash: 'matter', skin: 'moon', outline: 1.2 },
        how: [0, 1, 0.2, 0],
      },
    ],
  },
  jupiter: giant(0.44, 'ochre', 0.05, 0.9),
  saturn: {
    pieces: ({ sec, ...told }) => {
      const pen = new Pen(520);
      const tip = after(aboutZ(0.3), aboutX(0.42));
      for (let i = 0; i < 520; i++) {
        const s = (i * 0.61803) % 1;
        if (s > 0.6 && s < 0.68) continue;
        const r = 0.33 + 0.19 * s;
        const a = i * 2.39996 + (sec * 0.03) / r;
        pen.put(
          turned(tip, [Math.cos(a) * r, 0, Math.sin(a) * r]),
          turned(tip, [-Math.sin(a), 0, Math.cos(a)]),
          0.013,
          0.8,
        );
      }
      return [...giant(0.27, 'warm', 0.3, 0.5).pieces({ sec, ...told }), pen.piece('ink', 1.2)];
    },
  },
  uranus: giant(0.36, 'sea', 1.5, 0.15),
  neptune: giant(0.36, 'maths', 0.45, 0.4),
  // nobody has seen it, so it is left as an unfinished drawing: rings about the point that is always under its star
  exoplanet: {
    pieces: () => {
      const pen = new Pen(220);
      const axis: Vec = [-0.5, 0.2, 0.843];
      const across: Vec = [0.86, 0, 0.51];
      const up: Vec = [0.102, 0.98, -0.172];
      for (let k = 1; k < 7; k++) {
        const [c, s] = [Math.cos(k * 0.262), Math.sin(k * 0.262)];
        const many = k === 6 ? 60 : Math.round(26 * s);
        for (let i = 0; i < many; i++) {
          const [x, y] = [Math.cos((i / many) * TAU), Math.sin((i / many) * TAU)];
          const on = (j: 0 | 1 | 2): number => 0.364 * (axis[j] * c + (across[j] * x + up[j] * y) * s);
          const way = (j: 0 | 1 | 2): number => up[j] * x - across[j] * y;
          pen.put([on(0), on(1), on(2)], [way(0), way(1), way(2)], 0.021, k === 6 ? 0.9 : 0.6);
        }
      }
      return [{ shape: ball, size: 0.36, wash: 'matter', outline: 1.2 }, pen.piece('ink', 1)];
    },
  },
  'hot-jupiter': {
    pieces: ({ sec }) => {
      // so close to its star that its air is blown away behind it
      const pen = new Pen(170);
      for (let i = 0; i < 170; i++) {
        const s = (i * 0.61803 + sec * 0.05) % 1;
        const y = (((i * 0.7548) % 1) - 0.5) * 0.62;
        const x = Math.sqrt(Math.max(0, 0.15 - y * y)) + s * 0.26;
        pen.put(
          [x, y * (1 - s * 0.35), (((i * 0.5698) % 1) - 0.5) * 0.3],
          [1, -y * 0.3, 0],
          0.02,
          0.75 * (1 - s),
        );
      }
      return [
        {
          shape: ball,
          size: 0.36,
          turn: aboutZ(0.1),
          wash: 'hot',
          skin: 'bands',
          how: [1, 0, 0, 0],
          lamp: [-4, 0.6, 1.2],
          outline: 1.2,
        },
        pen.piece('hot', 1.4),
      ];
    },
  },
};
/** The giant one looks the same, only larger. */
export const LOOKS: Readonly<Record<string, Look>> = { ...looks, 'sagittarius-a': looks['black-hole']! };
