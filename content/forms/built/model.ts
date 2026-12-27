import { type Built, finished, type Grade, type Life, OF, type Of, type P3, Yard } from './yard.ts';

/** A part of a model: a thing with a name of its own, such as `roof tile 12`. */
export interface Part {
  name: string;
  of: Of;
  /** Red, green and blue from 0 to 255, as on a screen. */
  colour: readonly [number, number, number];
  /** Metres. x is to the right, y is to the back and z is up, for a model that faces the viewer. */
  at: Float32Array;
  normal: Float32Array;
  faces: Uint32Array;
}

export interface Model {
  parts: Part[];
  /** What was in the file and is not used, in plain words. */
  left: string[];
}

type M4 = readonly number[];
const ONE: M4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const times = (a: M4, b: M4): M4 =>
  Array.from({ length: 16 }, (_, i) => {
    const [c, r] = [Math.floor(i / 4), i % 4];
    return (
      a[r]! * b[c * 4]! + a[4 + r]! * b[c * 4 + 1]! + a[8 + r]! * b[c * 4 + 2]! + a[12 + r]! * b[c * 4 + 3]!
    );
  });

const placed = (node: any): M4 => {
  if (node.matrix) return node.matrix;
  const [x, y, z, w] = node.rotation ?? [0, 0, 0, 1];
  const [a, b, c] = node.scale ?? [1, 1, 1];
  const [p, q, r] = node.translation ?? [0, 0, 0];
  return [
    (1 - 2 * (y * y + z * z)) * a,
    2 * (x * y + z * w) * a,
    2 * (x * z - y * w) * a,
    0,
    2 * (x * y - z * w) * b,
    (1 - 2 * (x * x + z * z)) * b,
    2 * (y * z + x * w) * b,
    0,
    2 * (x * z + y * w) * c,
    2 * (y * z - x * w) * c,
    (1 - 2 * (x * x + y * y)) * c,
    0,
    p,
    q,
    r,
    1,
  ];
};

const READS: Record<number, [size: number, read: (v: DataView, at: number) => number, most: number]> = {
  5120: [1, (v, i) => v.getInt8(i), 127],
  5121: [1, (v, i) => v.getUint8(i), 255],
  5122: [2, (v, i) => v.getInt16(i, true), 32767],
  5123: [2, (v, i) => v.getUint16(i, true), 65535],
  5125: [4, (v, i) => v.getUint32(i, true), 4294967295],
  5126: [4, (v, i) => v.getFloat32(i, true), 1],
};
const WIDE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** Which of the known kinds a material is, by a word in its name: `old wood` is wood. */
export const ofName = (name: string): Of | undefined => {
  const n = name.toLowerCase();
  const also: Record<string, Of> = {
    marble: 'stone',
    limestone: 'stone',
    rock: 'stone',
    brick: 'mudbrick',
    clay: 'mudbrick',
    timber: 'wood',
    stucco: 'plaster',
    terracotta: 'tile',
    bronze: 'metal',
    iron: 'metal',
    gold: 'metal',
    linen: 'cloth',
    wool: 'cloth',
    sail: 'cloth',
  };
  return OF.find((o) => n.includes(o)) ?? Object.entries(also).find(([k]) => n.includes(k))?.[1];
};

const onScreen = (v: number) => 255 * Math.max(0, Math.min(1, v)) ** (1 / 2.2);

/** Reads a `.glb` file, the common way to hand over a model. What it cannot use it says in plain words. */
export function model(file: ArrayBuffer): Model {
  const head = new DataView(file);
  if (file.byteLength < 20 || head.getUint32(0, true) !== 0x46546c67)
    throw new Error(
      'This is not a .glb file. In Blender, choose Export, glTF 2.0, and the format glTF Binary.',
    );
  const long = head.getUint32(12, true);
  const g = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 20, long)));
  const bytes = new DataView(file, 20 + long + 8);
  const packed = (g.extensionsRequired ?? []) as string[];
  if (packed.length > 0)
    throw new Error(`The model is packed with ${packed.join(' and ')}. Export it again without compression.`);
  const numbers = (which: number): Float64Array => {
    const a = g.accessors[which];
    const view = g.bufferViews[a.bufferView];
    const [size, read, most] = READS[a.componentType]!;
    const wide = WIDE[a.type]!;
    const step = view.byteStride ?? size * wide;
    const from = (view.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const out = new Float64Array(a.count * wide);
    for (let i = 0; i < a.count; i++)
      for (let k = 0; k < wide; k++) {
        const v = read(bytes, from + i * step + k * size);
        out[i * wide + k] = a.normalized ? Math.max(-1, v / most) : v;
      }
    return out;
  };
  const parts: Part[] = [];
  const left = new Set<string>();
  if (g.animations?.length)
    left.add('Its animations are left out. What changes with time is told in life.csv.');
  if (g.textures?.length)
    left.add('Its textures are left out. A part has one plain colour, and the look draws the rest.');
  const walk = (which: number, above: M4) => {
    const node = g.nodes[which];
    const m = times(above, placed(node));
    const mesh = node.mesh === undefined ? undefined : g.meshes[node.mesh];
    for (const [i, one] of (mesh?.primitives ?? []).entries()) {
      if ((one.mode ?? 4) !== 4) {
        left.add('Loose lines and points are left out. Only faces are used.');
        continue;
      }
      const name = `${node.name ?? mesh.name ?? `part ${parts.length}`}${mesh.primitives.length > 1 ? `.${i}` : ''}`;
      const p = numbers(one.attributes.POSITION);
      const n = one.attributes.NORMAL === undefined ? undefined : numbers(one.attributes.NORMAL);
      const count = p.length / 3;
      let faces = one.indices === undefined ? Uint32Array.from({ length: count }, (_, k) => k) : undefined;
      faces ??= Uint32Array.from(numbers(one.indices));
      const at = new Float32Array(count * 3);
      const normal = new Float32Array(count * 3);
      // a mirrored part has to be turned inside out again
      const flip =
        m[0]! * (m[5]! * m[10]! - m[6]! * m[9]!) -
          m[4]! * (m[1]! * m[10]! - m[2]! * m[9]!) +
          m[8]! * (m[1]! * m[6]! - m[2]! * m[5]!) <
        0;
      if (flip)
        for (let k = 0; k < faces.length; k += 3) [faces[k], faces[k + 1]] = [faces[k + 1]!, faces[k]!];
      const across = [0, 1, 2].map((c) => m[c * 4]! ** 2 + m[c * 4 + 1]! ** 2 + m[c * 4 + 2]! ** 2);
      for (let k = 0; k < count; k++) {
        const [x, y, z] = [p[k * 3]!, p[k * 3 + 1]!, p[k * 3 + 2]!];
        const row = (r: number) => m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!;
        // in the file y is up and the front looks along z. Here z is up
        at.set([row(0), -row(2), row(1)], k * 3);
        if (!n) continue;
        const [a, b, c] = [n[k * 3]! / across[0]!, n[k * 3 + 1]! / across[1]!, n[k * 3 + 2]! / across[2]!];
        const turn = (r: number) => m[r]! * a + m[4 + r]! * b + m[8 + r]! * c;
        const v = [turn(0), -turn(2), turn(1)];
        const l = Math.hypot(...v) || 1;
        normal.set([v[0]! / l, v[1]! / l, v[2]! / l], k * 3);
      }
      const material = one.material === undefined ? undefined : g.materials[one.material];
      const c = material?.pbrMetallicRoughness?.baseColorFactor ?? [0.6, 0.6, 0.6];
      const of = ofName(material?.name ?? '');
      if (!of)
        left.add(
          `The material "${material?.name ?? 'without a name'}" does not say what it is made of, so it is taken for stone. Put one of these words in its name: ${OF.join(', ')}.`,
        );
      const part: Part = {
        name,
        of: of ?? 'stone',
        colour: [onScreen(c[0]), onScreen(c[1]), onScreen(c[2])],
        at,
        normal,
        faces,
      };
      parts.push(n ? part : faceted(part));
    }
    for (const c of node.children ?? []) walk(c, m);
  };
  for (const n of g.scenes?.[g.scene ?? 0]?.nodes ?? []) walk(n, ONE);
  return { parts, left: [...left] };
}

/** A part whose faces are all flat, for a model that does not say which way they look. */
function faceted(p: Part): Part {
  const at = new Float32Array(p.faces.length * 3);
  const normal = new Float32Array(p.faces.length * 3);
  for (let i = 0; i < p.faces.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => {
      const j = p.faces[i + k]! * 3;
      return [p.at[j]!, p.at[j + 1]!, p.at[j + 2]!] as P3;
    }) as [P3, P3, P3];
    const [u, v] = [b.map((x, k) => x - a[k]!), c.map((x, k) => x - a[k]!)] as [number[], number[]];
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const l = Math.hypot(...n) || 1;
    for (const [k, q] of [a, b, c].entries()) {
      at.set(q, (i + k) * 3);
      normal.set([n[0]! / l, n[1]! / l, n[2]! / l], (i + k) * 3);
    }
  }
  return { ...p, at, normal, faces: Uint32Array.from({ length: p.faces.length }, (_, k) => k) };
}

/** How wide a bump may be, in metres, before each grade has to keep it. */
export const KEEPS: Record<Grade, number> = { 0: 0, 1: 0.03, 2: 0.14 };

/** The same part with less in it: corners that lie closer together than `wide` and look the same way become one. */
export function coarser(p: Part, wide: number): Part {
  if (wide <= 0) return p;
  const seen = new Map<string, number>();
  const to = new Uint32Array(p.at.length / 3);
  const sums: number[][] = [];
  const low = [0, 1, 2].map((k) => {
    let least = Number.POSITIVE_INFINITY;
    for (let i = k; i < p.at.length; i += 3) least = Math.min(least, p.at[i]!);
    return least;
  });
  for (let i = 0; i < to.length; i++) {
    const cell = [0, 1, 2].map((k) => Math.round((p.at[i * 3 + k]! - low[k]!) / wide));
    const facing = [0, 1, 2].map((k) => Math.round(p.normal[i * 3 + k]! * 1.4));
    const key = [...cell, ...facing].join();
    let j = seen.get(key);
    if (j === undefined) {
      j = sums.push([0, 0, 0, 0, 0, 0, 0]) - 1;
      seen.set(key, j);
    }
    const s = sums[j]!;
    for (let k = 0; k < 3; k++) {
      s[k]! += p.at[i * 3 + k]!;
      s[3 + k]! += p.normal[i * 3 + k]!;
    }
    s[6]!++;
    to[i] = j;
  }
  const faces: number[] = [];
  const same = (a: number, b: number) =>
    [0, 1, 2].every((k) => Math.abs(sums[a]![k]! / sums[a]![6]! - sums[b]![k]! / sums[b]![6]!) < 1e-6);
  for (let i = 0; i < p.faces.length; i += 3) {
    const [a, b, c] = [to[p.faces[i]!]!, to[p.faces[i + 1]!]!, to[p.faces[i + 2]!]!];
    if (a !== b && b !== c && c !== a && !same(a, b) && !same(b, c) && !same(c, a)) faces.push(a, b, c);
  }
  if (faces.length === 0) return p;
  return {
    ...p,
    at: Float32Array.from(sums.flatMap((s) => [s[0]! / s[6]!, s[1]! / s[6]!, s[2]! / s[6]!])),
    normal: Float32Array.from(
      sums.flatMap((s) => {
        const l = Math.hypot(s[3]!, s[4]!, s[5]!) || 1;
        return [s[3]! / l, s[4]! / l, s[5]! / l];
      }),
    ),
    faces: Uint32Array.from(faces),
  };
}

/** Puts the parts of a model together with their lives, in one grade of fineness. */
export function build(m: Model, lifeOf: (name: string) => Life, grade: Grade = 0): Built {
  const yard = new Yard(grade);
  for (const whole of m.parts) {
    const p = coarser(whole, KEEPS[grade]);
    const [low, high] = [
      [1e9, 1e9, 1e9],
      [-1e9, -1e9, -1e9],
    ] as [number[], number[]];
    for (let i = 0; i < whole.at.length; i++) {
      low[i % 3] = Math.min(low[i % 3]!, whole.at[i]!);
      high[i % 3] = Math.max(high[i % 3]!, whole.at[i]!);
    }
    yard.begin([0, 1, 2].map((k) => (low[k]! + high[k]!) / 2) as unknown as P3, lifeOf(whole.name), {
      colour: whole.colour,
      of: whole.of,
    });
    const first = yard.corners.length / 8;
    for (let i = 0; i < p.at.length; i += 3)
      yard.corner([p.at[i]!, p.at[i + 1]!, p.at[i + 2]!], [p.normal[i]!, p.normal[i + 1]!, p.normal[i + 2]!]);
    for (let i = 0; i < p.faces.length; i += 3)
      yard.face(first + p.faces[i]!, first + p.faces[i + 1]!, first + p.faces[i + 2]!);
  }
  return finished(yard);
}
