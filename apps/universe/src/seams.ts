import { type Cutter, closed, inside, onBall, sideways } from './shapes.ts';

/** A piece of land: which plate carries it, from when until when, in years ago, and its outline where it lies today. */
export interface Coast {
  readonly plate: number;
  readonly from: number;
  readonly to: number;
  readonly own: readonly number[];
}
/** A piece of crust, with the same outline a little further out. */
export interface Piece extends Coast {
  readonly wider: readonly number[];
}
interface Laid extends Piece {
  readonly ring: number[];
  readonly lon: readonly [number, number];
  readonly lat: readonly [number, number];
}
/** The number of the other plate is told in thousands, after its own, with how far across in fractions. */
const OTHER = 1024;
/** No two points of a seam are further from each other than this, in degrees. */
const STEP = 1.5;
/** How far outside an outline a neighbour is looked for, in steps as long as the wider outline is wider. There can be a crack
 * between two neighbours, because each of them was drawn by itself. */
const LOOKS = [1, 2, 3.5];

const laid = (p: Piece): Laid => {
  const ring = closed([...p.own]);
  const span = (k: number): [number, number] => {
    const v = ring.filter((_, i) => i % 2 === k);
    return [Math.min(...v), Math.max(...v)];
  };
  return { ...p, ring, lon: span(0), lat: span(1) };
};
const has = (b: Laid, x: number, y: number): boolean =>
  y >= b.lat[0] &&
  y <= b.lat[1] &&
  [x, x + 360, x - 360].some((v) => v >= b.lon[0] && v <= b.lon[1] && inside(b.ring, v, y));
const meet = (a: Coast, b: Coast): boolean => b.to < a.from && b.from > a.to;
/** The same turn, but by the shorter way round. */
const short = (d: number): number => (((((d % 360) + 540) % 360) + 360) % 360) - 180;

/** A point on the edge of a piece, where it lies on the wider outline, and what lies next to it. */
interface Point {
  readonly at: readonly [lon: number, lat: number];
  readonly out: readonly [lon: number, lat: number];
  readonly beside: readonly Laid[];
}
function* round(a: Laid, near: readonly Laid[]): Generator<Point> {
  const n = a.own.length / 2;
  for (let i = 0; i <= n; i++) {
    const [k, last] = [(i % n) * 2, ((i || n) - 1) * 2];
    const parts = i ? Math.max(1, Math.ceil(sideways(a.own, last, k) / STEP)) : 1;
    for (let j = 1; j <= parts; j++) {
      const [at, out] = [a.own, a.wider].map((r) =>
        [0, 1].map((c) => r[last + c]! + short(r[k + c]! - r[last + c]!) * (j / parts)),
      ) as [[number, number], [number, number]];
      const [east, north] = [short(out[0] - at[0]), out[1] - at[1]];
      let beside: Laid[] = [];
      for (const far of LOOKS) {
        beside = near.filter((b) => has(b, at[0] + east * far, at[1] + north * far));
        if (beside.length) break;
      }
      yield { at, out, beside };
    }
  }
}

/**
 * The seams along which pieces of crust lie next to each other today. The further back one goes, the further apart most of
 * them were, and the ground between them has been folded up since. So each piece is given a band along every seam: its edge,
 * and the same edge again, which is carried towards the neighbour as far as the two were apart. The edges are given as lines
 * too, and those along a seam tell the neighbour, because they are only seen when it is far away. Coasts are given as lines
 * where they lie on none of the pieces, as round an island that rose from the floor of the sea.
 */
export function seams(
  pieces: readonly Piece[],
  coasts: readonly Coast[],
  into: Cutter,
  edges: number[],
): void {
  const all = pieces.map(laid);
  const line = (a: Point['at'], b: Point['at'], plate: number, { from, to }: Coast): void => {
    // the line where a map is cut is no edge of anything
    if (Math.abs(a[0]) > 179.9 && Math.abs(a[0] - b[0]) < 0.01) return;
    edges.push(...onBall(...a), ...onBall(...b), plate, from / 1e6, to / 1e6);
  };
  for (const a of all) {
    const near = all.filter(
      (b) => b !== a && meet(a, b) && b.lat[0] < a.lat[1] + 1.3 && b.lat[1] > a.lat[0] - 1.3,
    );
    let last: Point | undefined;
    for (const now of round(a, near)) {
      const [before, both] = [last, last ? [...last.beside, ...now.beside] : []];
      last = now;
      if (!before) continue;
      if (!before.beside.length || !now.beside.length) {
        line(before.out, now.out, a.plate, a);
        continue;
      }
      // two pieces of one plate have never moved against each other
      if (both.some((b) => b.plate === a.plate)) continue;
      line(before.out, now.out, a.plate + OTHER * (now.beside[0]!.plate + 1), a);
      const same = before.beside.filter((b) => now.beside.includes(b));
      const pairs = same.length ? same.map((b) => [b, b]) : [[before.beside[0]!, now.beside[0]!]];
      for (const pair of pairs) {
        const from = Math.min(a.from, ...pair.map((b) => b.from)) / 1e6;
        const to = Math.max(a.to, ...pair.map((b) => b.to)) / 1e6;
        const tags = (part: number) =>
          pair.map((b) => [a.plate + part + OTHER * (b.plate + 1), from, to] as const);
        into.band([onBall(...before.at), onBall(...now.at)], tags(0.25), tags(0.75));
      }
    }
  }
  for (const c of coasts) {
    const near = all.filter((b) => meet(c, b));
    const at = Array.from(
      { length: c.own.length / 2 },
      (_, i) => [c.own[i * 2]!, c.own[i * 2 + 1]!] as const,
    );
    const free = at.map(([x, y]) => !near.some((b) => has(b, x, y)));
    at.forEach((p, i) => {
      const k = (i + 1) % at.length;
      if (free[i] || free[k]) line(p, at[k]!, c.plate, c);
    });
  }
}
