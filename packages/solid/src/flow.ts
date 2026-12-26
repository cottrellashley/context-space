import type { Flow } from './engraver.ts';

/**
 * The field: one flow through the whole of the space. At every place it goes the way that things came out of one
 * another near there, and its lines are closer where more of that happened. No line belongs to a pair of things.
 */
export interface Spring {
  readonly at: readonly [number, number];
  /** How far it reaches on the page at rest. */
  readonly r: number;
  /** 0 matter, 1 life, 2 mind, 3 mathematics. */
  readonly phase: 0 | 1 | 2 | 3;
  readonly weight?: number;
  readonly pull?: number;
  readonly turn?: number;
}

export interface FlowSpec {
  readonly key: string;
  readonly box: readonly [number, number, number, number];
  /** From what was there before to what came of it. */
  readonly links: readonly (readonly [ax: number, ay: number, bx: number, by: number])[];
  readonly springs: readonly Spring[];
  /** How far apart the lines are where they are closest, and where they are not. */
  readonly near: number;
  readonly far: number;
}

const CELL = 8;
const STEP = 4;
const PARTS = 4;

/** The curve through b and c that leaves for its neighbours without a corner. */
const curved = (a: number, b: number, c: number, d: number, u: number): number =>
  b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));

/** The same line without the small corners that come from working on a grid. Its ends stay. */
const smooth = (line: readonly (readonly [number, number])[]): (readonly [number, number])[] => {
  let now = [...line];
  for (let k = 0; k < 14; k++) {
    now = now.map((p, i) => {
      const [a, b] = [now[i - 1], now[i + 1]];
      return a && b ? ([(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4] as const) : p;
    });
  }
  return now;
};
/** Stone is slow, life is quicker, and what people make is quickest of all. Mathematics does not change. */
const QUICK = [0.6, 1.1, 2, 0.1] as const;

export function flowOf(spec: FlowSpec): Flow {
  const [left, top, w, h] = spec.box;
  const links = spec.links.map(([a, b, c, d]) => [a - left, b - top, c - left, d - top] as const);
  const springs = spec.springs.map((s) => ({ ...s, x: s.at[0] - left, y: s.at[1] - top }));
  const nx = Math.ceil(w / CELL) + 2;
  const ny = Math.ceil(h / CELL) + 2;
  const vxs = new Float32Array(nx * ny);
  const vys = new Float32Array(nx * ny);
  const much = new Float32Array(nx * ny);

  // each descent is a bow of eight places, with a way to go at each
  const bows: (readonly [number, number, number, number, number])[] = [];
  for (const [ax, ay, bx, by] of links) {
    const [dx, dy] = [bx - ax, by - ay];
    const cx = (ax + bx) / 2 + dy * 0.16;
    const cy = (ay + by) / 2 - dx * 0.16 * Math.sign(dx || 1);
    for (let i = 0; i < 8; i++) {
      const s = (i + 0.5) / 8;
      const r = 1 - s;
      const tx = 2 * r * (cx - ax) + 2 * s * (bx - cx);
      const ty = 2 * r * (cy - ay) + 2 * s * (by - cy);
      const l = Math.hypot(tx, ty) || 1;
      const x = r * r * ax + 2 * s * r * cx + s * s * bx;
      const y = r * r * ay + 2 * s * r * cy + s * s * by;
      bows.push([x, y, tx / l, ty / l, Math.min(1.6, Math.hypot(dx, dy) / 110)]);
    }
  }
  const sigma = Math.min(w, h) * 0.085;
  const tight = 1 / (2 * sigma * sigma);
  let most = 0.001;
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const [x, y] = [i * CELL, j * CELL];
      let vx = 0.1 + 0.05 * Math.sin((y / h) * 5.1 + 1);
      let vy = -0.09 + 0.07 * Math.sin((x / w) * 4.3 + (y / h) * 2.2);
      let how = 0;
      for (const b of bows) {
        const q = (x - b[0]) ** 2 + (y - b[1]) ** 2;
        const a = b[4] * (Math.exp(-q * tight) + 0.1 * Math.exp((-q * tight) / 9));
        vx += a * b[2];
        vy += a * b[3];
        how += a;
      }
      // a heavy thing draws the flow in, and a thing that turns carries it round
      for (const s of springs) {
        if (!s.pull && !s.turn) continue;
        const [dx, dy] = [x - s.x, y - s.y];
        const r = Math.hypot(dx, dy) || 1;
        const reach = s.r * 1.9 + 12;
        const e = Math.exp((-r * r) / (2 * reach * reach)) * (0.4 + Math.hypot(vx, vy));
        vx += (e * (-(s.pull ?? 0) * dx - (s.turn ?? 0) * dy)) / r;
        vy += (e * (-(s.pull ?? 0) * dy + (s.turn ?? 0) * dx)) / r;
      }
      const l = Math.hypot(vx, vy) || 1;
      const k = j * nx + i;
      vxs[k] = vx / l;
      vys[k] = vy / l;
      much[k] = how;
      most = Math.max(most, how);
    }
  }
  const at = (grid: Float32Array, x: number, y: number): number => {
    const a = Math.max(0, Math.min(nx - 1.001, x / CELL));
    const b = Math.max(0, Math.min(ny - 1.001, y / CELL));
    const [i, j] = [a | 0, b | 0];
    const [s, t] = [a - i, b - j];
    const k = j * nx + i;
    return (
      (grid[k]! * (1 - s) + grid[k + 1]! * s) * (1 - t) +
      (grid[k + nx]! * (1 - s) + grid[k + nx + 1]! * s) * t
    );
  };
  const apart = (x: number, y: number): number =>
    spec.far + (spec.near - spec.far) * Math.sqrt(Math.min(1, (at(much, x, y) / most) * 1.5));

  // lines that keep their distance from one another, each begun beside one that is there (Jobard and Lefer, 1997)
  const G = spec.near;
  const gx = Math.ceil(w / G) + 1;
  const gy = Math.ceil(h / G) + 1;
  const held: (readonly [number, number, number])[][] = Array.from({ length: gx * gy }, () => []);
  const free = (x: number, y: number, d: number, own: number): boolean => {
    const [a, b] = [Math.max(0, ((x - d) / G) | 0), Math.min(gx - 1, ((x + d) / G) | 0)];
    const [c, e] = [Math.max(0, ((y - d) / G) | 0), Math.min(gy - 1, ((y + d) / G) | 0)];
    for (let j = c; j <= e; j++) {
      for (let i = a; i <= b; i++) {
        for (const p of held[j * gx + i]!) {
          if (p[2] !== own && (p[0] - x) ** 2 + (p[1] - y) ** 2 < d * d) return false;
        }
      }
    }
    return true;
  };
  type Dot = readonly [number, number];
  const lines: Dot[][] = [];
  const seeds: Dot[] = [
    [w * 0.5, h * 0.62],
    [w * 0.2, h * 0.3],
    [w * 0.8, h * 0.8],
  ];
  for (let head = 0; head < seeds.length && lines.length < 700 && head < 16000; head++) {
    const [sx, sy] = seeds[head]!;
    if (sx < 0 || sy < 0 || sx > w || sy > h || !free(sx, sy, apart(sx, sy), -1)) continue;
    const id = lines.length;
    const half = (sign: number): Dot[] => {
      const run: Dot[] = [];
      let [x, y, px, py] = [sx, sy, 0, 0];
      for (let i = 0; i < 320; i++) {
        const mx = x + (at(vxs, x, y) * sign * STEP) / 2;
        const my = y + (at(vys, x, y) * sign * STEP) / 2;
        const vx = at(vxs, mx, my) * sign;
        const vy = at(vys, mx, my) * sign;
        const l = Math.hypot(vx, vy);
        if (l < 0.25 || (i > 0 && (vx * px + vy * py) / l < 0.5)) break;
        px = vx / l;
        py = vy / l;
        x += px * STEP;
        y += py * STEP;
        if (x < -2 || y < -2 || x > w + 2 || y > h + 2 || !free(x, y, apart(x, y) * 0.5, id)) break;
        if (i > 40 && Math.hypot(x - sx, y - sy) < STEP * 2) break;
        run.push([x, y]);
      }
      return run;
    };
    const line: Dot[] = [...half(-1).reverse(), [sx, sy], ...half(1)];
    if (line.length < 9) continue;
    lines.push(line);
    line.forEach(([x, y], i) => {
      if (x >= 0 && y >= 0 && x <= w && y <= h) held[((y / G) | 0) * gx + ((x / G) | 0)]!.push([x, y, id]);
      const next = line[i + 1];
      if (i % 5 !== 2 || !next) return;
      const [dx, dy] = [next[0] - x, next[1] - y];
      const l = Math.hypot(dx, dy) || 1;
      const d = apart(x, y) * 1.02;
      seeds.push([x - (dy / l) * d, y + (dx / l) * d], [x + (dy / l) * d, y - (dx / l) * d]);
    });
  }

  const reach = Math.max(w, h) * 0.12;
  const phase = (x: number, y: number): number[] => {
    const o = [0, 0, 0, 0];
    for (const s of springs) {
      o[s.phase]! += (s.weight ?? 1) * Math.exp(-((x - s.x) ** 2 + (y - s.y) ** 2) / (2 * reach * reach));
    }
    const all = o.reduce((a, b) => a + b, 0) + 0.16;
    return o.map((v) => v / all);
  };
  // the lines keep back from a thing, so that it is not drawn over
  const quiet = (x: number, y: number): number => {
    let q = 1;
    for (const s of springs) {
      if (!s.r) continue;
      const t = Math.max(0, Math.min(1, (Math.hypot(x - s.x, y - s.y) / s.r - 0.8) / 0.8));
      q = Math.min(q, 0.15 + 0.85 * t);
    }
    return q;
  };
  const out: number[] = [];
  lines.forEach((rough, id) => {
    const n = rough.length - 1;
    const line = smooth(rough);
    const dots = line.map(([x, y], i) => ({
      x,
      y,
      ink: quiet(x, y) * Math.min(1, Math.min(i, n - i) / 7),
      phase: phase(x, y),
    }));
    const quick =
      0.25 + dots.reduce((s, d) => s + d.phase.reduce((a, v, i) => a + v * QUICK[i]!, 0), 0) / dots.length;
    const seed = (id * 0.61803) % 1;
    // each stretch is drawn in short parts on a curve, because the space may be stretched ten times over
    for (let i = 0; i < n; i += 2) {
      const [a, b] = [dots[i]!, dots[Math.min(n, i + 2)]!];
      const [before, after] = [dots[Math.max(0, i - 2)]!, dots[Math.min(n, i + 4)]!];
      const long = Math.min(n, i + 2) - i;
      let from: readonly [number, number] = [a.x, a.y];
      for (let k = 1; k <= PARTS; k++) {
        const [u0, u] = [(k - 1) / PARTS, k / PARTS];
        const to = [curved(before.x, a.x, b.x, after.x, u), curved(before.y, a.y, b.y, after.y, u)] as const;
        out.push(
          from[0] + left,
          from[1] + top,
          to[0] + left,
          to[1] + top,
          (i + long * u0) * STEP,
          (i + long * u) * STEP,
          seed,
          quick,
        );
        out.push(a.ink + (b.ink - a.ink) * u0, a.ink + (b.ink - a.ink) * u, 0, 0, ...a.phase);
        from = to;
      }
    }
  });
  const wash: number[] = [];
  const [M, K] = [44, 44];
  const corners = [
    [0, 0],
    [1, 0],
    [0, 1],
    [0, 1],
    [1, 0],
    [1, 1],
  ] as const;
  for (let j = 0; j < K; j++) {
    for (let i = 0; i < M; i++) {
      for (const [a, b] of corners) {
        const [x, y] = [((i + a) / M) * w, ((j + b) / K) * h];
        wash.push(x + left, y + top, ...phase(x, y));
      }
    }
  }
  return { key: spec.key, lines: new Float32Array(out), wash: new Float32Array(wash) };
}
