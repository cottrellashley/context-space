import type { Form, List, Now, Solid, State, Record as Thing } from '@hkp/contract';
import { indexFormat, meshOf, type ShapeOnChip, shapeOnChip } from './shape.ts';
import type { Structs } from './struct.ts';
import { faultsOf, type Shader, solidOf, structsOf } from './words.ts';

/** The pictures that a solid is laid down in. See `layers.wgsl`. */
export const LAYERS: readonly GPUTextureFormat[] = ['rgba8unorm-srgb', 'rg16float', 'rgba8unorm', 'r32uint'];
export const DEPTH: GPUTextureFormat = 'depth32float';

/** What all brushes of a painter share. */
export interface Tray {
  readonly device: GPUDevice;
  /** For the picture as a whole. */
  readonly room: GPUBindGroupLayout;
  /** For one thing in it. */
  readonly thing: GPUBindGroupLayout;
}

/** Zeros, for the numbers that a shape does not bring. */
const none = new WeakMap<GPUDevice, GPUBuffer>();
const noneOf = (device: GPUDevice): GPUBuffer => {
  let b = none.get(device);
  if (!b) {
    b = device.createBuffer({ size: 16, usage: GPUBufferUsage.VERTEX });
    none.set(device, b);
  }
  return b;
};

/** Compiles a shader, and says what is wrong in the lines of the file that it is in. */
export const compiled = async (device: GPUDevice, shader: Shader): Promise<GPUShaderModule> => {
  const module = device.createShaderModule({ code: shader.code });
  const faults = faultsOf(shader, await module.getCompilationInfo());
  if (faults.length) throw new Error(faults.join('\n'));
  return module;
};

/** A form that is ready to draw: its shapes, its lists and its pipelines. */
export class Brush {
  readonly form: Form;
  readonly structs: Structs;
  /** How many bytes one thing takes in the row of all things. */
  readonly size: number;
  readonly bytes: number;
  readonly #solids: readonly SolidOnChip[];
  readonly #lists: GPUBindGroup;

  private constructor(form: Form, solids: readonly SolidOnChip[], lists: GPUBindGroup, bytes: number) {
    this.form = form;
    this.structs = structsOf(form);
    this.size = this.structs.get('Its').size;
    this.#solids = solids;
    this.#lists = lists;
    this.bytes =
      bytes + solids.reduce((sum, s) => sum + s.shape.bytes + (s.casts === s.shape ? 0 : s.casts.bytes), 0);
  }

  static async make(tray: Tray, form: Form): Promise<Brush> {
    const { device } = tray;
    const names = Object.keys(form.lists ?? {});
    const layout = device.createBindGroupLayout({
      entries: names.map((_, binding) => ({
        ...{ binding, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT },
        buffer: { type: 'read-only-storage' as const },
      })),
    });
    let bytes = 0;
    const lists = device.createBindGroup({
      layout,
      entries: names.map((name, binding) => {
        const row = rowOf(name, form.lists![name]!);
        const buffer = device.createBuffer({
          ...{ size: row.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST },
        });
        device.queue.writeBuffer(buffer, 0, row.buffer as ArrayBuffer, row.byteOffset, row.byteLength);
        bytes += row.byteLength;
        return { binding, resource: { buffer } };
      }),
    });
    const parts = form.parts.filter((p) => p.draw === 'solid');
    if (parts.length < form.parts.length) throw new Error(`${form.id} has parts that cannot be drawn yet.`);
    const pipes = device.createPipelineLayout({ bindGroupLayouts: [tray.room, tray.thing, layout] });
    const solids = await Promise.all(parts.map((p) => solidOnChip(tray, form, p, pipes)));
    return new Brush(form, solids, lists, bytes);
  }

  /** What the shaders read as `state` at an event. */
  state(now: Now, record: Thing, radius: number, numbers: Readonly<{ [name: string]: number }>): State {
    return this.form.state?.(now, { numbers, radius, record }) ?? numbers;
  }

  /** Lays the thing down, or its shade if `shade` says for which of the two pictures. */
  draw(pass: GPURenderPassEncoder, shade?: number): void {
    pass.setBindGroup(2, this.#lists);
    for (const s of this.#solids) {
      if (shade !== undefined && !s.shades) continue;
      pass.setPipeline(shade === undefined ? s.seen : s.shades![shade]!);
      const shape = shade === undefined ? s.shape : s.casts;
      const zeros = noneOf(s.device);
      const { at = zeros, normal = zeros, uv = zeros, colour = zeros } = shape;
      for (const [i, b] of [at, normal, uv, colour].entries()) pass.setVertexBuffer(i, b);
      if (shape.index) {
        pass.setIndexBuffer(shape.index, indexFormat(shape));
        pass.drawIndexed(shape.count);
      } else pass.draw(shape.count);
    }
  }
}

const rowOf = (name: string, list: List): Float32Array | Uint32Array => {
  if ('make' in list) return list.make();
  throw new Error(`The engine cannot fill the list ${name} yet.`);
};

interface SolidOnChip {
  readonly device: GPUDevice;
  readonly shape: ShapeOnChip;
  /** What throws its shadow. It may be a simpler shape. */
  readonly casts: ShapeOnChip;
  readonly seen: GPURenderPipeline;
  /** For what the lamp sees, and for what is seen from above. */
  readonly shades: readonly [GPURenderPipeline, GPURenderPipeline] | undefined;
}

/** How the corners of a shape lie in its buffers. What it does not have is the same zeros for every corner. */
const buffersOf = (of: ShapeOnChip): GPUVertexBufferLayout[] =>
  (
    [
      ['float32x3', 12, of.at],
      ['snorm16x4', 8, of.normal],
      ['float32x2', 8, of.uv],
      ['unorm8x4', 4, of.colour],
    ] as const
  ).map(([format, arrayStride, there], shaderLocation) => ({
    arrayStride: there ? arrayStride : 0,
    attributes: [{ format, offset: 0, shaderLocation }],
  }));

const solidOnChip = async (
  { device }: Tray,
  form: Form,
  part: Solid,
  layout: GPUPipelineLayout,
): Promise<SolidOnChip> => {
  const shape = shapeOnChip(device, meshOf(part.shape));
  const casts = typeof part.shadow === 'object' ? shapeOnChip(device, meshOf(part.shadow)) : shape;
  const primitive: GPUPrimitiveState = { topology: 'triangle-list', cullMode: part.cut ? 'none' : 'back' };
  const depthStencil: GPUDepthStencilState = {
    ...{ format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' },
  };
  const cut = part.cut ?? false;
  const module = await compiled(device, solidOf(form, part.shader, { cut, shade: 0 }));
  const seen = device.createRenderPipelineAsync({
    ...{
      layout,
      primitive,
      depthStencil,
      vertex: { module, entryPoint: 'solid_corner', buffers: buffersOf(shape) },
    },
    fragment: { module, entryPoint: 'solid_seen', targets: LAYERS.map((format) => ({ format })) },
  });
  if (part.shadow === false) return { device, shape, casts, seen: await seen, shades: undefined };
  const shades = [0, 1].map(async (shade) => {
    const by = await compiled(device, solidOf(form, part.shader, { cut, shade }));
    return device.createRenderPipelineAsync({
      ...{
        layout,
        depthStencil,
        vertex: { module: by, entryPoint: 'solid_shade', buffers: buffersOf(casts) },
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
    });
  });
  const [a, b] = await Promise.all(shades);
  return { device, shape, casts, seen: await seen, shades: [a!, b!] };
};
