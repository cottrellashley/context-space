/**
 * Points spread evenly over the globe and joined into triangles, for what has a value everywhere: the height of the ground,
 * the cold, the cloud. It is an icosahedron with each of its twenty faces cut into n rows, so it has no poles and no seam.
 */
export interface Mesh {
  /** How many points there are. */
  readonly size: number;
  /** x, y and z of each. */
  readonly points: Float32Array;
  /** The three points of each triangle, counterclockwise from outside. */
  readonly corners: Int32Array;
  /** The triangle on the other side of each side. Side i goes from corner i to the next. */
  readonly beside: Int32Array;
  /** 1 for a triangle that points one way and 0 for one that points the other. Neighbours nearly always differ. */
  readonly up: Uint8Array;
  /** From one point to the next, roughly, as an angle. */
  readonly step: number;
}

const made = new Map<number, Mesh>();

/** A mesh with n rows to a face, which is 10n² + 2 points. Made once and kept. */
export function meshOf(n: number): Mesh {
  let mesh = made.get(n);
  if (!mesh) {
    mesh = weave(n);
    made.set(n, mesh);
  }
  return mesh;
}

function weave(n: number): Mesh {
  // the twelve corners: the two poles, and two rings of five between them
  const corner: [number, number, number][] = [[0, 0, 1]];
  const high = Math.atan(0.5);
  for (const [up, turn] of [
    [1, 0],
    [-1, 0.5],
  ] as const) {
    for (let i = 0; i < 5; i++) {
      const lon = ((i + turn) * 2 * Math.PI) / 5;
      corner.push([Math.cos(high) * Math.cos(lon), Math.cos(high) * Math.sin(lon), up * Math.sin(high)]);
    }
  }
  corner.push([0, 0, -1]);
  const faces: [number, number, number][] = [];
  for (let i = 0; i < 5; i++) {
    const [a, b] = [1 + i, 1 + ((i + 1) % 5)];
    const [c, d] = [6 + i, 6 + ((i + 1) % 5)];
    faces.push([0, a, b], [a, c, b], [b, c, d], [11, d, c]);
  }

  const size = 10 * n * n + 2;
  const points = new Float32Array(size * 3);
  let count = 0;
  const put = (x: number, y: number, z: number): number => {
    const length = Math.hypot(x, y, z);
    points.set([x / length, y / length, z / length], count * 3);
    return count++;
  };
  for (const [x, y, z] of corner) put(x, y, z);

  // the points along an edge belong to the two faces that share it, so they are made once and looked up from either end
  const edges = new Map<number, number>();
  const along = (a: number, b: number, i: number): number => {
    if (i === 0) return a;
    if (i === n) return b;
    const [low, high] = a < b ? [a, b] : [b, a];
    const key = low * 12 + high;
    let first = edges.get(key);
    if (first === undefined) {
      first = count;
      edges.set(key, first);
      const [p, q] = [corner[low]!, corner[high]!];
      for (let j = 1; j < n; j++) {
        // even steps of angle along the edge, so that the points do not crowd at the corners
        const angle = Math.acos(p[0] * q[0] + p[1] * q[1] + p[2] * q[2]);
        const [u, v] = [Math.sin(((n - j) / n) * angle), Math.sin((j / n) * angle)];
        put(p[0] * u + q[0] * v, p[1] * u + q[1] * v, p[2] * u + q[2] * v);
      }
    }
    return first + (a < b ? i : n - i) - 1;
  };

  const corners = new Int32Array(20 * n * n * 3);
  const up = new Uint8Array(20 * n * n);
  let t = 0;
  for (const [a, b, c] of faces) {
    const rows: number[][] = [];
    for (let i = 0; i <= n; i++) {
      const row: number[] = [];
      const start = along(a, b, i);
      const end = along(a, c, i);
      for (let j = 0; j <= i; j++) {
        if (i === n) row.push(along(b, c, j));
        else if (j === 0) row.push(start);
        else if (j === i) row.push(end);
        else {
          const [p, q] = [start * 3, end * 3];
          const cos =
            points[p]! * points[q]! + points[p + 1]! * points[q + 1]! + points[p + 2]! * points[q + 2]!;
          const angle = Math.acos(Math.min(1, cos));
          const [u, v] = [Math.sin(((i - j) / i) * angle), Math.sin((j / i) * angle)];
          row.push(
            put(
              points[p]! * u + points[q]! * v,
              points[p + 1]! * u + points[q + 1]! * v,
              points[p + 2]! * u + points[q + 2]! * v,
            ),
          );
        }
      }
      rows.push(row);
    }
    for (let i = 0; i < n; i++) {
      for (let j = 0; j <= i; j++) {
        up[t / 3] = 1;
        corners.set([rows[i]![j]!, rows[i + 1]![j]!, rows[i + 1]![j + 1]!], t);
        t += 3;
        if (j < i) {
          corners.set([rows[i]![j]!, rows[i + 1]![j + 1]!, rows[i]![j + 1]!], t);
          t += 3;
        }
      }
    }
  }
  return { size, points, corners, up, beside: neighbours(corners, size), step: 1.107 / n };
}

/** For each side of each triangle, the triangle that has the same side the other way round. */
function neighbours(corners: Int32Array, size: number): Int32Array {
  // a point has six sides going out from it at the most
  const to = new Int32Array(size * 6).fill(-1);
  const by = new Int32Array(size * 6);
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]!;
    const b = corners[i % 3 === 2 ? i - 2 : i + 1]!;
    let slot = a * 6;
    while (to[slot] !== -1) slot++;
    to[slot] = b;
    by[slot] = i;
  }
  const beside = new Int32Array(corners.length);
  for (let i = 0; i < corners.length; i++) {
    const a = corners[i]!;
    const b = corners[i % 3 === 2 ? i - 2 : i + 1]!;
    let slot = b * 6;
    while (to[slot] !== a) slot++;
    // the side and not only the triangle: divide by three for the triangle
    beside[i] = by[slot]!;
  }
  return beside;
}
