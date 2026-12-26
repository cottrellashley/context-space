import { clamp, curve, mix } from '@hkp/engine';
import { add, bead, GRAIN, lerp, Maker, type Piece, times, type Vec } from '@hkp/solid';
import { since, type Thing } from './thing.ts';

/**
 * One body for every animal here. A spine runs from the tail to the snout, and two pairs of limbs hang from it. What
 * tells a fish from a person is a list of lengths, and each list is a moment. Between two moments the lengths go over
 * into one another, so the line that leads to us is one animal that changes.
 */
interface Body {
  trunk: number;
  deep: number;
  wide: number;
  tail: number;
  tailFat: number;
  neck: number;
  up: number;
  head: number;
  snout: number;
  hind: number;
  hindFat: number;
  fore: number;
  pitch: number;
  fin: number;
  swim: number;
  out: number;
}
const PARTS = [
  'trunk',
  'deep',
  'wide',
  'tail',
  'tailFat',
  'neck',
  'up',
  'head',
  'snout',
  'hind',
  'hindFat',
  'fore',
  'pitch',
  'fin',
  'swim',
  'out',
] as const;
type List = readonly number[];
// trunk deep wide tail fat neck up head snout hind fat fore pitch fin swim out
const LINE: readonly (readonly [number, List])[] = [
  [6.2e8, [0.3, 0.05, 0.05, 0.3, 0.6, 0.02, 0, 0.05, 0.0, 0, 0.02, 0, 0, 0, 0.9, 0]],
  [5.6e8, [0.36, 0.05, 0.12, 0.34, 0.7, 0.03, 0, 0.055, 0.01, 0, 0.02, 0, 0, 0, 1, 0]],
  [5.18e8, [0.34, 0.075, 0.045, 0.42, 0.75, 0.03, 0, 0.06, 0.03, 0, 0.02, 0, 0, 0.5, 1, 0]],
  [4.2e8, [0.36, 0.135, 0.075, 0.42, 0.62, 0.02, 0, 0.1, 0.07, 0.04, 0.03, 0.05, 0, 1, 0.8, 0.7]],
  [3.75e8, [0.42, 0.105, 0.095, 0.42, 0.6, 0.05, 0.15, 0.09, 0.1, 0.17, 0.04, 0.16, 0.02, 0.35, 0.5, 1]],
  [3.1e8, [0.4, 0.09, 0.085, 0.5, 0.5, 0.08, 0.45, 0.07, 0.07, 0.2, 0.035, 0.19, 0.04, 0, 0.3, 0.8]],
  [2.2e8, [0.32, 0.105, 0.085, 0.46, 0.26, 0.07, 0.6, 0.085, 0.085, 0.2, 0.04, 0.17, 0.02, 0, 0.12, 0.25]],
  [6.5e7, [0.31, 0.11, 0.09, 0.5, 0.24, 0.08, 0.7, 0.09, 0.075, 0.24, 0.042, 0.21, 0.04, 0, 0.1, 0.15]],
  [2.3e7, [0.31, 0.105, 0.105, 0.03, 0.3, 0.08, 0.6, 0.1, 0.05, 0.3, 0.048, 0.38, 0.42, 0, 0, 0.12]],
  [4e6, [0.29, 0.075, 0.095, 0.01, 0.3, 0.08, 1.2, 0.082, 0.035, 0.42, 0.045, 0.4, 1.3, 0, 0, 0.05]],
  [3e5, [0.29, 0.062, 0.098, 0.005, 0.3, 0.075, 1.5, 0.078, 0.012, 0.47, 0.046, 0.41, 1.5, 0, 0, 0.02]],
  [0, [0.29, 0.058, 0.095, 0.005, 0.3, 0.075, 1.52, 0.078, 0.01, 0.48, 0.043, 0.41, 1.52, 0, 0, 0.02]],
];
const line = curve(
  LINE.map(([at, value]) => ({ at: Math.log(at + 1), value })),
  'smooth',
);
const read = (v: readonly number[]): Body =>
  Object.fromEntries(PARTS.map((k, i) => [k, v[i]!])) as unknown as Body;

/** What a list of lengths does not say. Each goes from 0 to 1. */
interface Coat {
  ears?: number;
  fur?: number;
  /** A deep skull with a heavy jaw. */
  jaw?: number;
  hair?: number;
  dress?: number;
}
type Ring = { at: Vec; tall: number; wide: number };

/** Where each stroke of fur grows: how far along, how far round, how long. */
const FUR = Array.from(
  { length: 900 },
  (_, i) => [(i * 0.61803) % 1, (i * 0.75488) % 1, 0.6 + ((i * 0.5698) % 1) * 0.8] as const,
);

let round = 0;
function animal(
  key: string,
  b: Body,
  sec: number,
  pace: number,
  leap: number,
  wash: 'life' | 'mind',
  px: number,
  { ears = 0, fur = 0, jaw = 0, hair = 0, dress = 0 }: Coat = {},
): Piece[] {
  // a small one is made of fewer corners
  const near = px > 170;
  const walk = sec * pace;
  const spine = (s: number, along: Vec): Vec =>
    add(
      along,
      [0, 0, 1],
      b.swim * 0.085 * Math.sin(sec * 3.2 - s * 5.2) * (0.25 + 1.1 * Math.max(0, 1 - s) ** 1.4),
    );
  const turn = (a: number): Vec => [Math.cos(a), Math.sin(a), 0];
  const ground = -0.5;
  const step = b.hind > 0.1 ? Math.abs(Math.sin(walk)) * 0.018 : 0.02 * Math.sin(sec * 1.1);
  const upright = clamp((b.pitch - 0.3) / 0.9);
  const stand = mix(0, 1, clamp(b.hind / 0.15));
  const hip: Vec = [
    mix(-b.trunk * 0.35, 0, upright),
    mix(0, ground + b.hind * mix(0.97, 0.62, b.out * 0.8) + 0.02, stand) + step + leap,
    0,
  ];
  const back = turn(b.pitch + 0.02 * Math.sin(walk * 2));
  const shoulder = add(hip, back, b.trunk);
  const crown = add(shoulder, turn(b.up), b.neck);
  const body: Ring[] = [];
  const total = b.tail + b.trunk + b.neck + b.head * 2;
  let run = 0;
  const put = (at: Vec, tall: number, wide: number, d: number): void => {
    run += d;
    body.push({ at: spine(run / total, at), tall, wide });
  };
  // the tail
  const T = 12;
  for (let i = 0; i <= T; i++) {
    const u = 1 - i / T;
    const droop = b.tail * (0.18 * u * u * stand - 0.24 * u * u * upright);
    const sway = 0.12 * b.tail * u * u * Math.sin(walk + u * 2) * (1 - b.swim);
    const d = times(turn(b.pitch * (1 - u * 0.5)), -u * b.tail);
    const fat = 0.8 * (1 - u) ** mix(3.4, 0.75, b.tailFat);
    put(
      add(add(hip, d), [0, -droop, sway]),
      Math.max(0.003, b.deep * fat),
      Math.max(0.003, b.wide * fat),
      i ? b.tail / T : 0,
    );
  }
  const B = 10;
  for (let i = 1; i <= B; i++) {
    const u = i / B;
    const chest = Math.exp(-(((u - 0.74) / 0.24) ** 2));
    const belly = 0.8 + 0.2 * Math.sin(u * Math.PI) + 0.12 * chest * stand;
    const waist = Math.exp(-(((u - 0.36) / 0.2) ** 2));
    const breath = 1 + 0.02 * Math.sin(sec * 1.8);
    put(
      lerp(hip, shoulder, u),
      b.deep * breath * mix(belly, 1.08 - 0.2 * waist + 0.24 * chest - 0.35 * u ** 6, upright),
      b.wide * mix(belly, 0.98 - 0.2 * waist + 0.14 * chest - 0.3 * u ** 8, upright),
      b.trunk / B,
    );
  }
  // the neck runs into the head
  const face = turn(mix(b.up * 0.25 - 0.1, 0.25, 0) * (1 - upright));
  const N = 5;
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    const thin = mix(b.deep, b.head * mix(0.95, 0.52, upright), u ** 0.6);
    put(
      lerp(shoulder, crown, u),
      thin,
      mix(b.wide * mix(1, 0.75, u), b.head * mix(0.8, 0.52, upright), u ** mix(0.6, 0.35, upright)),
      b.neck / N,
    );
  }
  // the neck leaves the back in a bend and not in a corner
  for (let k = 0; k < 4; k++) {
    const was = body.map((p) => p.at);
    for (let i = 3; i < body.length - 3; i++)
      body[i]!.at = lerp(was[i]!, lerp(was[i - 1]!, was[i + 1]!, 0.5), 0.5);
  }
  // no part of a body begins with a step
  for (let k = 0; k < 5; k++) {
    const was = body.map((p) => [p.tall, p.wide] as const);
    for (let i = 3; i < body.length - 1; i++) {
      body[i]!.tall = (was[i - 1]![0] + 2 * was[i]![0] + was[i + 1]![0]) / 4;
      body[i]!.wide = (was[i - 1]![1] + 2 * was[i]![1] + was[i + 1]![1]) / 4;
    }
  }
  const out: Piece[] = [];
  const both = (piece: (side: number) => Piece): void => {
    out.push(piece(1), piece(-1));
  };
  let eye: Vec;
  if (upright > 0.55) {
    // a head that is carried on top is a ball of its own
    const h = add(crown, [0.012 + b.snout * 0.3, b.head * 0.92, 0]);
    const H = b.head;
    put(add(crown, [0.004, H * 0.3, 0]), H * 0.42, H * 0.42, 0.01);
    // rings from under the chin to the crown: how high, how far forward, how deep, how wide
    const skull = (rings: readonly (readonly [number, number, number, number])[]): Ring[] =>
      rings.map(([y, x, deep, wide]) => ({ at: add(h, [x * H, y * H, 0]), tall: deep * H, wide: wide * H }));
    const muzzle = b.snout / H;
    const low = clamp(muzzle * 2.4);
    out.push({
      shape: new Maker()
        .tube(
          skull([
            [-1.12, 0.36 + muzzle, 0.03, 0.03],
            [-1.08, 0.33 + muzzle, 0.34, 0.3],
            [-0.92, 0.24 + muzzle, 0.6 + muzzle * 0.3, 0.46],
            [-0.68, 0.14 + muzzle * 0.95, 0.78 + muzzle * 0.4, 0.6],
            [-0.4, 0.06 + muzzle * 0.7, 0.88 + muzzle * 0.3, 0.7],
            [-0.12, 0.02 + muzzle * 0.2, 0.93, 0.76],
            [0.14, 0, 0.98, 0.79],
            [0.42, -0.04, 0.99 - low * 0.05, 0.8],
            [0.7 - low * 0.12, -0.08, 0.9 - low * 0.1, 0.74],
            [0.94 - low * 0.24, -0.11, 0.68, 0.57],
            [1.09 - low * 0.32, -0.13, 0.36, 0.3],
            [1.13 - low * 0.34, -0.13, 0.02, 0.02],
          ]),
          [0, 0, 1],
          near ? 22 : 12,
        )
        .shape(`${key}/skull`, round + 1),
      wash,
    });
    const front = 0.95 + muzzle * 0.45;
    out.push({
      shape: bead,
      at: add(h, [H * front, -H * 0.24, 0]),
      size: [H * mix(0.17, 0.07, low), H * 0.2, H * mix(0.1, 0.16, low)],
      wash,
      outline: 0.7,
    });
    out.push({
      shape: bead,
      at: add(h, [H * (0.67 + muzzle * 1.36), -H * 0.64, 0]),
      size: [H * 0.17, H * 0.018, H * 0.27],
      wash: 'ink',
      outline: 0,
    });
    if (low > 0.1)
      out.push({
        shape: bead,
        at: add(h, [H * 0.74, H * 0.24, 0]),
        size: [H * 0.3, H * 0.09, H * 0.56],
        wash,
        outline: 0.7,
      });
    both((side) => ({
      shape: bead,
      at: add(h, [-H * 0.06, -H * 0.12, side * H * 0.78]),
      size: [H * 0.17, H * 0.25, H * 0.08],
      wash,
      outline: 0.8,
    }));
    if (hair > 0.05)
      out.push({
        shape: new Maker()
          .tube(
            skull([
              [-0.5, -0.5, 0.02, 0.02],
              [-0.46, -0.5, 0.42, 0.56],
              [-0.1, -0.36, 0.7, 0.78],
              [0.2, -0.26, 0.82, 0.86],
              [0.46, -0.17, 0.95, 0.88],
              [0.74, -0.12, 0.98, 0.82],
              [1.0, -0.13, 0.76, 0.64],
              [1.16, -0.15, 0.4, 0.34],
              [1.2, -0.15, 0.02, 0.02],
            ]),
            [0, 0, 1],
            near ? 22 : 12,
          )
          .shape(`${key}/hair`, round + 1),
        wash: 'ochre',
        line: 'ochre',
      });
    eye = add(h, [H * (0.84 + 0.1 * low), H * 0.05, H * 0.4]);
  } else {
    // a skull that rounds off, and a muzzle that runs out of it
    const H = 16;
    const far = b.head * 1.5 + b.snout;
    const break_ = (b.head * 1.5) / far;
    for (let i = 1; i <= H; i++) {
      const u = Math.sin(((i / H) * Math.PI) / 2);
      const skull = Math.sqrt(Math.max(0, 1 - ((u / break_ - 0.3) / 0.7) ** 2)) * (u / break_ < 1 ? 1 : 0);
      const muzzle =
        Math.sqrt(Math.max(0, 1 - u ** 6)) *
        mix(mix(0.72, 0.92, jaw), mix(0.4, 0.62, jaw), clamp((u - 0.3) / 0.6)) *
        clamp((b.snout / b.head) * 2);
      const r = Math.max(0.001, b.head * Math.max(skull * 0.95, muzzle));
      const before = Math.sin((((i - 1) / H) * Math.PI) / 2);
      put(
        add(add(crown, face, u * far), [0, -b.head * 0.22 * clamp((u - break_ * 0.5) * 2), 0]),
        r,
        r * 0.82,
        (u - before) * far,
      );
    }
    const f = body.at(-H + 4)!;
    eye = add(f.at, [0, f.tall * 0.42, f.wide * 0.86]);
    // a mouth, a nostril, and ears for those that have them
    const nose = body.at(-3)!;
    if (b.snout > 0.02) {
      const gape: number[] = [];
      for (const side of [1, -1])
        for (let n = 8; n > 2; n--) {
          const [p, q] = [body.at(-n)!, body.at(-n + 1)!];
          const [from, to] = [p, q].map((f): Vec => add(f.at, [0, -f.tall * 0.34, side * f.wide * 0.97]));
          const d = add(to!, from!, -1);
          const l = Math.hypot(...d) || 1;
          gape.push(...lerp(from!, to!, 0.5), d[0] / l, d[1] / l, d[2] / l, l * 1.1, 1);
        }
      out.push({ grains: new Float32Array(gape), count: gape.length / GRAIN, wash: 'ink', width: 1.8 });
      both((side) => ({
        shape: bead,
        at: add(nose.at, [0, nose.tall * 0.45, side * nose.wide * 0.8]),
        size: b.head * 0.045,
        wash: 'ink',
        outline: 0,
      }));
    }
    if (ears > 0.05) {
      const e = body.at(-H - 1)!;
      both((side) => ({
        shape: bead,
        at: add(e.at, [b.head * 0.12, e.tall * 0.86, side * e.wide * 0.72]),
        size: [b.head * 0.2 * ears, b.head * 0.42 * ears, b.head * 0.26 * ears],
        wash,
        outline: 0.9,
      }));
    }
  }
  out.unshift({
    shape: new Maker().tube(body, [0, 0, 1], near ? 22 : 12).shape(`${key}/body`, ++round),
    wash,
    outline: 1.15,
  });
  if (b.head > 0.056)
    out.push({ shape: bead, at: eye, size: Math.max(0.0065, b.head * 0.11), wash: 'ink', outline: 0 });

  if (near && fur * (1 - upright) > 0.05) {
    const strokes = new Float32Array(FUR.length * GRAIN);
    FUR.forEach(([along, about, long], i) => {
      const f = 4 + along * (body.length - 13);
      const [p, q] = [body[Math.floor(f)]!, body[Math.floor(f) + 1]!];
      const t = f % 1;
      const angle = about * Math.PI * 2;
      const at = lerp(p.at, q.at, t);
      const d = add(p.at, q.at, -1);
      const l = Math.hypot(d[0], d[1]) || 1;
      const [tall, wide] = [mix(p.tall, q.tall, t) * 1.015, mix(p.wide, q.wide, t) * 1.015];
      strokes.set(
        [
          at[0] + (d[1] / l) * Math.cos(angle) * tall,
          at[1] - (d[0] / l) * Math.cos(angle) * tall,
          at[2] + Math.sin(angle) * wide,
          d[0] / l,
          d[1] / l - 0.25,
          0,
          0.0115 * long * fur,
          0.5 * fur * (1 - upright),
        ],
        i * GRAIN,
      );
    });
    out.push({ grains: strokes, count: FUR.length, wash: 'ink', width: 1 });
  }
  if (dress > 0.02) {
    // plain cloth from the shoulders to the thigh, which follows the legs a little
    const hem = mix(0.1, 0.42, dress) * b.hind;
    const cloth: Ring[] = [];
    const down = 7;
    for (let i = 0; i <= down; i++) {
      const u = i / down;
      const swing = 0.012 * u * Math.sin(walk * 2);
      cloth.push({
        at: add(hip, [swing, -hem * (1 - u), 0]),
        tall: b.deep * 1.5 + (1 - u) * (b.hindFat * 0.75 + Math.abs(Math.sin(walk)) * hem * 0.32),
        wide: b.wide * (1.36 + 0.12 * (1 - u)),
      });
    }
    for (let i = T + 2; i <= T + B - 1; i++) {
      const f = body[i]!;
      const low = clamp(1.9 - ((i - T) / B) * 2.1);
      cloth.push({
        at: f.at,
        tall: mix(f.tall * 1.1, b.deep * 1.5, low),
        wide: mix(f.wide * 1.08, b.wide * 1.36, low),
      });
    }
    const top = cloth.at(-1)!;
    cloth.push({ at: add(top.at, [0, 0.008, 0]), tall: top.tall * 0.7, wide: top.wide * 0.7 });
    cloth.unshift({ at: add(cloth[0]!.at, [0, 0.004, 0]), tall: 0.002, wide: 0.002 });
    out.push({
      shape: new Maker().tube(cloth, [0, 0, 1], near ? 24 : 12).shape(`${key}/cloth`, round),
      wash: 'ochre',
      line: 'ochre',
    });
  }

  // limbs: two bones each, and the knee is wherever they meet
  const limb = (
    id: string,
    from: Vec,
    long: number,
    fat: number,
    phase: number,
    side: number,
    knee: number,
    free: number,
    heel: number,
  ): void => {
    if (long < 0.03) return;
    const paddle = b.fin * clamp(1 - (long - 0.06) / 0.1);
    const swing = Math.sin(walk + phase);
    const lift = Math.max(0, Math.cos(walk + phase));
    const reach = long * 0.34;
    const root = add(from, [
      0,
      -b.deep * 0.25 * (1 - upright),
      side * b.wide * mix(0.56, knee > 0 ? 0.5 - 0.12 * dress : 0.86 + 0.2 * dress, upright),
    ]);
    const planted: Vec = [
      from[0] + swing * reach,
      ground + 0.012 + lift * 0.055 * (long / 0.3) + leap * 1.15,
      side * (b.wide * 0.6 + b.out * long * 0.62),
    ];
    const hanging: Vec = [
      root[0] + swing * long * 0.4 * 0.9,
      root[1] - long * 0.9,
      root[2] + side * (0.02 + 0.035 * dress),
    ];
    const swum: Vec = add(root, [
      -long * 0.75,
      -long * 0.6 + 0.02 * Math.sin(sec * 2.6 + phase),
      side * long * 0.75,
    ]);
    let foot = lerp(planted, hanging, free);
    foot = lerp(foot, swum, paddle);
    if (paddle > 0.5) {
      // a fin is one thin leaf
      const leaf: Ring[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = i / 8;
        leaf.push({
          at: lerp(root, foot, u * 1.25),
          tall: Math.max(0.001, 0.05 * paddle * Math.sin(Math.PI * (0.12 + 0.88 * u)) ** 0.8),
          wide: 0.007 * (1 - u * 0.7),
        });
      }
      out.push({ shape: new Maker().tube(leaf, [0, 0, 1], 12).shape(`${key}/${id}`, round), wash });
      return;
    }
    // most animals walk on their toes, with the heel well off the ground
    const ankle = add(foot, [-long * 0.17 * heel, long * 0.26 * heel, 0]);
    const legs = long * (1 - 0.2 * heel);
    const d = add(ankle, root, -1);
    const dist = Math.min(legs * 0.995, Math.hypot(...d));
    const bend = Math.sqrt(Math.max(0, (legs / 2) ** 2 - (dist / 2) ** 2));
    const k = add(add(root, d, 0.5), [
      knee * bend * (1 - b.out * 0.6),
      b.out * bend * 0.8,
      side * b.out * bend * 0.5,
    ]);
    const pts: Ring[] = [];
    const bone = (
      p: Vec,
      q: Vec,
      r: number,
      s: number,
      first: boolean,
      swell: number,
      deep: number,
    ): void => {
      for (let i = first ? 0 : 1; i <= 7; i++) {
        const u = i / 7;
        const w = mix(r, s, u) * (1 + swell * Math.exp(-(((u - 0.3) / 0.24) ** 2)));
        pts.push({
          at: lerp(p, q, u),
          tall: w * mix(mix(deep, 1, u), 1.7 + 1.6 * u, paddle),
          wide: w * mix(1, 0.35, paddle),
        });
      }
    };
    const arm = knee < 0;
    const haunch = arm ? 1.15 : mix(1.75, 1.12, upright) * (1 - 0.35 * dress);
    // the top is round and sits inside the body
    const over = add(root, k, -1);
    const up = times(over, (fat * 1.1) / (Math.hypot(...over) || 1));
    pts.push(
      { at: add(root, up), tall: fat * 0.05, wide: fat * 0.05 },
      { at: add(root, up, 0.75), tall: fat * 0.95 * haunch, wide: fat * 0.85 },
    );
    bone(root, k, fat * 1.35, fat * 0.78, true, 0.12, haunch);
    bone(k, ankle, fat * 0.8, fat * mix(0.44, 0.5, heel), false, arm ? 0.15 : 0.34, 1);
    if (heel > 0.05)
      pts.push(
        { at: lerp(ankle, foot, 0.5), tall: fat * 0.42, wide: fat * 0.42 },
        { at: add(foot, [0, fat * 0.2, 0]), tall: fat * 0.46, wide: fat * 0.5 },
      );
    if (free > 0.5) {
      // a hand, with its thumb in front
      const way = add(ankle, k, -1);
      const w = times(way, 1 / (Math.hypot(...way) || 1));
      const hand = fat * mix(1.6, 2.7, upright);
      pts.push(
        { at: add(foot, w, hand * 0.25), tall: fat * 0.62, wide: fat * 0.34 },
        { at: add(foot, w, hand * 0.6), tall: fat * 0.58, wide: fat * 0.3 },
        { at: add(foot, w, hand * 0.92), tall: fat * 0.34, wide: fat * 0.22 },
        { at: add(foot, w, hand), tall: 0.001, wide: 0.001 },
      );
      out.push({
        shape: bead,
        at: add(add(foot, w, hand * 0.42), [fat * 0.62, 0, 0]),
        size: [fat * 0.2, hand * 0.24, fat * 0.18],
        wash,
        outline: 0.8,
      });
    } else {
      const long_ = fat * mix(1.7, 2.7, upright);
      if (upright > 0.5)
        pts.push({ at: add(foot, [-fat * 0.1, -0.004, 0]), tall: fat * 0.62, wide: fat * 0.55 });
      pts.push(
        { at: add(foot, [long_ * 0.55, -0.004, 0]), tall: fat * 0.42, wide: fat * 0.66 },
        { at: add(foot, [long_ * 0.9, -0.006, 0]), tall: fat * 0.24, wide: fat * 0.52 },
        { at: add(foot, [long_, -0.007, 0]), tall: 0.001, wide: 0.001 },
      );
      // toes
      if (upright < 0.5 && paddle < 0.3)
        for (const z of [-1, 0, 1])
          out.push({
            shape: bead,
            at: add(foot, [long_ * (z ? 0.86 : 1.02), -0.006, z * fat * 0.42]),
            size: [fat * 0.5, fat * 0.2, fat * 0.2],
            wash,
            outline: 0.7,
          });
    }
    out.push({ shape: new Maker().tube(pts, [0, 0, 1], near ? 14 : 8).shape(`${key}/${id}`, round), wash });
  };
  const toes = (1 - clamp(upright * 4)) * (1 - clamp(b.out * 2.2)) * (1 - b.fin);
  const gait = upright > 0.5 ? Math.PI : Math.PI / 2;
  limb('h1', hip, b.hind, b.hindFat, 0, 1, 1, 0, toes);
  limb('h2', hip, b.hind, b.hindFat, Math.PI, -1, 1, 0, toes);
  // arms hang when the body stands up, or when they are too short to reach the ground
  const loose = Math.max(
    clamp((b.pitch - 0.7) * 2),
    b.fin > 0.05 ? 0 : clamp((0.62 - b.fore / Math.max(b.hind, 0.01)) * 5),
  );
  const arm = add(shoulder, back, -b.trunk * 0.08);
  limb('f1', arm, b.fore, b.hindFat * mix(0.85, 0.68, upright), gait, 1, -1, loose, 0);
  limb('f2', arm, b.fore, b.hindFat * mix(0.85, 0.68, upright), gait + Math.PI, -1, -1, loose, 0);
  // fins stand on the spine, thin as paper
  if (b.fin > 0.05) {
    const sail = (id: string, i: number, j: number, high: number, sign: number): void => {
      const pts = Array.from({ length: 9 }, (_, n) => {
        const f = body[Math.round(mix(i, j, n / 8))]!;
        const h = Math.sin((n / 8) * Math.PI) ** 0.7 * high * b.fin;
        return {
          at: add(f.at, [-h * 0.15, sign * (f.tall * 0.8 + h * 0.5), 0]),
          tall: Math.max(0.002, h * 0.75),
          wide: 0.006,
        };
      });
      out.push({ shape: new Maker().tube(pts, [0, 0, 1], 8).shape(`${key}/${id}`, round), wash });
    };
    sail('back', 13, 19, 0.11, 1);
    sail('belly', 9, 13, 0.06, -1);
    sail('tail1', 0, 5, 0.14, 1);
    sail('tail2', 0, 5, 0.12, -1);
  }
  return out;
}

const jump = (t: number): number => (t < 0.7 ? 0.5 * t * (0.7 - t) * 2.4 : 0);

export const creature: Thing = {
  id: 'creature',
  name: 'Our line',
  phase: 1,
  scale: 0.2,
  complexity: 0.56,
  from: 6.3e8,
  rise: 6e7,
  out: ['cell'],
  tall: 1.2,
  rest: 1.1,
  touch: 'It jumps.',
  pieces({ ago, sec, px, since: t }) {
    const b = read(line.at(Math.log(ago + 1)));
    return animal('line', b, sec, 3.4, jump(t), ago < 2.5e6 ? 'mind' : 'life', px, {
      ears: since(ago, 2.4e8, 1.4e8),
      fur: since(ago, 2.6e8, 1.8e8) * (1 - since(ago, 3e6, 1.2e6)),
      hair: since(ago, 2.2e6, 1e6),
      dress: since(ago, 1.7e5, 4e4),
    });
  },
};

const DINO: readonly (readonly [number, List])[] = [
  [2.31e8, [0.24, 0.075, 0.06, 0.42, 0.42, 0.13, 0.95, 0.045, 0.05, 0.3, 0.036, 0.13, 0.3, 0, 0, 0.05]],
  [1.9e8, [0.32, 0.1, 0.085, 0.5, 0.5, 0.3, 0.8, 0.036, 0.035, 0.3, 0.048, 0.2, 0.1, 0, 0, 0.05]],
  [1.5e8, [0.32, 0.14, 0.11, 0.6, 0.48, 0.46, 0.78, 0.034, 0.03, 0.31, 0.056, 0.33, 0.06, 0, 0, 0.05]],
  [1.0e8, [0.32, 0.14, 0.11, 0.55, 0.5, 0.36, 0.7, 0.05, 0.06, 0.34, 0.06, 0.22, 0.1, 0, 0, 0.05]],
  [6.9e7, [0.3, 0.115, 0.085, 0.52, 0.62, 0.12, 0.95, 0.082, 0.12, 0.38, 0.058, 0.09, 0.16, 0, 0, 0.05]],
];
const dinos = curve(
  DINO.map(([at, value]) => ({ at, value })),
  'smooth',
);
export const dinosaur: Thing = {
  id: 'dinosaur',
  name: 'Dinosaurs',
  phase: 1,
  scale: 1.2,
  complexity: 0.5,
  from: 2.34e8,
  rise: 8e6,
  to: 6.6052e7,
  out: ['cell', 'creature'],
  tall: 1.25,
  rest: 1.3,
  touch: 'It jumps, a little.',
  pieces({ ago, sec, px, since: t }) {
    return animal('dino', read(dinos.at(ago)), sec, 2.1, jump(t) * 0.5, 'life', px, {
      jaw: clamp((1.2e8 - ago) / 4e7),
    });
  },
};
