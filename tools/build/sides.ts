/**
 * Cuts a model down to the sides that a universe can show.
 *
 * The model itself is not touched. What comes out can be thrown away and made again for another angle, or for a closer
 * view.
 */
import type { Angle, Grade as Kept, Mesh, MeshToWrite, Vec3 } from '@hkp/contract';
import { markSeen } from './seen.ts';

/** The way to the eye from anything on the ground, for a thing whose y points `turn` degrees from north, clockwise. */
export const wayToEye = (angle: Angle, turn = 0): Vec3 => {
  const [lift, off] = [angle.lift, angle.turn - turn].map((d) => (d * Math.PI) / 180) as [number, number];
  return [-Math.sin(off) * Math.cos(lift), -Math.cos(off) * Math.cos(lift), Math.sin(lift)];
};

/** The faces that one of these sides shows at some time. */
export const sidesOf = (mesh: Mesh, ways: readonly Vec3[], finest: number): Mesh => {
  const seen = new Uint8Array(mesh.faces.length / 3);
  // a gap that is a few dots wide is still found, and a face counts as one from a tenth of that on
  for (const way of ways) markSeen(mesh, seen, { way, step: finest * 4, slack: finest / 50 });
  return only(mesh, seen);
};

/** Ways to the Sun that are spread over the whole sky, and one to straight above. */
export const allOverSky = (count: number): readonly Vec3[] => [
  [0, 0, 1],
  ...Array.from({ length: count }, (_, i): Vec3 => {
    const z = (i + 0.5) / count;
    const r = Math.sqrt(1 - z * z);
    const a = i * 2.399_963;
    return [r * Math.cos(a), r * Math.sin(a), z];
  }),
];

/** The marked faces, with only the corners that they use. */
const only = (mesh: Mesh, seen: Uint8Array): Mesh => {
  const { at, normal, uv, colour, part, stays, faces } = mesh;
  const number = new Int32Array(at.length / 3).fill(-1);
  const kept: number[] = [];
  const used: number[] = [];
  for (let f = 0; f < seen.length; f++) {
    if (!seen[f]) continue;
    for (let c = 0; c < 3; c++) {
      const i = faces[f * 3 + c]!;
      if (number[i]! < 0) {
        number[i] = used.length;
        used.push(i);
      }
      kept.push(number[i]!);
    }
  }
  const row = <T extends Float32Array | Uint8Array | Uint32Array>(from: T, each: number): T => {
    const to = new (from.constructor as new (n: number) => T)(used.length * each);
    for (const [k, i] of used.entries())
      for (let j = 0; j < each; j++) to[k * each + j] = from[i * each + j]!;
    return to;
  };
  return {
    ...{ at: row(at, 3), faces: Uint32Array.from(kept) },
    ...(normal && { normal: row(normal, 3) }),
    ...(uv && { uv: row(uv, 2) }),
    ...(colour && { colour: row(colour, 4) }),
    ...(part && { part: row(part, 1) }),
    ...(stays && { stays }),
  };
};

/** As a file for the browser. */
export const toWrite = ({ at, normal, uv, colour, faces }: Mesh): MeshToWrite => {
  const ends = [0, 1, 2].map((k) => {
    let [least, most] = [Infinity, -Infinity];
    for (let i = k; i < at.length; i += 3) {
      least = Math.min(least, at[i]!);
      most = Math.max(most, at[i]!);
    }
    return [least, most] as const;
  });
  const corners = at.length / 3;
  const grade: Omit<Kept, 'corners' | 'faces'> = {
    error: 0,
    at,
    normal: Int8Array.from({ length: corners * 4 }, (_, i) =>
      i % 4 === 3 ? 0 : Math.round((normal?.[Math.floor(i / 4) * 3 + (i % 4)] ?? 0) * 127),
    ),
    ...(uv && { uv }),
    ...(colour && { colour }),
    index: corners <= 0xffff ? Uint16Array.from(faces) : faces,
  };
  return {
    middle: ends.map(([a, b]) => (a + b) / 2) as unknown as Vec3,
    radius: Math.hypot(...ends.map(([a, b]) => (b - a) / 2)),
    grades: [grade],
  };
};
