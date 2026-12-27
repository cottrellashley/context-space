import type { CoastMap, CoastSquare } from '@hkp/nature';
import { area, Cutter, grouped, inside, type Lines, type Mesh, onBall, plainer, type Tag } from './shapes.ts';

/**
 * The fine coasts of today, made ready for the globe one square of the map after another. What is in a file are lines with land
 * on their left, which end where the square does. Here they become land that can be painted, and the shore round it.
 */
/** How far a shore may lie from its line in the files, in degrees. Each grade has twice as much of it as the one before. */
export const GRADES = [0.018, 0.009, 0.0045] as const;
/** What is smaller than so many times that is left out: islands and lakes that nobody could make out. */
const SMALL = 2.5;
/** The sides of a square are cut into steps of so many degrees, or they would not lie on the ball as those next to them do. */
const SIDE = 0.5;
/** The lines round an island go out as far as so many times what it measures from its middle. */
const RINGS = 1.8;
/** Since always and for ever, in millions of years ago. */
const [ALWAYS, EVER] = [1e5, -1];
const NOW = 2026;
const ago = (year: number): number => (NOW - year) / 1e6;

type Flat = number[];
/** A line in whole steps of the map. */
interface Line {
  /** What it is the edge of, as the file has it: 1 for land, and twice its number for a lake. */
  readonly of: number;
  readonly at: Flat;
  /** Whether it ends where it began, and that point is then there twice. */
  readonly shut: boolean;
  /** Whether nothing of it is known to go on: it is shut, or comes in over one side of the square and goes out over it again. */
  readonly own: boolean;
}
interface Frame {
  readonly west: number;
  readonly south: number;
  /** How long its sides are. */
  readonly wide: number;
  readonly step: number;
}

/** How far round the square a spot of its border lies, against the clock from the south-west corner. */
function round({ west, south, wide }: Frame, x: number, y: number): number {
  if (y === south && x < west + wide) return x - west;
  if (x === west + wide && y < south + wide) return wide + y - south;
  if (y === south + wide && x > west) return 3 * wide + west - x;
  return 4 * wide + south - y;
}
function spotAt({ west, south, wide }: Frame, far: number): readonly [number, number] {
  const [side, on] = [Math.floor(far / wide) % 4, far % wide];
  if (side === 0) return [west + on, south];
  if (side === 1) return [west + wide, south + on];
  if (side === 2) return [west + wide - on, south + wide];
  return [west, south + wide - on];
}
/** The way along the border from one spot of it to another, without those two. It is all round it if they are the same. */
function along(f: Frame, from: number, to: number, out: Flat): void {
  const every = Math.round(SIDE / f.step);
  const end = to > from ? to : to + 4 * f.wide;
  for (let k = (Math.floor(from / every) + 1) * every; k < end; k += every) out.push(...spotAt(f, k));
}

/** Joins lines with something on their left to outlines of it. `all` says whether the whole square is that if there are none. */
function joined(f: Frame, lines: readonly Line[], all: boolean): Flat[] {
  const rings = lines.filter((l) => l.shut).map((l) => l.at.slice(0, -2));
  const open = lines
    .filter((l) => !l.shut)
    .map(({ at }) => ({
      at,
      from: round(f, at[0]!, at[1]!),
      to: round(f, at[at.length - 2]!, at[at.length - 1]!),
      used: false,
    }))
    .sort((a, b) => a.from - b.from);
  if (!open.length) {
    if (!all) return rings;
    const ring: Flat = [f.west, f.south];
    along(f, 0, 0, ring);
    return [ring, ...rings];
  }
  for (const first of open) {
    if (first.used) continue;
    const ring: Flat = [];
    let line = first;
    do {
      line.used = true;
      // whoever comes to the border with land on the left goes on along it with the square on the left
      for (const v of line.at) ring.push(v);
      const { to } = line;
      const next =
        open.find((o) => o.from >= to && (!o.used || o === first)) ??
        open.find((o) => !o.used || o === first)!;
      if (next.from !== to) along(f, to, next.from, ring);
      line = next;
    } while (line !== first);
    rings.push(ring);
  }
  return rings;
}

/** What of an outline lies in a box. */
function boxed(ring: Flat, box: readonly [number, number, number, number]): Flat {
  let own = ring;
  for (let side = 0; side < 4; side++) {
    const [axis, edge, sign] = [side % 2, box[side]!, side < 2 ? 1 : -1];
    const out: Flat = [];
    for (let i = 0; i < own.length; i += 2) {
      const k = (i + 2) % own.length;
      const [a, b] = [(own[i + axis]! - edge) * sign, (own[k + axis]! - edge) * sign];
      if (a >= 0) out.push(own[i]!, own[i + 1]!);
      if (a >= 0 !== b >= 0) {
        const u = a / (a - b);
        out.push(own[i]! + (own[k]! - own[i]!) * u, own[i + 1]! + (own[k + 1]! - own[i + 1]!) * u);
      }
    }
    own = out;
  }
  return own;
}

/** The widest water that is still told from the open sea, from its middle to the shore, in degrees. */
const OPEN = 0.6;
/** Points of a shore are looked for in cells of so many degrees, and a long piece of it has one at every so many. */
const [NEAR, EVERY] = [0.1, 0.04];
/** What of a round may lie on land for it still to count as water: bends of a shore are no straits. */
const LOOSE = 1 - 0.75 ** 2;
/**
 * How much room there is on the water's side of each point of the shores, in degrees: how large a round of water fits between it
 * and the next shore. The lines have land on their left, and are flat lists of degrees. `flat` is how long a degree to the east
 * is against one to the north.
 */
export function roomOf(lines: readonly Flat[], flat: number): Float32Array[] {
  const [xs, ys]: [number[], number[]] = [[], []];
  const cells = new Map<number, number[]>();
  const cellOf = (x: number, y: number): number => Math.floor(x / NEAR) * 8192 + Math.floor(y / NEAR);
  for (const l of lines)
    for (let i = 0; i < l.length; i += 2) {
      const [x, y] = [l[i]! * flat, l[i + 1]!];
      const [u, v] = i ? [l[i - 2]! * flat, l[i - 1]!] : [x, y];
      const parts = Math.max(1, Math.ceil(Math.hypot(x - u, y - v) / EVERY));
      for (let j = 1; j <= parts; j++) {
        const [px, py] = [u + ((x - u) * j) / parts, v + ((y - v) * j) / parts];
        const key = cellOf(px, py);
        const cell = cells.get(key);
        if (cell) cell.push(xs.length);
        else cells.set(key, [xs.length]);
        xs.push(px);
        ys.push(py);
      }
    }
  return lines.map((l) => {
    const n = l.length / 2;
    const shut = l[0] === l[l.length - 2] && l[1] === l[l.length - 1];
    /** Which way the water lies from the piece that begins at a point. */
    const side = (i: number): readonly [number, number] => {
      const [dx, dy] = [(l[i * 2 + 2]! - l[i * 2]!) * flat, l[i * 2 + 3]! - l[i * 2 + 1]!];
      const long = Math.hypot(dx, dy) || 1;
      return [dy / long, -dx / long];
    };
    return Float32Array.from({ length: n }, (_, i) => {
      const [before, after] = [i ? i - 1 : shut ? n - 2 : 0, i < n - 1 ? i : shut ? 0 : n - 2];
      const [[a, b], [c, d]] = [side(before), side(after)];
      const long = Math.hypot(a + c, b + d) || 1;
      const [nx, ny] = [(a + c) / long, (b + d) / long];
      const [x, y] = [l[i * 2]! * flat, l[i * 2 + 1]!];
      const [cx, cy] = [Math.floor(x / NEAR), Math.floor(y / NEAR)];
      let least = OPEN;
      // nothing that is farther off than its other side can be in the round
      for (let ring = 0; (ring - 1) * NEAR < least * 2; ring++)
        for (let p = -ring; p <= ring; p++)
          for (let q = -ring; q <= ring; q += Math.abs(p) === ring ? 1 : ring * 2) {
            const cell = cells.get((cx + p) * 8192 + cy + q);
            if (!cell) continue;
            for (const k of cell) {
              const [dx, dy] = [xs[k]! - x, ys[k]! - y];
              const out = dx * nx + dy * ny;
              const rest = out * out - LOOSE * (dx * dx + dy * dy);
              if (out > 1e-5 && rest > 0) least = Math.min(least, (out - Math.sqrt(rest)) / LOOSE);
            }
          }
      return least;
    });
  });
}
/** Two shares of the widest room as one number. It is never nothing, for that is what lines have that know of no room. */
export const packed = (a: number, b: number): number =>
  Math.round(Math.min(1, a / OPEN) * 1023) + Math.min(1, Math.max(1e-3, b / OPEN)) * 0.999;
/** The widest room in radii of the Earth, for the shader that reads them. */
export const WIDEST = OPEN * (Math.PI / 180);

/** Islands that lie close to one nation and belong to another, though the maps of the nations leave them out. */
const APART: Readonly<Record<string, readonly [lon: number, lat: number]>> = {
  samothrace: [25.58, 40.45],
  symi: [27.83, 36.59],
  nimos: [27.85, 36.66],
  kastellorizo: [29.59, 36.15],
  farmakonisi: [27.1, 37.29],
  jersey: [-2.15, 49.21],
  guernsey: [-2.58, 49.45],
  sark: [-2.36, 49.43],
  alderney: [-2.19, 49.72],
  karimun: [103.4, 1.15],
  'little karimun': [103.3, 1.13],
  kinmen: [118.38, 24.46],
  'little kinmen': [118.24, 24.43],
  matsu: [119.94, 26.16],
  baengnyeong: [124.69, 37.95],
  daecheong: [124.7, 37.82],
  yeonpyeong: [125.69, 37.67],
};
/**
 * What land is marked with, for the nations. They go on from their own shore over whatever has a lower mark than theirs, which
 * grows less with the distance: over an island farther than over the main land, and over those that lie apart not at all.
 */
const [ISLAND, MAIN, ALONE] = [0, 0.247, 0.5];
/** The mark of a piece of land by its size in square degrees at the equator. */
export const markOf = (size: number): number => (size < 1 ? ISLAND : MAIN);

export interface Coast {
  readonly mesh: Mesh;
  /** The first number of each piece is how much room there is on its water's side where it begins and where it ends. */
  readonly lines: Lines;
}
/**
 * One square as it is drawn. The second and third number of everything in it are the times from which and until which it is there,
 * in millions of years ago: a lake that people have made is land before that, and has no shore.
 */
export function coastOf(
  square: CoastSquare,
  { step, cell }: Pick<CoastMap, 'step' | 'cell'>,
  row: number,
  column: number,
  grade: number,
): Coast {
  const f: Frame = {
    west: Math.round((column * cell - 180) / step),
    south: Math.round((90 - (row + 1) * cell) / step),
    wide: Math.round(cell / step),
    step,
  };
  const least = GRADES[grade]! / step;
  const flat = Math.cos((f.south + f.wide / 2) * step * (Math.PI / 180));
  const lines: Line[] = [];
  for (const [of, points] of square.lines) {
    const at = [...points];
    let [x0, y0, x1, y1] = [at[0]!, at[1]!, at[0]!, at[1]!];
    for (let i = 2; i < at.length; i += 2) {
      const [x, y] = [at[i - 2]! + at[i]!, at[i - 1]! + at[i + 1]!];
      [at[i], at[i + 1]] = [x, y];
      [x0, x1] = [Math.min(x0, x), Math.max(x1, x)];
      [y0, y1] = [Math.min(y0, y), Math.max(y1, y)];
    }
    const n = at.length;
    const shut = at[0] === at[n - 2] && at[1] === at[n - 1];
    const [from, to] = [round(f, at[0]!, at[1]!), round(f, at[n - 2]!, at[n - 1]!)];
    const own = shut || Math.floor(from / f.wide) === Math.floor(to / f.wide);
    if (own && Math.hypot((x1 - x0) * flat, y1 - y0) < least * SMALL) continue;
    const plain = plainer(at, least, flat);
    if (!shut || plain.length >= 8) lines.push({ of, at: plain, shut, own });
  }
  const degrees = (ring: Flat): Flat => ring.map((v) => v * step);
  const cutter = new Cutter();
  const [west, north] = [column * cell - 180, 90 - row * cell];
  const apart = Object.values(APART).filter(
    ([x, y]) => x > west && x < west + cell && y < north && y > north - cell,
  );
  // what comes to the border goes on in the next square, and nobody here knows how far
  const rim = (v: number, k: number): boolean => {
    const from = k % 2 ? v - north + cell : v - west;
    return Math.min(Math.abs(from), Math.abs(from - cell)) < step / 2;
  };
  // the sides are a little round while they are cut, for every point along them is needed to meet the next square
  const half = cell / 2;
  const bent = (x: number, y: number): readonly [number, number] => {
    const [u, v] = [(x - west) / half - 1, (y - north) / half + 1];
    return [u * (1.02 - 0.02 * v * v), v * (1.02 - 0.02 * u * u)];
  };
  const lay = (rings: readonly Flat[], from: number, to: number): void => {
    for (const all of grouped(rings.map(degrees))) {
      const ring = all[0]!;
      const size = area(ring);
      const alone = size < 0.1 && apart.some(([x, y]) => inside(ring, x, y));
      const mark = alone ? ALONE : ring.some(rim) ? MAIN : markOf(size);
      cutter.add(all, [mark, from, to], bent);
    }
  };
  lay(joined(f, lines, square.corner === 1), ALWAYS, EVER);

  /** For each lake that was not always there, the parts of it with their times. */
  const parts = square.lakes.map(([, , some]) =>
    (some ?? []).map(({ box, from, to }) => ({
      box,
      from: from === undefined ? ALWAYS : ago(from),
      to: to === undefined ? EVER : ago(to),
    })),
  );
  parts.forEach((some, i) => {
    if (!some.length) return;
    // its lines have the lake on their right
    const turned = lines
      .filter((l) => l.of >> 1 === i + 1)
      .map((l) => ({
        ...l,
        at: l.at.flatMap((_, k, all) => (k % 2 ? [] : all.slice(-k - 2, all.length - k))),
      }));
    const rings = joined(f, turned, square.corner >> 1 === i + 1);
    for (const { box, from, to } of some) {
      const own = box
        ? rings.map((r) => boxed(r, box.map((v) => v / step) as [number, number, number, number]))
        : rings;
      const some_ = own.filter((r) => r.length >= 6);
      if (from !== ALWAYS) lay(some_, ALWAYS, from);
      if (to !== EVER) lay(some_, to, EVER);
    }
  });

  const ends: number[] = [];
  const drawn = lines.map((l) => degrees(l.at));
  const rooms = roomOf(drawn, flat);
  lines.forEach(({ of, shut, own }, k) => {
    const some = parts[(of >> 1) - 1] ?? [];
    const [line, room] = [drawn[k]!, rooms[k]!];
    // round a small island there are only as many lines as it is worth. Of one at the border half may lie on the other side
    const size = Math.abs(area(line)) * (shut ? 1 : 2);
    const most = own && of === 1 ? Math.sqrt(size / Math.PI) * RINGS : OPEN;
    let a = onBall(line[0]!, line[1]!);
    for (let i = 2; i < line.length; i += 2) {
      const b = onBall(line[i]!, line[i + 1]!);
      const [x, y] = [(line[i - 2]! + line[i]!) / 2, (line[i - 1]! + line[i + 1]!) / 2];
      const part = some.find(({ box }) => !box || (x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3]));
      const wide = packed(Math.min(room[i / 2 - 1]!, most), Math.min(room[i / 2]!, most));
      const tag: Tag = [wide, part?.from ?? ALWAYS, part?.to ?? EVER];
      ends.push(...a, ...b, ...tag);
      a = b;
    }
  });
  return { mesh: cutter.mesh(), lines: { ends: new Float32Array(ends) } };
}

/** Whether a spot is on the land of a square at a time, in millions of years ago. It is slow, and only for looking after it. */
export function landAt({ mesh }: Coast, lon: number, lat: number, when = 0): boolean {
  const { points, order } = mesh;
  const [x, y, z] = onBall(lon, lat);
  const flat = (k: number): [number, number] => {
    const p = order[k]! * 6;
    const [a, b, c] = [points[p]!, points[p + 1]!, points[p + 2]!];
    const own = Math.atan2(-c, a) / (Math.PI / 180);
    return [own + Math.round((lon - own) / 360) * 360, Math.asin(b) / (Math.PI / 180)];
  };
  for (let i = 0; i < order.length; i += 3) {
    const p = order[i]! * 6;
    if (points[p]! * x + points[p + 1]! * y + points[p + 2]! * z < 0.99) continue;
    if (when > points[p + 4]! || when < points[p + 5]!) continue;
    if (inside([...flat(i), ...flat(i + 1), ...flat(i + 2)], lon, lat)) return true;
  }
  return false;
}
