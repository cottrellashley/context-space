/** Shapes, made into rows of numbers for the graphics chip. */
import type { Mesh, Shape } from '@hkp/contract';

/** What a shape is on the chip. What it does not have is read as zeros. */
export interface ShapeOnChip {
  readonly at?: GPUBuffer;
  readonly normal?: GPUBuffer;
  readonly uv?: GPUBuffer;
  readonly colour?: GPUBuffer;
  readonly index?: GPUBuffer;
  /** How many corners are drawn. */
  readonly count: number;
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

/** The corners and faces of a shape that is not kept in a file. */
export const meshOf = (shape: Shape): Mesh | { readonly corners: number } => {
  if ('ball' in shape) return ball(shape.ball);
  if ('sheet' in shape) return sheet(...shape.sheet);
  if ('make' in shape) return shape.make();
  if ('corners' in shape) return shape;
  throw new Error(`The engine cannot draw this shape yet: ${Object.keys(shape)[0]}.`);
};

export const shapeOnChip = (device: GPUDevice, mesh: Mesh | { readonly corners: number }): ShapeOnChip => {
  if ('corners' in mesh) return { count: mesh.corners, bytes: 0, destroy: () => undefined };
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
  const corners = mesh.at.length / 3;
  const small = corners <= 0xffff ? Uint16Array.from(mesh.faces) : mesh.faces;
  const { VERTEX, INDEX } = GPUBufferUsage;
  const out = {
    at: put(mesh.at, VERTEX),
    ...(mesh.normal && { normal: put(tight(mesh.normal), VERTEX) }),
    ...(mesh.uv && { uv: put(mesh.uv, VERTEX) }),
    ...(mesh.colour && { colour: put(mesh.colour, VERTEX) }),
    index: put(small, INDEX),
  };
  return {
    ...{ ...out, count: mesh.faces.length, bytes: all.reduce((sum, b) => sum + b.size, 0) },
    destroy: () => {
      for (const b of all) b.destroy();
    },
  };
};

/** Directions in numbers of 16 bits, four to a corner. */
const tight = (normal: Float32Array): Int16Array => {
  const out = new Int16Array((normal.length / 3) * 4);
  for (let i = 0; i < normal.length / 3; i++)
    for (let k = 0; k < 3; k++) out[i * 4 + k] = Math.round(normal[i * 3 + k]! * 32_767);
  return out;
};

export const indexFormat = (shape: ShapeOnChip): GPUIndexFormat =>
  shape.index && shape.index.size / 4 >= shape.count ? 'uint32' : 'uint16';
