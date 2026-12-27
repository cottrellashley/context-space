import { type Form, form, type Mesh, yearOf } from '@hkp/contract';
import grain from '../earth/grain.wgsl?raw';
import builtCode from './built.wgsl?raw';
import type { Built, Grade } from './yard.ts';

/** What a thing made of parts brings with it. */
export interface Of {
  readonly id: string;
  readonly about: string;
  /** Makes all of its parts. The order of the parts is the same in every grade. */
  readonly make: (grade: Grade) => Built;
  /** `stone_surface`, if it has a look of its own. Without one, each part has the colour that it was given. */
  readonly surface?: string;
}

/** A thing made of parts, such as a building, a ship or a tool. Each part knows when it came and when it went. */
export const built = ({ id, about, make, surface }: Of): Form => {
  const made = new Map<Grade, Built>();
  const at = (grade: Grade): Built => {
    const b = made.get(grade) ?? make(grade);
    made.set(grade, b);
    return b;
  };
  return form({
    ...{ id, about, unit: 'metre' },
    gives: { year: 'f32' },
    state: (now) => ({ year: yearOf(now.when) }),
    lists: { stones: { of: 'vec4f', count: at(2).parts * 4, make: () => at(2).rows } },
    parts: [
      {
        draw: 'solid',
        shape: { make: () => meshOf(at(0)) },
        // a shadow needs no fine edges
        shadow: { make: () => meshOf(at(2)) },
        shader: [grain, builtCode, surface ?? '', surface ? OWN : PLAIN, PLACED].join('\n'),
      },
    ],
  });
};

/** The corners of all parts, each beside the middle of its own part. `uv` has what the face shows and the number of the part. */
const meshOf = ({ corners, threes }: Built): Mesh => {
  const count = corners.length / 8;
  const [at, normal, uv] = [3, 3, 2].map((n) => new Float32Array(count * n)) as [
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  for (let i = 0; i < count; i++) {
    at.set(corners.subarray(i * 8, i * 8 + 3), i * 3);
    normal.set(corners.subarray(i * 8 + 3, i * 8 + 6), i * 3);
    uv.set(corners.subarray(i * 8 + 6, i * 8 + 8), i * 2);
  }
  return { at, normal, uv, faces: threes };
};

const PLACED = `
fn stone_of(uv: vec2f) -> Stone {
  let i = u32(uv.y + 0.5) * 4u;
  let a = stones(i); let b = stones(i + 1u); let c = stones(i + 2u); let d = stones(i + 3u);
  return Stone(a.xyz, a.w, b.x, b.y, b.z, b.w, c.xyz, c.w, d.xyz, d.w);
}
fn placed(v: Vertex) -> Placed { return stone_place(stone_of(v.uv), v.at, v.normal, state.year, true); }
fn place(v: Vertex) -> vec3f {
  let o = placed(v);
  return select(GONE, o.at, o.here);
}
fn faces(v: Vertex) -> vec3f { return placed(v).normal; }
fn surface(at: Point) -> Surface {
  let s = stone_of(at.uv);
  let age = max(state.year - s.set_, 0.0);
  var o = looks(s, at, age);
  o.made = stone_place(s, at.rest, at.normal, state.year, true).made;
  o.part = u32(at.uv.y + 0.5) + 1u;
  return o;
}`;
const OWN = `
fn looks(s: Stone, at: Point, age: f32) -> Surface {
  return stone_surface(at.rest, s.seed, at.uv.x, at.normal, age, vec3f(0.0, 0.0, 1.0), at.pixel, 0.0);
}`;
const PLAIN = `
fn looks(s: Stone, at: Point, age: f32) -> Surface {
  return built_surface(s.colour, s.made_of, at.rest, s.seed, at.normal, age, at.pixel);
}`;
