import { type Form, form, type Mesh, type Stay, yearOf } from '@hkp/contract';
import grain from '../earth/grain.wgsl?raw';
import builtCode from './built.wgsl?raw';
import { type Built, type Grade, ROW } from './yard.ts';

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
  let times: Changes | undefined;
  const at = (grade: Grade): Built => {
    const b = made.get(grade) ?? make(grade);
    made.set(grade, b);
    return b;
  };
  return form({
    ...{ id, about, unit: 'metre' },
    gives: { year: 'f32' },
    state: (now) => ({ year: yearOf(now.when) }),
    holds: (now) => {
      times ??= changesOf(at(2));
      return holdsAt(times, yearOf(now.when));
    },
    lists: { stones: { of: 'vec4f', count: at(2).parts * 4, make: () => at(2).rows } },
    parts: [
      {
        draw: 'solid',
        // the edges that a chisel takes off are some 7 mm wide
        shape: { make: (finest) => meshOf(at(finest < 0.01 ? 0 : 1)) },
        // a shadow needs no fine edges
        shadow: { make: () => meshOf(at(2)) },
        shader: [grain, builtCode, surface ?? '', surface ? OWN : PLAIN, PLACED].join('\n'),
      },
    ],
  });
};

/** When parts are on their way, each while with how short a step has to be for nobody to see it, and when they are not. */
interface Changes {
  /** The ends of all whiles in which something moves or is drawn, in order. */
  readonly at: readonly number[];
  /** How many things are under way from each of them on. */
  readonly busy: readonly number[];
}

const changesOf = ({ rows, parts }: Built): Changes => {
  const ends = new Map<number, number>();
  const count = (from: number, until: number): void => {
    ends.set(from, (ends.get(from) ?? 0) + 1);
    ends.set(until, (ends.get(until) ?? 0) - 1);
  };
  for (let i = 0; i < parts; i++) {
    const [set, gone, back, until] = rows.subarray(i * ROW + 4, i * ROW + 8) as unknown as number[];
    count(set! - SLOW, set!);
    if (back! < NEVER) count(back! - SLOW, back!);
    if (gone! < Math.min(back!, NEVER)) count(gone!, gone! + FALL);
    if (until! < NEVER) count(until!, until!);
  }
  const at = [...ends.keys()].sort((a, b) => a - b);
  let sum = 0;
  return { at, busy: at.map((t) => (sum += ends.get(t)!)) };
};

/** From the last change to the next. While there is work going on it is a few days, and at rest never longer than wear takes. */
const holdsAt = ({ at, busy }: Changes, year: number): readonly [from: number, until: number] => {
  let [low, high] = [-1, at.length];
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (at[mid]! <= year) low = mid;
    else high = mid;
  }
  const step = low >= 0 && busy[low]! > 0 ? SLOW / 8 : WEARS;
  const from = Math.floor(year / step) * step;
  return [Math.max(from, at[low] ?? from), Math.min(from + step, at[high] ?? from + step)];
};

/** The corners of all parts, in their places. `uv` has what the face shows and the number of the part. */
const meshOf = ({ corners, threes, rows, parts }: Built): Mesh => {
  const count = corners.length / 8;
  const at = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const part = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const own = corners[i * 8 + 7]!;
    for (let k = 0; k < 3; k++) at[i * 3 + k] = corners[i * 8 + k]! + rows[own * ROW + k]!;
    normal.set(corners.subarray(i * 8 + 3, i * 8 + 6), i * 3);
    uv.set(corners.subarray(i * 8 + 6, i * 8 + 8), i * 2);
    part[i] = own;
  }
  const stays = Array.from({ length: parts }, (_, i) => staysOf(rows.subarray(i * ROW, (i + 1) * ROW)));
  return { at, normal, uv, faces: threes, part, stays };
};

/** When a part stood in its place, and when it lay on the ground. This says in numbers what `stone_place` does. */
const staysOf = (row: Float32Array): Stay[] => {
  const [x, y, z, , set, gone, back, until] = row as unknown as readonly [
    ...[x: number, y: number, z: number, seed: number],
    ...[set: number, gone: number, back: number, until: number],
  ];
  const stays: Stay[] = [{ from: set - SLOW, until: Math.min(gone, back) }];
  const lies = Math.min(until, back);
  if (lies > gone) {
    const m = rolled(row[12]!, row[13]!, row[14]!);
    const moved = [0, 1, 2].flatMap((r) => {
      const [a, b, c] = [m[r * 3]!, m[r * 3 + 1]!, m[r * 3 + 2]!];
      return [a, b, c, row[8 + r]! - a * x - b * y - c * z];
    });
    stays.push({ from: gone, until: lies, moved });
  }
  if (back < NEVER) stays.push({ from: back - SLOW, until: Number.POSITIVE_INFINITY });
  return stays;
};
/** How long a stone is drawn for before it is there. `DRAWING` in `built.wgsl`. */
const SLOW = 0.09;
/** How long one takes to fall. `LOWER` in `built.wgsl`. */
const FALL = 0.012;
/** In so many years the wind takes less from a stone than anybody sees. */
const WEARS = 32;
const NEVER = 1e8;

/** Turned about x, then y, then z, row by row. `rolled` in `built.wgsl`. */
const rolled = (a: number, b: number, c: number): number[] => {
  const [ca, cb, cc] = [Math.cos(a), Math.cos(b), Math.cos(c)];
  const [sa, sb, sc] = [Math.sin(a), Math.sin(b), Math.sin(c)];
  return [
    ...[cc * cb, cc * sb * sa - sc * ca, cc * sb * ca + sc * sa],
    ...[sc * cb, sc * sb * sa + cc * ca, sc * sb * ca - cc * sa],
    ...[-sb, cb * sa, cb * ca],
  ];
};

const PLACED = `
fn stone_of(uv: vec2f) -> Stone {
  let i = u32(uv.y + 0.5) * 4u;
  let a = stones(i); let b = stones(i + 1u); let c = stones(i + 2u); let d = stones(i + 3u);
  return Stone(a.xyz, a.w, b.x, b.y, b.z, b.w, c.xyz, c.w, d.xyz, d.w);
}
fn placed(v: Vertex) -> Placed {
  let s = stone_of(v.uv);
  return stone_place(s, v.at - s.middle, v.normal, state.year, true);
}
fn place(v: Vertex) -> vec3f {
  let o = placed(v);
  return select(GONE, o.at, o.here);
}
fn faces(v: Vertex) -> vec3f { return placed(v).normal; }
fn surface(at: Point) -> Surface {
  let s = stone_of(at.uv);
  let age = max(state.year - s.set_, 0.0);
  var o = looks(s, at, age);
  o.made = stone_place(s, at.rest - s.middle, at.normal, state.year, true).made;
  o.part = u32(at.uv.y + 0.5) + 1u;
  return o;
}`;
const OWN = `
fn looks(s: Stone, at: Point, age: f32) -> Surface {
  return stone_surface(at.rest - s.middle, s.seed, at.uv.x, at.normal, age, vec3f(0.0, 0.0, 1.0), at.pixel, 0.0);
}`;
const PLAIN = `
fn looks(s: Stone, at: Point, age: f32) -> Surface {
  return built_surface(s.colour, s.made_of, at.rest - s.middle, s.seed, at.normal, age, at.pixel);
}`;
