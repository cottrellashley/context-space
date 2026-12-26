/** Room for twice as much as there was, with what was there. */
function larger<T extends Float32Array | Int32Array | Int8Array>(list: T, need: number): T {
  const Kind = list.constructor as new (length: number) => T;
  const made = new Kind(Math.max(need, list.length * 2));
  made.set(list as never);
  return made;
}

const FULL = 4 * Math.PI;

/**
 * Closed outlines on the globe, one after the other in one list, which is what makes them quick to draw. Each runs with
 * what it encloses on its left, as the edge of an island does that runs counterclockwise.
 *
 * On a globe there is no saying which side of a ring is its inside. The smaller part is taken to be the thing itself, so a
 * ring that has the smaller part on its left goes round land, and one that has it on its right goes round a lake.
 *
 * The same list also holds lines that have two ends and go round nothing, such as borders. They are said to be `open`.
 */
export class Rings {
  /** These are lines with two ends. */
  readonly open: boolean;
  /** x, y and z of every corner, one ring after the other. */
  points = new Float32Array(96);
  /** The corner each ring begins at, and after the last ring the number of corners. */
  starts = new Int32Array(9);
  /** 1 for a ring with the smaller part of the globe on its left, and -1 for one that has it on its right. */
  sides = new Int8Array(8);
  /** The cap that each ring lies in: x, y and z of its middle, and how far it reaches from there, as an angle. */
  caps = new Float32Array(32);
  /**
   * How far along its ring each corner is, as an angle, if anybody has measured it. The first corner of a ring has the length of
   * the whole of it, because that is where it ends as well.
   */
  along: Float32Array | undefined;
  /** How many there are. */
  count = 0;
  /** What all of them enclose together, as a share of the globe: land less lakes. */
  enclosed = 0;
  #corners = 0;

  constructor(open = false) {
    this.open = open;
  }

  get corners(): number {
    return this.#corners;
  }

  clear(): this {
    this.count = 0;
    this.enclosed = 0;
    this.#corners = 0;
    this.along = undefined;
    return this;
  }

  push(x: number, y: number, z: number): void {
    const at = this.#corners * 3;
    if (at + 3 > this.points.length) this.points = larger(this.points, at + 3);
    this.points[at] = x;
    this.points[at + 1] = y;
    this.points[at + 2] = z;
    this.#corners++;
  }

  /** Everything pushed since the last ring is a ring. Gives back which one it is. */
  close(): number {
    const ring = this.count++;
    if (this.starts.length < ring + 2) this.starts = larger(this.starts, ring + 2);
    if (this.sides.length < ring + 1) this.sides = larger(this.sides, ring + 1);
    if (this.caps.length < ring * 4 + 4) this.caps = larger(this.caps, ring * 4 + 4);
    this.starts[ring + 1] = this.#corners;
    this.#measure(ring);
    return ring;
  }

  /** The same rings with corners of their own, for what moves them. None of them moves further than `far`, as an angle. */
  twin(far: number): Rings {
    const twin = new Rings(this.open);
    twin.points = this.points.slice(0, this.#corners * 3);
    twin.starts = this.starts;
    twin.sides = this.sides;
    twin.along = this.along;
    twin.caps = this.caps.slice(0, this.count * 4);
    for (let ring = 0; ring < this.count; ring++) twin.caps[ring * 4 + 3]! += far;
    twin.count = this.count;
    twin.enclosed = this.enclosed;
    twin.#corners = this.#corners;
    return twin;
  }

  /** The same rings with their corners at even distances, about `step` apart, for what stands along them. */
  evenly(step: number): Rings {
    const even = new Rings(this.open);
    const { points, starts } = this;
    const along = this.along ?? this.pace().along!;
    for (let ring = 0; ring < this.count; ring++) {
      const first = starts[ring]!;
      const end = starts[ring + 1]!;
      const whole = this.open ? along[end - 1]! : along[first]!;
      const n = Math.max(this.open ? 1 : 3, Math.round(whole / step));
      let i = first;
      for (let k = 0; k < (this.open ? n + 1 : n); k++) {
        const far = (whole * k) / n;
        const last = this.open ? end - 2 : end - 1;
        while (i < last && along[i + 1]! <= far) i++;
        const from = i === first ? 0 : along[i]!;
        const next = i + 1 < end ? i + 1 : first;
        const u = Math.min(1, (far - from) / (along[next]! - from || 1));
        const at = (c: number): number => points[i * 3 + c]! * (1 - u) + points[next * 3 + c]! * u;
        const [x, y, z] = [at(0), at(1), at(2)];
        const length = Math.hypot(x, y, z) || 1;
        even.push(x / length, y / length, z / length);
      }
      even.close();
    }
    return even;
  }

  /** Measure how far along its ring every corner is. */
  pace(): this {
    const { points, starts } = this;
    const along = new Float32Array(this.#corners);
    for (let ring = 0; ring < this.count; ring++) {
      const first = starts[ring]!;
      const end = starts[ring + 1]!;
      let far = 0;
      for (let i = first + 1; i <= (this.open ? end - 1 : end); i++) {
        const p = (i - 1) * 3;
        const q = (i < end ? i : first) * 3;
        far += Math.hypot(
          points[q]! - points[p]!,
          points[q + 1]! - points[p + 1]!,
          points[q + 2]! - points[p + 2]!,
        );
        along[i < end ? i : first] = far;
      }
    }
    this.along = along;
    return this;
  }

  /** The cap a ring lies in, and which side of it is the smaller part. */
  #measure(ring: number): void {
    const { points, caps } = this;
    const from = this.starts[ring]! * 3;
    const to = this.#corners * 3;
    let x = 0;
    let y = 0;
    let z = 0;
    for (let i = from; i < to; i += 3) {
      x += points[i]!;
      y += points[i + 1]!;
      z += points[i + 2]!;
    }
    const length = Math.sqrt(x * x + y * y + z * z);
    // a ring that goes evenly all round the globe has its middle everywhere, and any direction will do
    const even = length < 1e-9;
    x = even ? 0 : x / length;
    y = even ? 0 : y / length;
    z = even ? 1 : z / length;
    let least = 1;
    let sum = 0;
    let ax = points[to - 3]!;
    let ay = points[to - 2]!;
    let az = points[to - 1]!;
    for (let i = from; i < to; i += 3) {
      const bx = points[i]!;
      const by = points[i + 1]!;
      const bz = points[i + 2]!;
      const near = x * bx + y * by + z * bz;
      if (near < least) least = near;
      // the triangle from the middle of the cap to this side of the ring, with a sign (Van Oosterom and Strackee, 1983)
      const six = x * (ay * bz - az * by) + y * (az * bx - ax * bz) + z * (ax * by - ay * bx);
      sum += 2 * Math.atan2(six, 1 + near + x * ax + y * ay + z * az + ax * bx + ay * by + az * bz);
      ax = bx;
      ay = by;
      az = bz;
    }
    const area = sum - FULL * Math.round(sum / FULL);
    caps[ring * 4] = x;
    caps[ring * 4 + 1] = y;
    caps[ring * 4 + 2] = z;
    caps[ring * 4 + 3] = Math.acos(Math.max(-1, least));
    this.sides[ring] = area < 0 ? -1 : 1;
    this.enclosed += area / FULL;
  }
}

/** Rings from lists of x, y, z, x, y, z… */
export function ringsOf(lists: Iterable<ArrayLike<number>>): Rings {
  const rings = new Rings();
  for (const list of lists) {
    for (let i = 0; i + 2 < list.length; i += 3) rings.push(list[i]!, list[i + 1]!, list[i + 2]!);
    rings.close();
  }
  return rings;
}
