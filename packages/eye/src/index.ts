/**
 * An eye, drawn with a pen. It is worked out in three dimensions, so that one eye serves from the side, from the front
 * and for every turn between, and at any size. It knows nothing of what it stands in.
 *
 * Its own space has the middle of the ball at 0 and a radius of 1. z comes out through the pupil, y is up, and the
 * corner by the nose is at the left.
 */
type Vec = readonly [number, number, number];
export type Point = readonly [x: number, y: number];

export interface Eye {
  /** The middle of the ball and its radius, in the pixels of the page. */
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** 0 from the front. A quarter turn, in radians, is from the side, and it then looks to the left. */
  readonly turn: number;
  /** How far the lids are open, from 0 to 1. A little more than 1 is a stare. */
  readonly open?: number;
  /** Where it looks, in radians to the right and up. */
  readonly look?: Point;
  /** How wide the pupil is, from 0 to 1. */
  readonly wide?: number;
  /** How far the black has gone from the pupil, for something else to be seen in it. */
  readonly hollow?: number;
  /** The width and height of the page, so that what falls outside it is not drawn. */
  readonly page?: Point;
  readonly pens: {
    readonly ink: string;
    readonly paper: string;
    readonly iris: string;
    /** The pupil and the light in it. On a blackboard the ink is pale and these must be told. */
    readonly black?: string;
    readonly light?: string;
  };
}
export interface Drawn {
  readonly pupil: { readonly x: number; readonly y: number; readonly rx: number; readonly ry: number };
  /** The edges of the lids that are seen, from one corner to the other. */
  readonly upper: readonly Point[];
  readonly lower: readonly Point[];
}

const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, u: number): number => a + (b - a) * u;
/** The same number for the same thing every time, so that a hair does not move from frame to frame. */
const chance = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return v - Math.floor(v);
};

/** How far round the ball the corners are. */
const CORNER = 1.02;
/** The clear front of the eye is part of a smaller ball that stands out of the large one. */
const FRONT = { at: 0.5, r: 0.66 };
const IRIS = { at: 0.84, r: 0.5 };

/** The height of a lid at a place between the corners, from -1 to 1. */
const lidAt = (u: number, upper: boolean, open: number): number => {
  // the upper lid is highest towards the nose, and the lower one lowest away from it
  const lean = upper ? u + 0.13 * (1 - u * u) : u - 0.16 * (1 - u * u);
  const arch = (1 - lean * lean) ** (upper ? 0.72 : 0.86);
  // shut, they meet a little below the middle
  return mix(-0.2, upper ? 0.53 : -0.43, open) * arch + 0.05 * u;
};
const way = (az: number, el: number): Vec => [
  Math.sin(az) * Math.cos(el),
  Math.sin(el),
  Math.cos(az) * Math.cos(el),
];
const times = (v: Vec, k: number): Vec => [v[0] * k, v[1] * k, v[2] * k];

/** The page as it lies under a context that has been moved and turned: its least and its greatest x and y, with a margin. */
function within(ctx: CanvasRenderingContext2D, [w, h]: Point): readonly [number, number, number, number] {
  const m = ctx.getTransform();
  const back = m.inverse();
  // the canvas has more pixels than the page
  const k = ctx.canvas.width / w;
  const at = [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ].map(([x, y]) => back.transformPoint({ x: x! * k, y: y! * k }));
  const [xs, ys] = [at.map((p) => p.x), at.map((p) => p.y)];
  return [Math.min(...xs) - 20, Math.min(...ys) - 20, Math.max(...xs) + 20, Math.max(...ys) + 20];
}

/** What the eye is doing by itself: small glances, and a blink now and then. */
export function living(sec: number): Required<Pick<Eye, 'open' | 'look' | 'wide'>> {
  const EACH = 4.6;
  const n = Math.floor(sec / EACH);
  const since = sec - (n + 0.25 + 0.6 * chance(n)) * EACH;
  // it shuts faster than it opens
  const shut = since < 0 ? 0 : since < 0.09 ? since / 0.09 : clamp(1 - (since - 0.12) / 0.2);
  const glance = (k: number): Point => [(chance(k) - 0.5) * 0.2, (chance(k + 0.5) - 0.5) * 0.12];
  const g = sec / 1.7;
  const [a, b] = [glance(Math.floor(g)), glance(Math.floor(g) + 1)];
  // an eye does not slide from place to place, it jumps
  const u = clamp((g % 1) * 1.7 - 1.62, 0, 0.08) / 0.08;
  return {
    open: 1 - shut * shut * (3 - 2 * shut),
    look: [mix(a[0], b[0], u), mix(a[1], b[1], u)],
    wide: 0.4 + 0.06 * Math.sin(sec * 0.9) + 0.04 * Math.sin(sec * 2.3),
  };
}

export function drawEye(ctx: CanvasRenderingContext2D, eye: Eye): Drawn {
  const { x, y, r, turn, pens } = eye;
  const open = clamp(eye.open ?? 1, 0, 1.25);
  const [side, up] = eye.look ?? [0, 0];
  const wide = eye.wide ?? 0.4;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  /** From the eye's own space to the page. What faces the reader has a z above 0. */
  const seen = (v: Vec): Vec => [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c];
  const put = (v: Vec): Point => {
    const p = seen(v);
    return [x + p[0] * r, y - p[1] * r];
  };
  /** Turned to where the eye looks. */
  const [cs, ss, cu, su] = [Math.cos(side), Math.sin(side), Math.cos(up), Math.sin(up)];
  const looked = ([a, b, d]: Vec): Vec => {
    const [h, z] = [b * cu + d * su, d * cu - b * su];
    return [a * cs + z * ss, h, z * cs - a * ss];
  };
  const middle = looked([0, 0, FRONT.at]);
  /** The surface of the eye, white and clear together, in a direction from the middle of the ball. */
  const surface = (w: Vec): Vec => {
    const b = w[0] * middle[0] + w[1] * middle[1] + w[2] * middle[2];
    const d = b * b - FRONT.at ** 2 + FRONT.r ** 2;
    return times(w, Math.max(1, d > 0 ? b + Math.sqrt(d) : 0));
  };
  const lid = (u: number, upper: boolean, out = 1.045, lift = 0): Vec =>
    times(way(u * CORNER, lidAt(u, upper, open) + lift), out);

  // a line is never thinner than the pen, and grows with the eye
  const pen = clamp(0.55 + r / 130, 0.7, 2.6);
  const fine = clamp(0.35 + r / 330, 0.45, 1.5);
  const trace = (points: readonly Point[]): void => {
    ctx.beginPath();
    for (const [px, py] of points) ctx.lineTo(px, py);
  };
  // the page may be turned under the eye, so its box is taken as it lies here
  const box = eye.page && within(ctx, eye.page);
  const away = (points: readonly Point[]): boolean =>
    !!box &&
    (points.every((p) => p[0] < box[0]) ||
      points.every((p) => p[1] < box[1]) ||
      points.every((p) => p[0] > box[2]) ||
      points.every((p) => p[1] > box[3]));
  const line = (points: readonly Point[], width: number, dark = 1, colour = pens.ink): void => {
    if (points.length < 2 || away(points)) return;
    ctx.globalAlpha = dark;
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    trace(points);
    ctx.stroke();
  };
  /** A stroke that is thick at its start and has no width at its end. */
  const hair = (points: readonly Point[], width: number): void => {
    if (away(points)) return;
    const left: Point[] = [];
    const right: Point[] = [];
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)]!;
      const b = points[Math.min(points.length - 1, i + 1)]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const w = (width / 2) * (1 - i / (points.length - 1)) ** 1.15;
      left.push([p[0] - ((b[1] - a[1]) / l) * w, p[1] + ((b[0] - a[0]) / l) * w]);
      right.unshift([p[0] + ((b[1] - a[1]) / l) * w, p[1] - ((b[0] - a[0]) / l) * w]);
    });
    trace([...left, ...right]);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pens.ink;
    ctx.fill();
  };
  const run = (n: number, at: (k: number) => Vec, keep = true): Point[] => {
    const out: Point[] = [];
    for (let i = 0; i <= n; i++) {
      const v = at(i / n);
      if (!keep || seen(v)[2] > -0.02) out.push(put(v));
    }
    return out;
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // hairs on the far side of the ball stand behind it, and the near ones before it
  const lashes = (near: boolean): void => {
    for (const upper of [true, false]) {
      const n = upper ? (r > 70 ? 11 : 8) : r > 70 ? 8 : 5;
      for (let i = 0; i < n; i++) {
        const u = mix(upper ? -0.72 : -0.5, 0.93, (i + 0.5 * chance(i + (upper ? 0 : 40))) / (n - 0.5));
        const root = lid(u, upper, 1.07);
        if (seen(root)[2] > -0.05 !== near) continue;
        const el = lidAt(u, upper, open);
        const long =
          (upper ? 0.35 : 0.13) * (0.8 + 0.3 * chance(i + 7)) * (0.72 + 0.4 * clamp((u + 1) / 1.6));
        const out = way(u * CORNER * 1.25, el * 0.5 + (upper ? 0.05 : -0.2));
        // an upper lash goes out and down a little before it sweeps up
        const curl = upper ? mix(0.35, 1.15, clamp(open)) : -0.75;
        const dip = upper ? -0.3 : 0;
        const hairs: Point[] = [];
        for (let k = 0; k <= 14; k++) {
          const t = k / 14;
          hairs.push(
            put([
              root[0] + out[0] * t * long + Math.sin(u * 1.2) * t * t * long * 0.6,
              root[1] + out[1] * t * long + (dip * t + curl * t * t) * long,
              root[2] + out[2] * t * long * (1 - 0.35 * t),
            ]),
          );
        }
        hair(hairs, clamp(r * (upper ? 0.03 : 0.016), 0.9, 14));
      }
    }
  };
  lashes(false);

  // what is seen of the eye between the lids, as rows from the upper lid to the lower
  const ROWS = 40;
  const COLS = 72;
  const spot = (u: number, v: number): Vec =>
    surface(way(u * CORNER, mix(lidAt(u, true, open), lidAt(u, false, open), v)));
  const faces = (u: number, v: number): number => {
    const e = 0.004;
    const [a, b, d, f] = [spot(u - e, v), spot(u + e, v), spot(u, v - e), spot(u, v + e)].map(seen) as [
      Vec,
      Vec,
      Vec,
      Vec,
    ];
    // only the part towards the reader is needed
    return (b[0] - a[0]) * (d[1] - f[1]) - (b[1] - a[1]) * (d[0] - f[0]);
  };
  const upper = run(COLS, (k) => lid(k * 2 - 1, true));
  const lower = run(COLS, (k) => lid(k * 2 - 1, false));
  const edge: { left: Point[]; right: Point[] } = { left: [], right: [] };
  if (open > 0.03) {
    for (let j = 0; j <= ROWS; j++) {
      const v = mix(0.001, 0.999, j / ROWS);
      const end = (from: number): number => {
        if (faces(from * 0.995, v) > 0) return from;
        let [a, b] = [from * 0.995, from * 0.995];
        for (let i = 1; i <= COLS; i++) {
          b = from * (0.995 - (1.99 * i) / COLS);
          if (faces(b, v) > 0) break;
          a = b;
        }
        for (let i = 0; i < 12; i++) {
          const m = (a + b) / 2;
          if (faces(m, v) > 0) b = m;
          else a = m;
        }
        return b;
      };
      edge.left.push(put(spot(end(-1), v)));
      edge.right.push(put(spot(end(1), v)));
    }
  }
  const pupilR = IRIS.r * mix(0.24, 0.66, wide);
  /** A place on the iris, which is flat and lies behind the clear front. */
  const onIris = (a: number, d: number): Vec =>
    looked([Math.cos(a) * d, Math.sin(a) * d, IRIS.at - 0.1 * (1 - d / IRIS.r)]);

  if (edge.left.length) {
    ctx.save();
    const top = run(COLS, (k) => spot(k * 2 - 1, 0.001));
    const foot = run(COLS, (k) => spot(k * 2 - 1, 0.999));
    trace([...top, ...edge.right, ...[...foot].reverse(), ...[...edge.left].reverse()]);
    ctx.fillStyle = pens.paper;
    ctx.globalAlpha = 1;
    ctx.fill();
    ctx.clip();

    const ring = (d: number, n = r > 400 ? 360 : 90): Point[] =>
      Array.from({ length: n + 1 }, (_, i) => put(onIris((i / n) * Math.PI * 2, d)));
    trace(ring(IRIS.r));
    ctx.fill();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = pens.iris;
    ctx.fill();
    // long strokes from the edge of the pupil, and shorter ones that come in from the rim to meet them
    const many = Math.round(clamp(r * 0.62, 18, 300));
    const collar = mix(pupilR, IRIS.r, 0.4);
    for (let i = 0; i < many; i++) {
      const a = ((i + 0.7 * chance(i)) / many) * Math.PI * 2;
      const wave = (chance(i + 300) - 0.5) * 0.07;
      const spoke = (from: number, to: number): Point[] =>
        Array.from({ length: 9 }, (_, k) =>
          put(
            onIris(a + wave * Math.sin((k / 8) * 3) * (Math.abs(to - from) / IRIS.r), mix(from, to, k / 8)),
          ),
        );
      const reach = mix(collar, IRIS.r, 0.15 + 0.75 * chance(i + 90));
      line(spoke(pupilR, i % 3 ? reach : collar), fine, 0.75, pens.iris);
      line(spoke(IRIS.r, mix(IRIS.r, collar, 0.25 + 0.6 * chance(i + 170))), fine * 1.1, 0.8, pens.ink);
    }
    // the shadow of the upper lid on the iris
    for (let i = 0; i < 9; i += r > 60 ? 1 : 3) {
      const v = 0.02 + i * 0.022;
      line(
        run(30, (k) => spot(mix(-0.62, 0.62, k), v)),
        fine,
        0.55 * (1 - i / 9),
      );
    }
    if (r > 60) line(ring(collar), fine, 0.35, pens.ink);
    line(ring(IRIS.r), pen * 1.15);
    trace(ring(pupilR));
    const hollow = eye.hollow ?? 0;
    ctx.fillStyle = pens.black ?? pens.ink;
    ctx.globalAlpha = 1 - hollow;
    ctx.fill();
    line(ring(pupilR), pen * 1.1);
    // the window that is reflected in it
    if (hollow < 1) {
      const glint = Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return put(looked([-0.17 + 0.062 * Math.cos(a), 0.17 + 0.085 * Math.sin(a), 1.1]));
      });
      trace(glint);
      ctx.fillStyle = pens.light ?? pens.paper;
      ctx.globalAlpha = 1 - hollow;
      ctx.fill();
    }
    // the white turns away from the light towards the corners
    const strokes = r > 60 ? 9 : 4;
    for (let i = 0; i < strokes; i++) {
      const k = i / strokes;
      line(
        run(8, (t) => spot(0.93 - k * 0.36 - 0.05 * t, mix(0.02, 0.62 - k * 0.42, t))),
        fine,
        0.5,
      );
      if (k < 0.5)
        line(
          run(8, (t) => spot(-0.84 + k * 0.32 + 0.03 * t, mix(0.02, 0.4 - k * 0.5, t))),
          fine,
          0.4,
        );
    }
    // the small pink corner by the nose
    line(
      run(12, (k) => spot(-0.86 - 0.05 * Math.sin(k * Math.PI), mix(0.1, 0.95, k))),
      fine,
      0.8,
    );
    ctx.restore();
    // the clear front stands out against the page when it is seen from the side
    if (Math.abs(s) > 0.3) line(s > 0 ? edge.left : edge.right, pen * 1.05);
  }

  // the fold over the upper lid, and the lid itself between the two
  const crease = (k: number): Vec => {
    const u = k * 2 - 1;
    const rise = (0.12 + 0.16 * (1 - clamp(open))) * (1 - u ** 4);
    return lid(u * 1.03, true, 1.1, rise + 0.02);
  };
  const cuts = r > 60 ? 26 : 13;
  for (let i = 0; i < cuts; i++) {
    const k = 0.05 + (i / (cuts - 1)) * 0.9;
    const u = k * 2 - 1;
    // darker away from the light
    const deep = 0.25 + 0.6 * clamp((u + 1) / 2);
    const [a, b] = [crease(k), lid(u * 0.99, true, 1.06, 0.01)];
    line(
      run(5, (t) => [
        mix(a[0], b[0], t * deep),
        mix(a[1], b[1], t * deep),
        mix(a[2], b[2], t * deep) + 0.03 * Math.sin(t * 3),
      ]),
      fine,
      0.55,
    );
  }
  line(run(COLS, crease), pen * 0.95);
  line(
    run(40, (k) => lid(mix(-0.55, 0.86, k), false, 1.1, -0.17 * Math.sin(k * Math.PI) - 0.03)),
    fine,
    0.6,
  );
  // the lower lid has a rim that is seen from above, and the upper is one heavy line
  line(
    run(COLS, (k) => lid(k * 1.9 - 0.95, false, 1.07, -0.045)),
    pen * 0.8,
  );
  line(lower, fine * 1.1, 0.8);
  line(upper, pen * 2.1);
  lashes(true);
  ctx.restore();

  const [px, py] = put(onIris(0, 0));
  const across = put(onIris(0, pupilR));
  const high = put(onIris(Math.PI / 2, pupilR));
  return {
    pupil: {
      x: px,
      y: py,
      rx: Math.hypot(across[0] - px, across[1] - py),
      ry: Math.hypot(high[0] - px, high[1] - py),
    },
    upper,
    lower,
  };
}
