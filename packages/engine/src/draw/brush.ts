import {
  type Form,
  type List,
  moment,
  type Now,
  type Solid,
  type State,
  type Record as Thing,
} from '@hkp/contract';
import { type Pen, penOnChip } from './pens.ts';
import { type Files, type ShapeOnChip, shapeOnChip } from './shape.ts';
import type { Structs } from './struct.ts';
import { faultsOf, type Over, type Shader, solidOf, structsOf } from './words.ts';

/** The pictures that a solid is laid down in. See `layers.wgsl`. */
export const LAYERS: readonly GPUTextureFormat[] = ['rgba8unorm-srgb', 'rg16float', 'rgba8unorm', 'r32uint'];
export const DEPTH: GPUTextureFormat = 'depth32float';
/** What is laid down for a plate, before its outlines are found. See `Raw` in the same file. */
export const RAW: readonly GPUTextureFormat[] = [
  ...(['rgba8unorm-srgb', 'rg16float', 'r32uint', 'r32float', 'rg8unorm', 'rgba16uint'] as const),
];

/** What something is laid down for: the screen, a plate, or what the lamp sees and what is seen from straight above. */
export type For = 'screen' | 'plate' | 'lamp' | 'above';

/** What all brushes of a painter share. */
export interface Tray {
  readonly device: GPUDevice;
  /** How many metres the finest dot is wide. */
  readonly finest: number;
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
  readonly #pens: readonly Pen[];
  readonly #lists: GPUBindGroup;

  private constructor(
    form: Form,
    solids: readonly SolidOnChip[],
    pens: readonly Pen[],
    lists: GPUBindGroup,
    bytes: number,
  ) {
    this.form = form;
    this.structs = structsOf(form);
    this.size = this.structs.get('Its').size;
    this.#solids = solids;
    this.#pens = pens;
    this.#lists = lists;
    this.bytes =
      bytes + solids.reduce((sum, s) => sum + s.shape.bytes + (s.casts === s.shape ? 0 : s.casts.bytes), 0);
  }

  /** `named` are the files that the record names. */
  static async make(
    tray: Tray,
    form: Form,
    files: Files = noFiles,
    named: Thing['files'] = {},
  ): Promise<Brush> {
    const { device } = tray;
    const names = Object.keys(form.lists ?? {});
    const layout = device.createBindGroupLayout({
      entries: names.map((_, binding) => ({
        ...{ binding, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT },
        buffer: { type: 'read-only-storage' as const },
      })),
    });
    let bytes = 0;
    const rows = await Promise.all(names.map((name) => rowOf(name, form.lists![name]!, files, named)));
    const lists = device.createBindGroup({
      layout,
      entries: rows.map((row, binding) => {
        const buffer = device.createBuffer({
          ...{ size: row.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST },
        });
        device.queue.writeBuffer(buffer, 0, row.buffer as ArrayBuffer, row.byteOffset, row.byteLength);
        bytes += row.byteLength;
        return { binding, resource: { buffer } };
      }),
    });
    const parts = form.parts.filter((p) => p.draw === 'solid');
    const over = form.parts.filter(isOver);
    if (parts.length + over.length < form.parts.length)
      throw new Error(`${form.id} has parts that cannot be drawn yet.`);
    const pipes = device.createPipelineLayout({ bindGroupLayouts: [tray.room, tray.thing, layout] });
    const [solids, pens] = await Promise.all([
      Promise.all(parts.map((p) => solidOnChip(tray, form, p, pipes, files))),
      Promise.all(over.map((p) => penOnChip(device, form, p, pipes))),
    ]);
    return new Brush(form, solids, pens, lists, bytes);
  }

  /** What the shaders read as `state` at an event. */
  state(now: Now, record: Thing, radius: number, numbers: Readonly<{ [name: string]: number }>): State {
    return this.form.state?.(now, { numbers, radius, record }) ?? numbers;
  }

  /**
   * The same for something that is drawn once and kept. It is told for the middle of the time in which nobody sees a change,
   * so it does not matter on which date it was drawn. `key` is the same for all of that time.
   */
  kept(
    now: Now,
    record: Thing,
    radius: number,
    numbers: Readonly<{ [name: string]: number }>,
  ): { readonly state: State; readonly key: string; readonly holds?: readonly [number, number] } {
    const span = this.form.holds?.(now, { numbers, radius, record });
    if (!span) {
      const state = this.state(now, record, radius, numbers);
      return { state, key: JSON.stringify(state) };
    }
    const when = moment((span[0] + span[1]) / 2);
    return { state: this.state({ ...now, when }, record, radius, numbers), key: span.join(), holds: span };
  }

  /** Whether the lines of its pen follow a rule of its own. */
  get ruled(): boolean {
    return this.form.parts.some((p) => /\.rule\b/.test(p.shader));
  }

  /** Lays the thing down for a picture of this kind. */
  draw(pass: GPURenderPassEncoder, to: For): void {
    pass.setBindGroup(2, this.#lists);
    for (const s of this.#solids) {
      const pipe = s.pipes[to];
      if (!pipe) continue;
      pass.setPipeline(pipe);
      const shape = to === 'screen' || to === 'plate' ? s.shape : s.casts;
      const zeros = noneOf(s.device);
      const { at = zeros, normal = zeros, uv = zeros, colour = zeros } = shape;
      for (const [i, b] of [at, normal, uv, colour].entries()) pass.setVertexBuffer(i, b);
      if (shape.index) {
        pass.setIndexBuffer(shape.index, shape.wide ? 'uint32' : 'uint16');
        pass.drawIndexed(shape.count);
      } else pass.draw(shape.count);
    }
  }

  /** Whether some of it is drawn over the page with a pen. */
  get pens(): boolean {
    return this.#pens.length > 0;
  }

  /** Draws its strokes, its lines and its points of light over the page. */
  over(pass: GPURenderPassEncoder): void {
    pass.setBindGroup(2, this.#lists);
    for (const { pipe, corners, count } of this.#pens) {
      pass.setPipeline(pipe);
      pass.draw(corners, count);
    }
  }
}

const isOver = (p: Form['parts'][number]): p is Over =>
  p.draw === 'lines' || p.draw === 'sparks' || (p.draw === 'strokes' && 'kept' in p.on);

const rowOf = async (
  name: string,
  list: List,
  files: Files,
  named: NonNullable<Thing['files']>,
): Promise<Float32Array | Uint32Array> => {
  if ('make' in list) return list.make();
  if ('file' in list) return new Uint32Array(await files(list.file));
  if ('from' in list) {
    const file = named[list.from];
    if (!file) throw new Error(`The record does not say which file holds ${list.from}.`);
    return new Uint32Array(await files(file));
  }
  throw new Error(`The engine cannot fill the list ${name} yet.`);
};

const noFiles: Files = (name) => Promise.reject(new Error(`Nobody said where ${name} is.`));

interface SolidOnChip {
  readonly device: GPUDevice;
  readonly shape: ShapeOnChip;
  /** What throws its shadow. It may be a simpler shape. */
  readonly casts: ShapeOnChip;
  readonly pipes: Readonly<Partial<Record<For, GPURenderPipeline>>>;
}

const solidOnChip = async (
  { device, finest }: Tray,
  form: Form,
  part: Solid,
  layout: GPUPipelineLayout,
  files: Files,
): Promise<SolidOnChip> => {
  const [shape, other] = await Promise.all([
    shapeOnChip(device, part.shape, finest, files),
    typeof part.shadow === 'object' ? shapeOnChip(device, part.shadow, finest, files) : undefined,
  ]);
  const casts = other ?? shape;
  const primitive: GPUPrimitiveState = { topology: 'triangle-list', cullMode: part.cut ? 'none' : 'back' };
  const depthStencil: GPUDepthStencilState = {
    ...{ format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' },
  };
  const shaded: GPUDepthStencilState = { ...depthStencil, format: 'depth16unorm' };
  const cut = part.cut ?? false;
  const module = await compiled(device, solidOf(form, part.shader, { cut, shade: 0 }));
  const to = (entryPoint: string, formats: readonly GPUTextureFormat[]) =>
    device.createRenderPipelineAsync({
      ...{ layout, primitive, depthStencil },
      vertex: { module, entryPoint: 'solid_corner', buffers: shape.layout },
      fragment: { module, entryPoint, targets: formats.map((format) => ({ format })) },
    });
  const shade = async (which: number): Promise<GPURenderPipeline | undefined> => {
    if (part.shadow === false) return undefined;
    const by = await compiled(device, solidOf(form, part.shader, { cut, shade: which }));
    return device.createRenderPipelineAsync({
      ...{ layout, depthStencil: shaded },
      vertex: { module: by, entryPoint: 'solid_shade', buffers: casts.layout },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
    });
  };
  const [screen, plate, lamp, above] = await Promise.all([
    ...[to('solid_seen', LAYERS), to('solid_kept', RAW)],
    ...[shade(0), shade(1)],
  ]);
  return { device, shape, casts, pipes: { screen, plate, lamp, above } as SolidOnChip['pipes'] };
};
