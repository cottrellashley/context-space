/** Shapes, made into rows of numbers for the graphics chip. */
import { type Form, type Mesh, type Part, readMesh, type Shape } from '@hkp/contract';

/** What a shape is on the chip. What it does not have is read as zeros. */
export interface ShapeOnChip {
  readonly at?: GPUBuffer;
  readonly normal?: GPUBuffer;
  readonly uv?: GPUBuffer;
  readonly colour?: GPUBuffer;
  readonly index?: GPUBuffer;
  /** Whether the numbers of its corners are too large for 16 bits. */
  readonly wide?: boolean;
  /** How many corners are drawn. */
  readonly count: number;
  readonly layout: GPUVertexBufferLayout[];
  readonly bytes: number;
  destroy(): void;
}

/** A ball of radius 1. `steps` from pole to pole, and twice as many round. */
export const ball = (steps: number): Mesh => {
  const [n, m] = [Math.max(2, steps), Math.max(3, steps * 2)];
  const at: number[] = [];
  const uv: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= m; i++) {
      const [a, b] = [(i / m) * 2 * Math.PI, (j / n) * Math.PI];
      at.push(Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b));
      uv.push(i / m, j / n);
      if (i === m || j === n) continue;
      const k = j * (m + 1) + i;
      if (j > 0) faces.push(k, k + m + 1, k + 1);
      if (j < n - 1) faces.push(k + 1, k + m + 1, k + m + 2);
    }
  const p = Float32Array.from(at);
  return { at: p, normal: p, uv: Float32Array.from(uv), faces: Uint32Array.from(faces) };
};

/** A sheet from 0 to 1 in x and y, that looks up. */
export const sheet = (across: number, along: number): Mesh => {
  const at: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const faces: number[] = [];
  for (let j = 0; j <= along; j++)
    for (let i = 0; i <= across; i++) {
      at.push(i / across, j / along, 0);
      normal.push(0, 0, 1);
      uv.push(i / across, j / along);
      if (i === across || j === along) continue;
      const k = j * (across + 1) + i;
      faces.push(k, k + 1, k + across + 2, k, k + across + 2, k + across + 1);
    }
  return {
    ...{ at: Float32Array.from(at), normal: Float32Array.from(normal), uv: Float32Array.from(uv) },
    faces: Uint32Array.from(faces),
  };
};

/** Fetches a file that belongs to a form. */
export type Files = (name: string) => Promise<ArrayBuffer>;

/** What the build has made for a form: which file stands in for which shape and list. */
export interface Made {
  readonly parts: readonly { readonly shape?: string; readonly shadow?: string }[];
  readonly lists: Readonly<{ [name: string]: string }>;
}

/** The same form, with what was made beforehand in place of what it would make itself. */
export const withMade = (form: Form, made: Made): Form => ({
  ...form,
  parts: form.parts.map((part, i) => {
    const { shape, shadow } = made.parts[i] ?? {};
    return {
      ...part,
      ...(shape && { shape: { mesh: { file: shape } } }),
      ...(shadow && { shadow: { mesh: { file: shadow } } }),
    } as Part;
  }),
  ...(form.lists && {
    lists: Object.fromEntries(
      Object.entries(form.lists).map(([name, list]) => {
        const file = made.lists[name];
        return [name, file ? { of: list.of, count: list.count, file } : list];
      }),
    ),
  }),
});

/** Rows of numbers, one for each corner. */
interface Corners {
  readonly at: Float32Array;
  /** Four for each corner. */
  readonly normal?: Int8Array | Int16Array;
  readonly uv?: Float32Array;
  readonly colour?: Uint8Array;
  readonly index: Uint16Array | Uint32Array;
}

const inRows = ({ at, normal, uv, colour, faces }: Mesh): Corners => ({
  ...{ at, index: at.length / 3 <= 0xffff ? Uint16Array.from(faces) : faces },
  ...(normal && { normal: tight(normal) }),
  ...(uv && { uv }),
  ...(colour && { colour }),
});

/** The corners and faces of a shape. `finest` is how many metres the finest dot is wide. */
const cornersOf = async (
  shape: Shape,
  finest: number,
  files: Files,
): Promise<Corners | { corners: number }> => {
  if ('ball' in shape) return inRows(ball(shape.ball));
  if ('sheet' in shape) return inRows(sheet(...shape.sheet));
  if ('make' in shape) return inRows(shape.make(finest));
  if ('corners' in shape) return shape;
  if ('mesh' in shape && 'file' in shape.mesh) return readMesh(await files(shape.mesh.file)).grades[0]!;
  throw new Error(`The engine cannot draw this shape yet: ${Object.keys(shape)[0]}.`);
};

export const shapeOnChip = async (
  device: GPUDevice,
  shape: Shape,
  finest: number,
  files: Files,
): Promise<ShapeOnChip> => {
  const rows = await cornersOf(shape, finest, files);
  if ('corners' in rows && !('at' in rows)) {
    return { count: rows.corners, bytes: 0, layout: layoutOf({}), destroy: () => undefined };
  }
  const all: GPUBuffer[] = [];
  const put = (row: ArrayBufferView, usage: number): GPUBuffer => {
    const buffer = device.createBuffer({
      ...{
        size: Math.ceil(row.byteLength / 4) * 4,
        usage: usage | GPUBufferUsage.COPY_DST,
        mappedAtCreation: true,
      },
    });
    new Uint8Array(buffer.getMappedRange()).set(new Uint8Array(row.buffer, row.byteOffset, row.byteLength));
    buffer.unmap();
    all.push(buffer);
    return buffer;
  };
  const { at, normal, uv, colour, index } = rows as Corners;
  const { VERTEX, INDEX } = GPUBufferUsage;
  return {
    at: put(at, VERTEX),
    ...(normal && { normal: put(normal, VERTEX) }),
    ...(uv && { uv: put(uv, VERTEX) }),
    ...(colour && { colour: put(colour, VERTEX) }),
    index: put(index, INDEX),
    ...{ count: index.length, wide: index instanceof Uint32Array, layout: layoutOf(rows as Corners) },
    bytes: all.reduce((sum, b) => sum + b.size, 0),
    destroy: () => {
      for (const b of all) b.destroy();
    },
  };
};

/** How the corners of a shape lie in its buffers. What it does not have is the same zeros for every corner. */
const layoutOf = ({ at, normal, uv, colour }: Partial<Corners>): GPUVertexBufferLayout[] => {
  const small = normal instanceof Int8Array;
  return (
    [
      ['float32x3', 12, at],
      [small ? 'snorm8x4' : 'snorm16x4', small ? 4 : 8, normal],
      ['float32x2', 8, uv],
      ['unorm8x4', 4, colour],
    ] as const
  ).map(([format, arrayStride, there], shaderLocation) => ({
    arrayStride: there ? arrayStride : 0,
    attributes: [{ format, offset: 0, shaderLocation }],
  }));
};

/** Directions in numbers of 16 bits, four to a corner. */
const tight = (normal: Float32Array): Int16Array => {
  const out = new Int16Array((normal.length / 3) * 4);
  for (let i = 0; i < normal.length / 3; i++)
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(normal[i * 3 + k]! * 32_767);
  return out;
};
