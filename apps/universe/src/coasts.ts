import type { CoastMap, CoastSquare } from '@hkp/nature';
import { Cutter, grouped, inside, type Lines, type Mesh, onBall, plainer, type Tag } from './shapes.ts';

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

export interface Coast {
  readonly mesh: Mesh;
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
    if (shut && Math.hypot((x1 - x0) * flat, y1 - y0) < least * SMALL) continue;
    const plain = plainer(at, least, flat);
    if (!shut || plain.length >= 8) lines.push({ of, at: plain, shut });
  }
  const degrees = (ring: Flat): Flat => ring.map((v) => v * step);
  const cutter = new Cutter();
  const lay = (rings: readonly Flat[], from: number, to: number): void => {
    for (const all of grouped(rings.map(degrees))) cutter.add(all, [0, from, to]);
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
  for (const { of, at } of lines) {
    const some = parts[(of >> 1) - 1] ?? [];
    const line = degrees(at);
    let a = onBall(line[0]!, line[1]!);
    for (let i = 2; i < line.length; i += 2) {
      const b = onBall(line[i]!, line[i + 1]!);
      const [x, y] = [(line[i - 2]! + line[i]!) / 2, (line[i - 1]! + line[i + 1]!) / 2];
      const part = some.find(({ box }) => !box || (x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3]));
      const tag: Tag = [0, part?.from ?? ALWAYS, part?.to ?? EVER];
      ends.push(...a, ...b, ...tag);
      a = b;
    }
  }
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
