import { add, Maker, type Shape, type Vec } from '@hkp/solid';

const TAU = Math.PI * 2;
/** Something on wheels, one metre long and one metre high as it is drawn, with its front to the east. */
export interface Vehicle {
  readonly name: string;
  /** What it is called, where the tables have one name for all of its kind. */
  readonly called?: string;
  /** Its true length and height, in metres. */
  readonly long: number;
  readonly tall: number;
  readonly parts: readonly { readonly shape: Shape; readonly colour: string; readonly flat?: true }[];
  /** The wheels, each round its own middle, so that they can turn: how large, and where in metres. */
  readonly wheel: Shape;
  readonly wheels: readonly { readonly at: Vec; readonly size: number }[];
}

/** Puts down blocks that are told in metres from the middle of the ground under it. */
class Frame {
  readonly #m = new Maker();
  readonly #by: Vec;
  constructor(long: number, tall: number) {
    this.#by = [1 / long, 1 / tall, 1 / long];
  }
  #own = (p: Vec): Vec => p.map((v, i) => v * this.#by[i]!) as unknown as Vec;
  block(at: Vec, half: Vec, top = 1): this {
    this.#m.block(this.#own(at), this.#own(half), top);
    return this;
  }
  /** A bar from one place to another. */
  bar(a: Vec, b: Vec, thick: number): this {
    const [, k, l] = this.#by;
    const end = (at: Vec) => ({ at: this.#own(at), tall: thick * k, wide: thick * l });
    this.#m.tube([end(a), end(b)], Math.abs(a[2] - b[2]) > 0.3 ? [1, 0, 0] : [0, 0, 1], 6);
    return this;
  }
  /** What has the same outline all across, told from the side and going round against the clock. `narrow` is for its top. */
  across(side: readonly (readonly [x: number, y: number])[], half: number, narrow = 1): this {
    const top = Math.max(...side.map(([, y]) => y));
    const foot = Math.min(...side.map(([, y]) => y));
    const at = ([x, y]: readonly [number, number], s: number): Vec =>
      this.#own([x, y, s * half * (1 + ((narrow - 1) * (y - foot)) / (top - foot))]);
    const middle = this.#own([side.reduce((a, [x]) => a + x, 0) / side.length, (top + foot) / 2, 0]);
    const lines: readonly [Vec, Vec] = [
      [0, 1, 0],
      [0.7, 0, 0.7],
    ];
    this.#m.face(
      side.map((p) => at(p, 1)),
      middle,
      lines,
    );
    this.#m.face(
      [...side].reverse().map((p) => at(p, -1)),
      middle,
      lines,
    );
    side.forEach((p, i) => {
      const q = side[(i + 1) % side.length]!;
      this.#m.face([at(p, 1), at(p, -1), at(q, -1), at(q, 1)], middle, lines);
    });
    return this;
  }
  /** A mudguard: a strip that is bent round a wheel, from one angle to another. */
  guard([x, y, z]: Vec, r: number, from: number, to: number, half: number): this {
    const n = 7;
    const at = (i: number, s: number): Vec => {
      const a = from + ((to - from) * i) / n;
      return this.#own([x + Math.cos(a) * r, y + Math.sin(a) * r, z + s * half]);
    };
    const middle = this.#own([x, y, z]);
    const lines: readonly [Vec, Vec] = [
      [1, 0, 0],
      [0, 0, 1],
    ];
    for (let i = 0; i < n; i++) {
      this.#m.face([at(i, 1), at(i, -1), at(i + 1, -1), at(i + 1, 1)], middle, lines);
      this.#m.face([at(i + 1, 1), at(i + 1, -1), at(i, -1), at(i, 1)], middle, lines);
    }
    return this;
  }
  shape(key: string): Shape {
    return this.#m.shape(key);
  }
}

/** A wheel one metre across, with so many spokes or none. */
function wheel(key: string, spokes: number, tyre: number, broad: number): Shape {
  const m = new Maker();
  const n = 28;
  const r = 0.5 - tyre;
  m.skin(
    (i, j) => {
      const [a, b] = [(i / n) * TAU, (j / 8) * TAU];
      const out = r + Math.cos(b) * tyre;
      return [Math.cos(a) * out, Math.sin(a) * out, Math.sin(b) * broad];
    },
    n,
    8,
    (i, j) => [(i / n) * 9, (j / 8) * 0.8],
  );
  const hub: Vec = [0, 0, 0];
  if (spokes) {
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU;
      const way: Vec = [Math.cos(a), Math.sin(a), 0];
      const end = (u: number) => ({ at: add(hub, way, u * r), tall: 0.022, wide: 0.022 });
      m.tube([end(0.1), end(0.97)], [0, 0, 1], 5);
    }
  } else
    for (const s of [1, -1]) {
      const rim = Array.from({ length: 14 }, (_, i): Vec => {
        const a = (s * i * TAU) / 14;
        return [Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, s * broad * 0.8];
      });
      m.face(rim, hub, [
        [2, 0, 0],
        [0, 2, 0],
      ]);
    }
  m.block(hub, [0.07, 0.07, broad * 1.5]);
  return m.shape(key);
}
const pairs = (
  xs: readonly number[],
  z: number,
  size: number,
): { readonly at: Vec; readonly size: number }[] =>
  xs.flatMap((x) => [1, -1].map((s) => ({ at: [x, size / 2, s * z] as Vec, size })));

/** An open car for five from before 1925, high on thin wheels, with its hood up. */
function openCar(): Vehicle {
  const [long, tall] = [3.4, 2.1];
  const f = (): Frame => new Frame(long, tall);
  const [front, back, z] = [1.2, -1.2, 0.7];
  const body = f()
    .block([0, 0.6, 0], [1.5, 0.05, 0.4])
    .across(
      [
        [0.55, 0.64],
        [1.36, 0.64],
        [1.36, 1.08],
        [0.55, 1.16],
      ],
      0.3,
      0.86,
    )
    .across(
      [
        [-0.52, 0.64],
        [0.55, 0.64],
        [0.55, 1.18],
        [0.1, 1.02],
        [-0.36, 1.02],
        [-0.52, 1.36],
      ],
      0.56,
    )
    .across(
      [
        [-1.62, 0.7],
        [-0.52, 0.64],
        [-0.52, 1.04],
        [-1.24, 1.04],
        [-1.5, 1.42],
        [-1.7, 1.38],
      ],
      0.58,
    );
  for (const s of [1, -1]) {
    body.guard([front, 0.4, s * z], 0.47, 0.25, 2.75, 0.13);
    body.guard([back, 0.4, s * z], 0.47, 0.4, 2.9, 0.13);
    body.block([0, 0.42, s * z], [0.76, 0.02, 0.13]);
  }
  const brass = f().block([1.4, 0.86, 0], [0.045, 0.27, 0.29]);
  for (const s of [1, -1]) {
    brass.bar([1.42, 0.98, s * 0.4], [1.58, 0.98, s * 0.4], 0.09);
    // the frame of the windscreen, and the pane is left open
    brass.bar([0.58, 1.14, s * 0.52], [0.5, 1.78, s * 0.52], 0.02);
  }
  brass.bar([0.5, 1.78, -0.52], [0.5, 1.78, 0.52], 0.02);
  brass.bar([0.54, 1.44, -0.52], [0.54, 1.44, 0.52], 0.015);
  brass.bar([0.42, 1.18, 0.26], [0.12, 1.36, 0.26], 0.02);
  const hood = f().across(
    [
      [-1.72, 1.42],
      [-1.62, 1.42],
      [-1.5, 1.94],
      [0.52, 1.8],
      [0.54, 1.86],
      [-0.5, 2.08],
      [-1.55, 2.04],
    ],
    0.62,
  );
  for (const s of [1, -1])
    for (const [a, b] of [
      [-0.5, -0.52],
      [-0.5, -1.4],
    ] as const)
      hood.bar([b, 1.2, s * 0.58], [a, 1.98, s * 0.58], 0.02);
  return {
    ...{ name: 'open-car', called: 'Car', long, tall },
    parts: [
      { shape: body.shape('open-car'), colour: '#34363c' },
      { shape: brass.shape('open-car-brass'), colour: '#c2a04a' },
      { shape: hood.shape('open-car-hood'), colour: '#6f675a' },
    ],
    wheel: wheel('spoked-wheel', 12, 0.05, 0.05),
    wheels: pairs([front, back], z, 0.78),
  };
}

/** A closed car of our own time. */
function closedCar(): Vehicle {
  const [long, tall] = [4.4, 1.5];
  const f = (): Frame => new Frame(long, tall);
  const body = f()
    .across(
      [
        [-2.15, 0.3],
        [2.15, 0.3],
        [2.18, 0.6],
        [1.95, 0.8],
        [0.95, 0.95],
        [-1.75, 0.98],
        [-2.15, 0.88],
      ],
      0.86,
      0.92,
    )
    .across(
      [
        [-0.95, 1.4],
        [0.05, 1.4],
        [0.0, 1.47],
        [-0.85, 1.47],
      ],
      0.6,
      0.94,
    );
  const glass = f().across(
    [
      [-1.6, 0.96],
      [0.95, 0.94],
      [0.08, 1.41],
      [-0.98, 1.41],
    ],
    0.76,
    0.8,
  );
  return {
    ...{ name: 'closed-car', called: 'Car', long, tall },
    parts: [
      { shape: body.shape('closed-car'), colour: '' },
      { shape: glass.shape('closed-car-glass'), colour: '#5b6a78' },
    ],
    wheel: wheel('plain-wheel', 0, 0.09, 0.15),
    wheels: pairs([1.35, -1.32], 0.78, 0.66),
  };
}

/** A cart with two high wheels and an open body of planks. Whatever draws it is an animal of its own. */
function cart(): Vehicle {
  const [long, tall] = [4, 1.6];
  const f = (): Frame => new Frame(long, tall);
  const body = f().block([-0.7, 0.86, 0], [1.1, 0.05, 0.56]).bar([-0.7, 0.68, -0.8], [-0.7, 0.68, 0.8], 0.05);
  for (const s of [1, -1]) {
    body.block([-0.7, 1.14, s * 0.56], [1.1, 0.2, 0.025]);
    body.bar([0.2, 0.82, s * 0.4], [2, 0.98, s * 0.36], 0.04);
  }
  body.block([-1.8, 1.14, 0], [0.025, 0.2, 0.56]);
  body.block([0.4, 1.14, 0], [0.025, 0.2, 0.56]);
  return {
    ...{ name: 'cart', long, tall },
    parts: [{ shape: body.shape('cart'), colour: '' }],
    wheel: wheel('cart-wheel', 12, 0.045, 0.035),
    wheels: pairs([-0.7], 0.74, 1.36),
  };
}

const made = new Map<string, Vehicle>();
const once = (name: string, make: () => Vehicle): Vehicle => {
  const own = made.get(name) ?? make();
  made.set(name, own);
  return own;
};
/** Around then most new cars were closed, so one from before is drawn open. */
const CLOSED = 1926;
/** What a kind on wheels looks like in a year, if it has been drawn. */
export function vehicleOf(kind: string, year: number): Vehicle | undefined {
  if (kind === 'modern-car') return year < CLOSED ? once('open', openCar) : once('closed', closedCar);
  return kind === 'farm-cart-colonial' || kind === 'ox-cart-old' ? once('cart', cart) : undefined;
}
