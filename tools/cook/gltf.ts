/**
 * Reads models in glTF: a `.glb`, or a `.gltf` with the files beside it.
 *
 * It is written here and not taken from a package. All that is wanted is the triangles of the model at rest. A package
 * such as @gltf-transform/core reads the file, but the rest would still have to be written: placing each part, bending
 * skins, and turning strips into triangles. The reading itself is the short part of this file.
 *
 * What it reads, beside the core of glTF: copies (EXT_mesh_gpu_instancing), small numbers (KHR_mesh_quantization),
 * pictures that are moved about (KHR_texture_transform), hidden parts (KHR_node_visibility) and the packing of
 * meshoptimizer. It does not read the packing of Draco, and says so.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import { type Model, type Piece, severalPictures } from './model.ts';

export const readGltf = async (path: string): Promise<Model> => {
  await MeshoptDecoder.ready;
  const { gltf, buffers } = open(path);
  const numbers = reader(gltf, buffers);
  const nodes = gltf.nodes ?? [];
  const pieces: Piece[] = [];
  const notes = new Set<string>();
  const pictures = new Set<number>();

  // where each node stands: its own place, inside the place of the node above it
  const above = new Map<number, number>();
  nodes.forEach((node, i) => {
    for (const child of node.children ?? []) above.set(child, i);
  });
  const known = new Map<number, Matrix>();
  const placeOf = (i: number): Matrix => {
    const found = known.get(i);
    if (found) return found;
    const parent = above.get(i);
    const own = matrixOf(nodes[i]!);
    const place = parent === undefined ? own : times(placeOf(parent), own);
    known.set(i, place);
    return place;
  };

  /** The matrix that carries each corner of a skin to where its bones hold it. */
  const bending = (skin: Skin, given: Attributes): ((corner: number) => Matrix) => {
    const back = skin.inverseBindMatrices === undefined ? undefined : numbers(skin.inverseBindMatrices);
    const bones = skin.joints.map((joint, k) =>
      back ? times(placeOf(joint), [...back.subarray(k * 16, k * 16 + 16)]) : placeOf(joint),
    );
    const sets: [joints: Float64Array, weights: Float64Array][] = [];
    for (let k = 0; given[`JOINTS_${k}`] !== undefined && given[`WEIGHTS_${k}`] !== undefined; k++) {
      sets.push([numbers(given[`JOINTS_${k}`]!), numbers(given[`WEIGHTS_${k}`]!)]);
    }
    return (corner) => {
      const sum = new Array<number>(16).fill(0);
      let all = 0;
      for (const [joints, weights] of sets) {
        for (let k = corner * 4; k < corner * 4 + 4; k++) {
          const [weight, bone] = [weights[k]!, bones[joints[k]!]];
          if (!weight || !bone) continue;
          all += weight;
          for (let m = 0; m < 16; m++) sum[m]! += weight * bone[m]!;
        }
      }
      return all ? sum.map((v) => v / all) : (bones[0] ?? WHERE_IT_IS);
    };
  };

  const add = (node: Node, primitive: Primitive, mesh: Mesh, places: readonly Matrix[]): void => {
    const given = primitive.attributes;
    if (primitive.extensions?.KHR_draco_mesh_compression) {
      throw new Error(
        'This model is packed with Draco, which cannot be read here. "npx @gltf-transform/cli copy in.glb out.glb" unpacks it.',
      );
    }
    if (given.POSITION === undefined) return;
    if ((primitive.mode ?? 4) < 4) {
      notes.add('Its points and lines were left out. Only faces are kept.');
      return;
    }

    const weights = node.weights ?? mesh.weights ?? [];
    /** The numbers of a corner, with what its morphs add to them. */
    const morphed = (name: string): Float64Array | undefined => {
      if (given[name] === undefined) return undefined;
      const sum = numbers(given[name]).slice();
      primitive.targets?.forEach((target, k) => {
        const [weight, moves] = [weights[k] ?? 0, target[name]];
        if (!weight || moves === undefined) return;
        numbers(moves).forEach((v, i) => {
          sum[i]! += v * weight;
        });
      });
      return sum;
    };
    const at = morphed('POSITION')!;
    const normal = morphed('NORMAL');
    const count = at.length / 3;
    const order = primitive.indices === undefined ? undefined : numbers(primitive.indices);
    const faces = triangles(primitive.mode ?? 4, order ?? Float64Array.from({ length: count }, (_, i) => i));

    const material = primitive.material === undefined ? undefined : gltf.materials?.[primitive.material];
    const picture = material?.pbrMetallicRoughness?.baseColorTexture;
    if (picture) pictures.add(picture.index);
    const colour = colourOf(
      material,
      given.COLOR_0 === undefined ? undefined : numbers(given.COLOR_0),
      count,
    );
    const uv = uvOf(picture, given, numbers);

    const skin = node.skin === undefined ? undefined : gltf.skins?.[node.skin];
    const bend = skin && bending(skin, given);
    for (const place of places) {
      pieces.push({
        ...put(at, normal, bend ?? (() => place)),
        // a place that mirrors would turn the front of every face to the back
        faces: turned(place).larger < 0 ? backwards(faces) : faces,
        ...(uv && { uv }),
        ...(colour && { colour }),
      });
    }
  };

  const show = (i: number): void => {
    const node = nodes[i]!;
    if (node.extensions?.KHR_node_visibility?.visible === false) return;
    const mesh = node.mesh === undefined ? undefined : gltf.meshes?.[node.mesh];
    if (mesh) {
      const copies = node.extensions?.EXT_mesh_gpu_instancing?.attributes;
      const skin = node.skin === undefined ? undefined : gltf.skins?.[node.skin];
      // the bones alone say where a skin is, and the uppermost one whether it is mirrored
      const places = skin
        ? [placeOf(skin.skeleton ?? skin.joints[0]!)]
        : copies
          ? copiesOf(copies, numbers).map((copy) => times(placeOf(i), copy))
          : [placeOf(i)];
      for (const primitive of mesh.primitives) add(node, primitive, mesh, places);
    }
    for (const child of node.children ?? []) show(child);
  };
  const scene = gltf.scenes?.[gltf.scene ?? 0]?.nodes;
  for (const i of scene ?? nodes.map((_, i) => i).filter((i) => !above.has(i))) show(i);

  if (gltf.animations?.length) notes.add('Its movement was left out. The model is as it stands at rest.');
  if (pictures.size > 1) notes.add(severalPictures(pictures.size));
  return { pieces, notes: [...notes] };
};

// ---- the file

interface Gltf {
  readonly scene?: number;
  readonly scenes?: readonly { readonly nodes?: readonly number[] }[];
  readonly nodes?: readonly Node[];
  readonly meshes?: readonly Mesh[];
  readonly skins?: readonly Skin[];
  readonly materials?: readonly Material[];
  readonly accessors?: readonly Accessor[];
  readonly bufferViews?: readonly BufferView[];
  readonly buffers?: readonly { readonly uri?: string }[];
  readonly animations?: readonly unknown[];
}

interface Node {
  readonly children?: readonly number[];
  readonly matrix?: readonly number[];
  readonly translation?: readonly number[];
  readonly rotation?: readonly number[];
  readonly scale?: readonly number[];
  readonly mesh?: number;
  readonly skin?: number;
  readonly weights?: readonly number[];
  readonly extensions?: {
    readonly EXT_mesh_gpu_instancing?: { readonly attributes: Attributes };
    readonly KHR_node_visibility?: { readonly visible?: boolean };
  };
}

interface Mesh {
  readonly primitives: readonly Primitive[];
  readonly weights?: readonly number[];
}

/** Names such as POSITION, and the number of the accessor that has it. */
type Attributes = Readonly<Record<string, number | undefined>>;

interface Primitive {
  readonly attributes: Attributes;
  readonly indices?: number;
  readonly material?: number;
  readonly mode?: number;
  readonly targets?: readonly Attributes[];
  readonly extensions?: { readonly KHR_draco_mesh_compression?: unknown };
}

interface Skin {
  readonly joints: readonly number[];
  readonly skeleton?: number;
  readonly inverseBindMatrices?: number;
}

interface Material {
  readonly alphaMode?: string;
  readonly pbrMetallicRoughness?: {
    readonly baseColorFactor?: readonly number[];
    readonly baseColorTexture?: Texture;
  };
}

interface Texture {
  readonly index: number;
  readonly texCoord?: number;
  readonly extensions?: {
    readonly KHR_texture_transform?: {
      readonly offset?: readonly number[];
      readonly rotation?: number;
      readonly scale?: readonly number[];
      readonly texCoord?: number;
    };
  };
}

interface Accessor {
  readonly bufferView?: number;
  readonly byteOffset?: number;
  readonly componentType: number;
  readonly normalized?: boolean;
  readonly count: number;
  readonly type: string;
  /** Only some of the numbers, which take the place of those in the view, or of zeros. */
  readonly sparse?: {
    readonly count: number;
    readonly indices: {
      readonly bufferView: number;
      readonly byteOffset?: number;
      readonly componentType: number;
    };
    readonly values: { readonly bufferView: number; readonly byteOffset?: number };
  };
}

interface BufferView {
  readonly buffer: number;
  readonly byteOffset?: number;
  readonly byteLength: number;
  readonly byteStride?: number;
  readonly extensions?: {
    readonly KHR_meshopt_compression?: Packed;
    readonly EXT_meshopt_compression?: Packed;
  };
}

/** Bytes that meshoptimizer has packed. */
interface Packed {
  readonly buffer: number;
  readonly byteOffset?: number;
  readonly byteLength: number;
  readonly byteStride: number;
  readonly count: number;
  readonly mode: string;
  readonly filter?: string;
}

const GLB = 0x46_54_6c_67;
const JSON_PART = 0x4e_4f_53_4a;

/** The JSON of a file, and the bytes it speaks of. */
const open = (path: string): { gltf: Gltf; buffers: readonly Uint8Array[] } => {
  const file = readFileSync(path);
  let [text, own] = [file, new Uint8Array()];
  if (file.length >= 12 && file.readUInt32LE(0) === GLB) {
    if (file.readUInt32LE(4) !== 2)
      throw new Error('This is glTF of another version. Only version 2 is read.');
    for (let at = 12; at + 8 <= file.length; ) {
      const part = file.subarray(at + 8, at + 8 + file.readUInt32LE(at));
      if (file.readUInt32LE(at + 4) === JSON_PART) text = part;
      else own = part;
      at += 8 + part.length;
    }
  }
  const gltf = JSON.parse(text.toString('utf8')) as Gltf;
  const buffers = (gltf.buffers ?? []).map(({ uri }) => {
    if (uri === undefined) return own;
    if (uri.startsWith('data:')) return Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
    return readFileSync(join(dirname(path), decodeURIComponent(uri)));
  });
  return { gltf, buffers };
};

/** How many numbers each type has. */
const PARTS: Readonly<Record<string, number>> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

/** How long each kind of number is in bytes, which whole number stands for 1, and how to read it. */
const KINDS: Readonly<
  Record<number, readonly [bytes: number, one: number, read: (from: DataView, at: number) => number]>
> = {
  5120: [1, 127, (from, at) => from.getInt8(at)],
  5121: [1, 255, (from, at) => from.getUint8(at)],
  5122: [2, 32_767, (from, at) => from.getInt16(at, true)],
  5123: [2, 65_535, (from, at) => from.getUint16(at, true)],
  5125: [4, 4_294_967_295, (from, at) => from.getUint32(at, true)],
  5126: [4, 1, (from, at) => from.getFloat32(at, true)],
};

type Numbers = (accessor: number) => Float64Array;

/** Gives the numbers of an accessor, however they are packed. Nobody may write into them, because they are kept. */
const reader = (gltf: Gltf, buffers: readonly Uint8Array[]): Numbers => {
  const views = new Map<number, DataView>();
  const viewOf = (i: number): DataView => {
    const found = views.get(i);
    if (found) return found;
    const view = gltf.bufferViews![i]!;
    const packed = view.extensions?.KHR_meshopt_compression ?? view.extensions?.EXT_meshopt_compression;
    const { buffer, byteOffset = 0, byteLength } = packed ?? view;
    let bytes = buffers[buffer]!.subarray(byteOffset, byteOffset + byteLength);
    if (packed) {
      const { count, byteStride, mode, filter } = packed;
      const open = new Uint8Array(count * byteStride);
      MeshoptDecoder.decodeGltfBuffer(open, count, byteStride, bytes, mode, filter);
      bytes = open;
    }
    const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    views.set(i, data);
    return data;
  };

  const known = new Map<number, Float64Array>();
  return (i) => {
    const found = known.get(i);
    if (found) return found;
    const accessor = gltf.accessors![i]!;
    const [bytes, one, read] = KINDS[accessor.componentType]!;
    const parts = PARTS[accessor.type]!;
    const out = new Float64Array(accessor.count * parts);
    if (accessor.bufferView !== undefined) {
      const from = viewOf(accessor.bufferView);
      const step = gltf.bufferViews![accessor.bufferView]!.byteStride ?? bytes * parts;
      for (let k = 0; k < out.length; k++) {
        const part = k % parts;
        out[k] = read(from, (accessor.byteOffset ?? 0) + ((k - part) / parts) * step + part * bytes);
      }
    }
    if (accessor.sparse) {
      const { count, indices, values } = accessor.sparse;
      const [where, what] = [viewOf(indices.bufferView), viewOf(values.bufferView)];
      const [wide, , readWhere] = KINDS[indices.componentType]!;
      for (let k = 0; k < count * parts; k++) {
        const part = k % parts;
        const place = readWhere(where, (indices.byteOffset ?? 0) + ((k - part) / parts) * wide);
        out[place * parts + part] = read(what, (values.byteOffset ?? 0) + k * bytes);
      }
    }
    const told = accessor.normalized ? out.map((v) => Math.max(-1, v / one)) : out;
    known.set(i, told);
    return told;
  };
};

// ---- its faces and corners

/** Three corners for each triangle, from a list, a strip or a fan. */
const triangles = (mode: number, order: Float64Array): Uint32Array => {
  if (mode === 4) return Uint32Array.from(order.subarray(0, order.length - (order.length % 3)));
  const faces = new Uint32Array(Math.max(0, order.length - 2) * 3);
  for (let i = 0; i + 2 < order.length; i++) {
    const [a, b, c] = mode === 5 ? [i, i + 1 + (i % 2), i + 2 - (i % 2)] : [i + 1, i + 2, 0];
    faces.set([order[a]!, order[b]!, order[c]!], i * 3);
  }
  return faces;
};

/** The same triangles with their corners the other way round. */
const backwards = (faces: Uint32Array): Uint32Array => {
  const out = faces.slice();
  for (let i = 0; i < out.length; i += 3) [out[i + 1], out[i + 2]] = [faces[i + 2]!, faces[i + 1]!];
  return out;
};

/** Positions and normals, each carried to its place. */
const put = (
  at: Float64Array,
  normal: Float64Array | undefined,
  place: (corner: number) => Matrix,
): Pick<Piece, 'at' | 'normal'> => {
  const [where, facing] = [new Float64Array(at.length), normal && new Float32Array(at.length)];
  let last: Matrix | undefined;
  let turn: Matrix = WHERE_IT_IS;
  for (let i = 0; i < at.length; i += 3) {
    const m = place(i / 3);
    const [x, y, z] = [at[i]!, at[i + 1]!, at[i + 2]!];
    for (let k = 0; k < 3; k++) where[i + k] = m[k]! * x + m[k + 4]! * y + m[k + 8]! * z + m[k + 12]!;
    if (!normal || !facing) continue;
    if (m !== last) [last, turn] = [m, turned(m).turn];
    const n = [0, 1, 2].map(
      (k) => turn[k]! * normal[i]! + turn[k + 4]! * normal[i + 1]! + turn[k + 8]! * normal[i + 2]!,
    );
    // one that points nowhere stays 0, and a new one is made for it later
    const long = Math.hypot(...n) || 1;
    for (let k = 0; k < 3; k++) facing[i + k] = n[k]! / long;
  }
  return { at: where, ...(facing && { normal: facing }) };
};

/** The colour of each corner: that of the corner times that of the material. Nothing if all of it is plain white. */
const colourOf = (
  material: Material | undefined,
  own: Float64Array | undefined,
  count: number,
): Float32Array | undefined => {
  const flat = material?.pbrMetallicRoughness?.baseColorFactor ?? [1, 1, 1, 1];
  if (!own && flat.every((v) => v === 1)) return undefined;
  const parts = own ? own.length / count : 0;
  // glTF says that how clear a thing is counts only for materials that ask for it
  const clear = material?.alphaMode === 'BLEND' || material?.alphaMode === 'MASK';
  return Float32Array.from({ length: count * 4 }, (_, i) => {
    const part = i % 4;
    if (part === 3 && !clear) return 1;
    return flat[part]! * (own && part < parts ? own[((i - part) / 4) * parts + part]! : 1);
  });
};

/** Where in its picture each corner is. If the material moves the picture about, that is worked in. */
const uvOf = (
  texture: Texture | undefined,
  given: Attributes,
  numbers: Numbers,
): Float32Array | undefined => {
  const moved = texture?.extensions?.KHR_texture_transform;
  const which = given[`TEXCOORD_${moved?.texCoord ?? texture?.texCoord ?? 0}`];
  if (which === undefined) return undefined;
  const uv = Float32Array.from(numbers(which));
  if (!moved) return uv;
  const [[du = 0, dv = 0], [su = 1, sv = 1]] = [moved.offset ?? [], moved.scale ?? []];
  const [cos, sin] = [Math.cos(moved.rotation ?? 0), Math.sin(moved.rotation ?? 0)];
  // The rules of glTF turn it the other way in their example. Their test model and the viewers turn it this way.
  for (let i = 0; i < uv.length; i += 2) {
    const [u, v] = [uv[i]! * su, uv[i + 1]! * sv];
    uv[i] = cos * u + sin * v + du;
    uv[i + 1] = cos * v - sin * u + dv;
  }
  return uv;
};

// ---- places

/** Sixteen numbers, one column after another, as glTF has them. */
type Matrix = readonly number[];

const WHERE_IT_IS: Matrix = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

const times = (a: Matrix, b: Matrix): Matrix =>
  WHERE_IT_IS.map((_, i) => {
    const row = i % 4;
    const [x, y, z, w] = b.slice(i - row, i - row + 4);
    return a[row]! * x! + a[row + 4]! * y! + a[row + 8]! * z! + a[row + 12]! * w!;
  });

const matrixOf = (node: Node): Matrix =>
  node.matrix ?? fromParts(node.translation, node.rotation, node.scale);

/** Stretched first, then turned, then moved. */
const fromParts = (
  [tx = 0, ty = 0, tz = 0]: readonly number[] = [],
  [x = 0, y = 0, z = 0, w = 1]: readonly number[] = [],
  [sx = 1, sy = 1, sz = 1]: readonly number[] = [],
): Matrix => [
  (1 - 2 * (y * y + z * z)) * sx,
  2 * (x * y + z * w) * sx,
  2 * (x * z - y * w) * sx,
  0,
  2 * (x * y - z * w) * sy,
  (1 - 2 * (x * x + z * z)) * sy,
  2 * (y * z + x * w) * sy,
  0,
  2 * (x * z + y * w) * sz,
  2 * (y * z - x * w) * sz,
  (1 - 2 * (x * x + y * y)) * sz,
  0,
  tx,
  ty,
  tz,
  1,
];

const copiesOf = (attributes: Attributes, numbers: Numbers): readonly Matrix[] => {
  const [moves, turns, sizes] = ['TRANSLATION', 'ROTATION', 'SCALE'].map((name) =>
    attributes[name] === undefined ? undefined : numbers(attributes[name]),
  );
  const count = (moves?.length ?? sizes?.length ?? 0) / 3 || (turns?.length ?? 0) / 4;
  return Array.from({ length: count }, (_, i) =>
    fromParts(
      moves && [...moves.subarray(i * 3, i * 3 + 3)],
      turns && [...turns.subarray(i * 4, i * 4 + 4)],
      sizes && [...sizes.subarray(i * 3, i * 3 + 3)],
    ),
  );
};

/**
 * What a matrix does to a normal, which has to stay square to its face even where the face is stretched. And how many
 * times larger it makes things, which is less than 0 if it mirrors them.
 */
const turned = (m: Matrix): { readonly turn: Matrix; readonly larger: number } => {
  const [x, y, z] = [m.slice(0, 3), m.slice(4, 7), m.slice(8, 11)];
  const square = [cross(y, z), cross(z, x), cross(x, y)];
  const larger = x[0]! * square[0]![0]! + x[1]! * square[0]![1]! + x[2]! * square[0]![2]!;
  const way = larger < 0 ? -1 : 1;
  return { turn: [...square.flatMap((v) => [...v.map((n) => n * way), 0]), 0, 0, 0, 1], larger };
};

const cross = (a: readonly number[], b: readonly number[]): readonly number[] => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];
