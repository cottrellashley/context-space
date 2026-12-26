import { Rings } from './rings.ts';

/**
 * The same rings with fewer and fewer corners, for a globe that is smaller and smaller on the screen.
 *
 * How much each corner is worth is worked out once: how far the line would move if it were left out (Douglas and Peucker,
 * 1973). A corner is worth no more than the ones that were kept before it, so going in only ever adds corners, and each is
 * added while what it changes is still too small to be seen.
 */
export class Detail {
  readonly all: Rings;
  /** Which of all the rings each ring of a level is. */
  readonly #from = new Map<Rings, Int32Array>();
  /** And which of all the corners each corner is. */
  readonly #corners = new Map<Rings, Int32Array>();
  readonly #levels = new Map<number, Rings>();
  readonly #worth: Float32Array;

  constructor(all: Rings) {
    this.all = all.along ? all : all.pace();
    this.#worth = new Float32Array(all.corners);
    for (let ring = 0; ring < all.count; ring++) this.#weigh(all.starts[ring]!, all.starts[ring + 1]!);
  }

  /** The rings with nothing left out that would move a line further than `error`, which is an angle. */
  at(error: number): Rings {
    const step = Math.floor(Math.log2(Math.max(error, 1e-7)));
    let level = this.#levels.get(step);
    if (!level) {
      level = this.#thin(2 ** step);
      this.#levels.set(step, level);
    }
    return level;
  }

  /** For each ring of a level, which of all the rings it is. */
  originOf(level: Rings): Int32Array {
    const from = this.#from.get(level);
    if (!from) throw new Error('These rings are not a level of this one.');
    return from;
  }

  /** For each corner of a level, which of all the corners it is. */
  cornersOf(level: Rings): Int32Array {
    const corners = this.#corners.get(level);
    if (!corners) throw new Error('These rings are not a level of this one.');
    return corners;
  }

  #thin(error: number): Rings {
    const { points, starts, caps, count, along } = this.all;
    const worth = this.#worth;
    const level = new Rings(this.all.open);
    const from: number[] = [];
    // measured along the finest line, so that a mark on a coast stays where it is while corners come and go
    const far: number[] = [];
    const which: number[] = [];
    for (let ring = 0; ring < count; ring++) {
      // an island too small to be seen is left out whole
      if (caps[ring * 4 + 3]! < error * 2 && !this.all.open) continue;
      for (let i = starts[ring]!; i < starts[ring + 1]!; i++) {
        if (worth[i]! < error) continue;
        level.push(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!);
        far.push(along![i]!);
        which.push(i);
      }
      level.close();
      from.push(ring);
    }
    level.along = Float32Array.from(far);
    this.#from.set(level, Int32Array.from(from));
    this.#corners.set(level, Int32Array.from(which));
    return level;
  }

  #weigh(first: number, end: number): void {
    const { points } = this.all;
    const worth = this.#worth;
    const n = end - first;
    const { open } = this.all;
    if (n < (open ? 3 : 4)) {
      worth.fill(Number.POSITIVE_INFINITY, first, end);
      return;
    }
    const away = (i: number, j: number): number => {
      const [p, q] = [i * 3, j * 3];
      return Math.hypot(
        points[p]! - points[q]!,
        points[p + 1]! - points[q + 1]!,
        points[p + 2]! - points[q + 2]!,
      );
    };
    const anchors = open ? [first, end - 1] : corners(first, end, away);
    for (const i of anchors) worth[i] = Number.POSITIVE_INFINITY;
    const todo: [number, number, number][] = [];
    for (let i = 0; i < (open ? 1 : anchors.length); i++) {
      todo.push([anchors[i]!, anchors[i + 1] ?? end, Number.POSITIVE_INFINITY]);
    }
    for (let next = todo.pop(); next; next = todo.pop()) {
      const [a, b, limit] = next;
      if (b - a < 2) continue;
      const p = a * 3;
      const q = (b === end ? first : b) * 3;
      const [px, py, pz] = [points[p]!, points[p + 1]!, points[p + 2]!];
      const [dx, dy, dz] = [points[q]! - px, points[q + 1]! - py, points[q + 2]! - pz];
      const length = dx * dx + dy * dy + dz * dz;
      let best = -1;
      let at = -1;
      for (let i = a + 1; i < b; i++) {
        const [x, y, z] = [points[i * 3]! - px, points[i * 3 + 1]! - py, points[i * 3 + 2]! - pz];
        const u = length > 0 ? Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / length)) : 0;
        const off = (x - u * dx) ** 2 + (y - u * dy) ** 2 + (z - u * dz) ** 2;
        if (off > best) [at, best] = [i, off];
      }
      const much = Math.min(Math.sqrt(best), limit);
      worth[at] = much;
      todo.push([a, at, much], [at, b, much]);
    }
  }
}

/** Three corners of a ring that stay whatever happens: the first, the one furthest from it, and the one furthest from both. */
function corners(first: number, end: number, away: (i: number, j: number) => number): number[] {
  let second = first;
  let third = first;
  let most = -1;
  for (let i = first; i < end; i++) if (away(first, i) > most) [second, most] = [i, away(first, i)];
  most = -1;
  for (let i = first; i < end; i++) {
    const far = Math.min(away(first, i), away(second, i));
    if (far > most) [third, most] = [i, far];
  }
  return [first, second, third].sort((a, b) => a - b);
}
