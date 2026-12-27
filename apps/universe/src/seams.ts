import { add, type Vec } from '@hkp/solid';
import { type Cutter, closed, inside, type Mesh, onBall, sideways } from './shapes.ts';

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
/** The number of the other plate is told in thousands, after its own. The fraction tells which side of the band it is, a
 * quarter for its own and three for the other, and an eighth more where the band ends. */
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
/** An outline can go on past the line where the map is cut. */
const TURNS = [-360, 0, 360];
const has = (b: Laid, x: number, y: number): boolean => {
  if (y < b.lat[0] || y > b.lat[1]) return false;
  for (const v of TURNS) if (x + v >= b.lon[0] && x + v <= b.lon[1] && inside(b.ring, x + v, y)) return true;
  return false;
};
const meet = (a: Coast, b: Coast): boolean => b.to < a.from && b.from > a.to;
const D = Math.PI / 180;
/** Two plates that are closer than this, as a part of the size of the ball, are still together. */
const TOGETHER = 60 / 6371;
/** How often it is asked whether two plates are together, in years. */
const OFTEN = 5e6;
/** The same turn, but by the shorter way round. */
const short = (d: number): number => (((((d % 360) + 540) % 360) + 360) % 360) - 180;

/** A point on the edge of a piece, where it lies on the wider outline, and what lies next to it. */
interface Point {
  readonly at: readonly [lon: number, lat: number];
  readonly out: readonly [lon: number, lat: number];
  readonly beside: readonly Laid[];
}
interface Part {
  readonly line: readonly [Point, Point];
  readonly pair: readonly [Laid, Laid];
}
/** Where a spot was at a date, if a plate carried it. */
export type Carry = (spot: Vec, plate: number, ago: number) => Vec;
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
  carry: Carry = (p) => p,
): void {
  const all = pieces.map(laid);
  const line = (a: Point['at'], b: Point['at'], plate: number, from: number, to: number): void => {
    // the line where a map is cut is no edge of anything
    if (from <= to || (Math.abs(a[0]) > 179.9 && Math.abs(a[0] - b[0]) < 0.01)) return;
    edges.push(...onBall(...a), ...onBall(...b), plate, from / 1e6, to / 1e6);
  };
  for (const a of all) {
    const near = all.filter(
      (b) => b !== a && meet(a, b) && b.lat[0] < a.lat[1] + 1.3 && b.lat[1] > a.lat[0] - 1.3,
    );
    let last: Point | undefined;
    const parts: Part[] = [];
    for (const now of round(a, near)) {
      const [before, both] = [last, last ? [...last.beside, ...now.beside] : []];
      last = now;
      if (!before) continue;
      if (!before.beside.length || !now.beside.length) {
        line(before.out, now.out, a.plate, a.from, a.to);
        continue;
      }
      // before the neighbour was there, and after it was gone, this was a coast like any other
      const [oldest, youngest] = [Math.max(...both.map((b) => b.from)), Math.min(...both.map((b) => b.to))];
      line(before.out, now.out, a.plate, a.from, oldest);
      line(before.out, now.out, a.plate, youngest, a.to);
      // two pieces of one plate have never moved against each other
      if (both.some((b) => b.plate === a.plate)) continue;
      line(
        ...([before.out, now.out, a.plate + OTHER * (now.beside[0]!.plate + 1)] as const),
        ...([Math.min(a.from, oldest), Math.max(a.to, youngest)] as const),
      );
      const same = before.beside.filter((b) => now.beside.includes(b));
      const pairs = same.length
        ? same.map((b) => [b, b] as const)
        : [[before.beside[0]!, now.beside[0]!] as const];
      for (const pair of pairs) parts.push({ line: [before, now], pair });
    }
    // where two bands meet they have a corner in common
    const met = new Map<string, [part: Part, plate: number][]>();
    const corner = ({ at }: Point): [Part, number][] => {
      const k = `${at[0].toFixed(4)},${at[1].toFixed(4)}`;
      if (!met.has(k)) met.set(k, []);
      return met.get(k)!;
    };
    for (const part of parts) part.line.forEach((p, i) => void corner(p).push([part, part.pair[i]!.plate]));
    const together = (spot: Vec, m: number, n: number, ago: number): boolean =>
      m === n || Math.hypot(...add(carry(spot, m, ago), carry(spot, n, ago), -1)) <= TOGETHER;
    // a step from one neighbour to the next is only there while they are together
    const there = ({ line: [p], pair }: Part, ago: number): boolean =>
      together(onBall(...p.at), pair[0].plate, pair[1].plate, ago);
    for (const part of parts) {
      const from = Math.min(a.from, ...part.pair.map((b) => b.from));
      const to = Math.max(a.to, ...part.pair.map((b) => b.to));
      const spots = part.line.map((p) => onBall(...p.at));
      const beside = part.line.map((p) => corner(p).filter(([other]) => other !== part));
      const plates = part.pair.map((b) => b.plate);
      // a band ends where no other goes on, or where the next one goes to a neighbour that is somewhere else
      const endsAt = (ago: number): string =>
        there(part, ago)
          ? spots
              .map((p, i) =>
                beside[i]!.some(([next, n]) => there(next, ago) && together(p, plates[i]!, n, ago))
                  ? '-'
                  : '|',
              )
              .join('')
          : '';
      const put = (ends: string, since: number, until: number): void => {
        // a band of one step is a splinter
        if (!ends || ends === '||') return;
        const tags = (share: number) =>
          plates.map((b, i) => {
            const side = share + (ends[i] === '|' ? 0.125 : 0);
            return [a.plate + side + OTHER * (b + 1), since / 1e6, until / 1e6] as const;
          });
        into.band(spots, tags(0.25), tags(0.75));
      };
      const several =
        new Set(
          [part, ...beside.flat().map(([next]) => next)].flatMap(({ pair }) => pair.map((b) => b.plate)),
        ).size > 1;
      let [since, ends] = [from, ''];
      for (let ago = from; ago > to; ago -= several ? OFTEN : ago) {
        const now = endsAt((ago + Math.max(to, ago - OFTEN)) / 2);
        if (now === ends) continue;
        put(ends, since, ago);
        [since, ends] = [ago, now];
      }
      put(ends, since, to);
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
      if (free[i] || free[k]) line(p, at[k]!, c.plate, c.from, c.to);
    });
  }
}

type Dates = readonly [from: number, to: number];
/** What is left of a stretch of time without another one. */
const without = ([from, to]: Dates, [f, t]: Dates): Dates[] =>
  (
    [
      [from, Math.max(to, f)],
      [Math.min(from, t), to],
    ] as const
  ).filter(([a, b]) => a - b > 1e-3);
/** Where in a triangle it is asked what lies there. */
const ASKED = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
  [0.5, 0.5, 0],
  [0, 0.5, 0.5],
  [0.5, 0, 0.5],
  [0.34, 0.33, 0.33],
  [0.6, 0.2, 0.2],
  [0.2, 0.6, 0.2],
  [0.2, 0.2, 0.6],
] as const;
/** What is left of the land when all that lies on a piece of crust is taken away, because it goes where that piece goes, for as
 * long as the piece is there. */
export function loose({ points, order }: Mesh, pieces: readonly Piece[]): Mesh {
  const all = pieces.map(laid);
  const near = new Map<string, readonly Laid[]>();
  const [out, left]: [number[], number[]] = [[], []];
  for (let i = 0; i < order.length; i += 3) {
    const at = [0, 1, 2].map((k) => order[i + k]! * 6);
    const [from, to] = [points[at[0]! + 4]!, points[at[0]! + 5]!];
    const spots = ASKED.map((share) => {
      const [x, y, z] = [0, 1, 2].map((c) => at.reduce((s, p, k) => s + points[p + c]! * share[k]!, 0));
      return [Math.atan2(-z!, x!) / D, Math.atan2(y!, Math.hypot(x!, z!)) / D] as const;
    });
    const key = `${from},${to}`;
    let there = near.get(key);
    if (!there) {
      there = all.filter((b) => b.to < from * 1e6 && b.from > to * 1e6);
      near.set(key, there);
    }
    // only a few of them are near enough
    const [west, south] = [0, 1].map((c) => Math.min(...spots.map((p) => p[c]!))) as [number, number];
    const [east, north] = [0, 1].map((c) => Math.max(...spots.map((p) => p[c]!))) as [number, number];
    there = there.filter(
      (b) =>
        b.lat[0] <= north &&
        b.lat[1] >= south &&
        (east - west > 180 || TURNS.some((v) => b.lon[0] <= east + v && b.lon[1] >= west + v)),
    );
    // from when until when some of these spots lie on no piece
    let bare: Dates[] = [];
    for (const [lon, lat] of spots) {
      let free: Dates[] = [[from, to]];
      for (const b of there) {
        if (!has(b, lon, lat)) continue;
        free = free.flatMap(([f, t]) => without([f, t], [b.from / 1e6, b.to / 1e6]));
        if (!free.length) break;
      }
      bare.push(...free);
      // it is bare for as long as it is there
      if (free[0]?.[0] === from && free[0][1] === to) break;
    }
    bare.sort((a, b) => b[0] - a[0]);
    bare = bare.reduce<Dates[]>((sum, [f, t]) => {
      const last = sum.at(-1);
      if (last && f >= last[1]) sum[sum.length - 1] = [last[0], Math.min(last[1], t)];
      else sum.push([f, t]);
      return sum;
    }, []);
    for (const [f, t] of bare)
      for (const p of at) {
        left.push(out.length / 6);
        out.push(points[p]!, points[p + 1]!, points[p + 2]!, points[p + 3]!, f, t);
      }
  }
  return { points: new Float32Array(out), order: new Uint32Array(left) };
}
