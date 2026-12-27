import { add, cross, dot, type Maker, times, unit, type Vec } from '@hkp/solid';

/** All that lies beyond a plane is cut away. It faces along `n` and is `d` from the middle. */
export interface Plane {
  readonly n: Vec;
  readonly d: number;
}
export interface Face {
  readonly n: Vec;
  readonly corners: readonly Vec[];
}

/** Two ways across a way, each at a right angle to the other. */
export function across(n: Vec): readonly [Vec, Vec] {
  const u = unit(cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  return [u, cross(n, u)];
}

/** The faces of the body that is left when everything beyond each of the planes is cut away. */
export function facesOf(planes: readonly Plane[], wide = 4): Face[] {
  const faces: Face[] = [];
  // the corners of the face as it is now, and as it is after the next cut, three numbers for each
  let face = new Float64Array(planes.length * 6 + 24);
  let kept = new Float64Array(face.length);
  const inside = new Float64Array(face.length / 3);
  for (const p of planes) {
    const [u, v] = across(p.n);
    const middle = times(p.n, p.d);
    [
      [-wide, -wide],
      [wide, -wide],
      [wide, wide],
      [-wide, wide],
    ].forEach(([a, b], i) => {
      face.set(add(add(middle, u, a!), v, b!), i * 3);
    });
    let count = 4;
    for (const q of planes) {
      if (q === p) continue;
      let least = 0;
      for (let i = 0; i < count; i++) {
        const k = i * 3;
        inside[i] = q.d - (face[k]! * q.n[0] + face[k + 1]! * q.n[1] + face[k + 2]! * q.n[2]);
        if (inside[i]! < least) least = inside[i]!;
      }
      // most planes are too far off to cut anything from this face
      if (least === 0) continue;
      let left = 0;
      for (let i = 0; i < count; i++) {
        const a = i * 3;
        const b = ((i + 1) % count) * 3;
        const da = inside[i]!;
        const db = inside[(i + 1) % count]!;
        if (da >= 0) {
          for (let k = 0; k < 3; k++) kept[left + k] = face[a + k]!;
          left += 3;
        }
        if (da * db < 0) {
          const at = da / (da - db);
          for (let k = 0; k < 3; k++) kept[left + k] = face[a + k]! + (face[b + k]! - face[a + k]!) * at;
          left += 3;
        }
      }
      [face, kept] = [kept, face];
      count = left / 3;
      if (count < 3) break;
    }
    const all = Array.from(
      { length: count },
      (_, i): Vec => [face[i * 3]!, face[i * 3 + 1]!, face[i * 3 + 2]!],
    );
    const corners = all.filter((c, i) => Math.hypot(...add(c, all[(i + 1) % count]!, -1)) > 1e-4);
    if (corners.length > 2) faces.push({ n: p.n, corners });
  }
  return faces;
}

/** Puts a body with flat faces into a shape. Each face has its lines cut in a direction of its own. */
export function hew(maker: Maker, faces: readonly Face[], at: Vec, random: () => number): void {
  for (const { n, corners } of faces) {
    const [u, v] = across(n);
    const a = random() * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    maker.face(
      corners.map((p) => add(p, at)),
      at,
      [add(times(u, c), v, s), add(times(v, c), u, -s)],
    );
  }
}

/** How far a body with round edges reaches in a direction. The more `sharp` it is, a whole number, the sharper they are. */
export function reach(planes: readonly Plane[], way: Vec, sharp: number): number {
  let sum = 0;
  for (const { n, d } of planes) {
    const k = dot(n, way);
    if (k <= 0) continue;
    // to the power of `sharp`. This is asked for so often that it is worth multiplying by hand
    let much = 1;
    for (let left = sharp, x = k / d; left; left >>= 1, x *= x) if (left & 1) much *= x;
    sum += much;
  }
  return sum ? sum ** (-1 / sharp) : 1;
}

/** The planes half way between a point and each of the others. A heavier one keeps more of the room between them. */
export function between(
  at: Vec,
  weight: number,
  others: readonly { readonly at: Vec; readonly weight: number }[],
  most = 2.6,
): Plane[] {
  const planes: Plane[] = [];
  for (const o of others) {
    const way = add(o.at, at, -1);
    const square = dot(way, way);
    if (square < 1e-12 || square > most * most) continue;
    const far = Math.sqrt(square);
    planes.push({ n: times(way, 1 / far), d: Math.max(0.05, (square + weight - o.weight) / (2 * far)) });
  }
  return planes;
}

/** The same in a plane: the corners of the field that is left round a point, against the clock. */
export function fieldOf(planes: readonly Plane[], wide = 4): Vec[] {
  let field: Vec[] = [
    [-wide, -wide, 0],
    [wide, -wide, 0],
    [wide, wide, 0],
    [-wide, wide, 0],
  ];
  for (const q of planes) {
    const kept: Vec[] = [];
    field.forEach((a, i) => {
      const b = field[(i + 1) % field.length]!;
      const [da, db] = [q.d - dot(a, q.n), q.d - dot(b, q.n)];
      if (da >= 0) kept.push(a);
      if (da * db < 0) kept.push(add(a, add(b, a, -1), da / (da - db)));
    });
    field = kept;
  }
  return field;
}
