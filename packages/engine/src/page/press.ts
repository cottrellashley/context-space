import { leanOf } from '@hkp/contract';
import { compiled, DEPTH, RAW, type Tray } from '../draw/brush.ts';
import { type Fixed, plateShader } from '../draw/words.ts';
import type { Ground } from './ground.ts';
import { DOTS, type Page, type Place, RIM, SPARE } from './page.ts';

/** One time that all that is seen on a plate is laid down. A plate may be laid down more than once, and is then cleaner. */
export interface Laying {
  readonly place: Place;
  readonly ground: Ground;
  /** By how much of a dot everything is moved to the right and down. */
  readonly aside: readonly [number, number];
  /** How much this time counts, of 1. */
  readonly share: number;
  /** What is needed at once is added up in 0, and what gets better bit by bit in 1, over several pictures. */
  readonly sum: 0 | 1;
  readonly first: boolean;
  /** Where in the stack the plate goes. Only the last time says so. */
  readonly layer?: number | undefined;
}

/**
 * Where in a dot everything is laid down, so many times over. The spots lie evenly round the middle, and the last one is the
 * middle itself.
 */
export const spotsOf = (times: number): readonly (readonly [number, number])[] =>
  Array.from({ length: times }, (_, k) => {
    if (k === times - 1) return [0, 0];
    const [r, a] = [0.5 * Math.sqrt((k + 1) / times), k * 2.399_963];
    return [r * Math.cos(a), r * Math.sin(a)];
  });

/** What is added up. See `Sum` in `plate.wgsl`. */
const SUMS: readonly GPUTextureFormat[] = ['rgba16float', 'rgba16float', 'rgba16float', 'r16float'];

interface Pipes {
  /** Finds the edges of all that is on a plate. */
  readonly pairs: GPURenderPipeline;
  /** Finds where they crowd each other. */
  readonly crowd: GPURenderPipeline;
  /** Adds one time to those before it. */
  readonly add: GPURenderPipeline;
  /** Finishes the plate. */
  readonly plate: GPURenderPipeline;
}

/** What the shaders of the page have to know beforehand. */
export const fixedOf = (page: Page, ruled: boolean): Fixed => ({
  ...{ DOTS, ROWS: page.rows, RIM, SPARE: SPARE - RIM, NEAREST, RULED: ruled ? 1 : 0 },
  ...{ SLANT: page.slant, LEAN: leanOf(page.angle) },
});
/** How far from an outline its distance is still known, in dots. */
const NEAREST = 3.4;

/** Makes plates from what stands on the ground. */
export class Press {
  readonly bytes: number;
  readonly #raw: readonly GPUTexture[];
  readonly #depth: GPUTexture;
  readonly #pairs: GPUTexture;
  readonly #crowd: GPUTexture;
  readonly #sums: readonly (readonly GPUTexture[])[];
  readonly #pipes: Pipes;
  readonly #sets: {
    readonly raw: GPUBindGroup;
    readonly pairs: GPUBindGroup;
    readonly edges: GPUBindGroup;
    readonly sums: readonly GPUBindGroup[];
  };

  private constructor(device: GPUDevice, page: Page, pipes: Pipes) {
    const { RENDER_ATTACHMENT, TEXTURE_BINDING, COPY_SRC } = GPUTextureUsage;
    const usage = RENDER_ATTACHMENT | TEXTURE_BINDING | COPY_SRC;
    const size: [number, number] = [DOTS + 2 * SPARE, page.rows + 2 * SPARE];
    const make = (format: GPUTextureFormat) => device.createTexture({ size, format, usage });
    this.#pipes = pipes;
    this.#raw = RAW.map(make);
    this.#depth = make(DEPTH);
    this.#pairs = make('rgba8unorm');
    this.#crowd = device.createTexture({ size: size.map((n) => Math.ceil(n / 4)), format: 'r8unorm', usage });
    this.#sums = [SUMS.map(make), SUMS.map(make)];
    this.bytes = size[0] * size[1] * (24 + 4 + 4 + 2 * 26);
    const set = (pipe: GPURenderPipeline, group: number, from: number, ...read: readonly GPUTexture[]) =>
      device.createBindGroup({
        layout: pipe.getBindGroupLayout(group),
        entries: read.map((t, i) => ({ binding: from + i, resource: t.createView() })),
      });
    this.#sets = {
      raw: set(pipes.plate, 1, 0, ...this.#raw),
      pairs: set(pipes.crowd, 2, 0, this.#pairs),
      edges: set(pipes.add, 2, 0, this.#pairs, this.#crowd),
      sums: this.#sums.map((s) => set(pipes.plate, 2, 2, ...s)),
    };
  }

  /** `formats` are those of a finished plate. */
  static async make(tray: Tray, page: Page, formats: readonly GPUTextureFormat[], ruled: boolean) {
    const { device } = tray;
    const pictures = (kinds: readonly GPUTextureSampleType[], from = 0) =>
      device.createBindGroupLayout({
        entries: kinds.map((sampleType, i) => ({
          ...{ binding: i + from, visibility: GPUShaderStage.FRAGMENT },
          texture: { sampleType },
        })),
      });
    const raw = pictures(['float', 'float', 'uint', 'unfilterable-float', 'float', 'uint']);
    const module = await compiled(device, plateShader(fixedOf(page, ruled)));
    // each time is added to those before it, for as much as it counts
    const added: GPUBlendComponent = { srcFactor: 'constant', dstFactor: 'one', operation: 'add' };
    const pipe = (
      entryPoint: string,
      third: GPUBindGroupLayout | undefined,
      to: readonly GPUTextureFormat[],
      blend?: GPUBlendState,
    ) =>
      device.createRenderPipelineAsync({
        layout: device.createPipelineLayout({
          bindGroupLayouts: [tray.room, raw, ...(third ? [third] : [])],
        }),
        vertex: { module, entryPoint: 'whole' },
        fragment: { module, entryPoint, targets: to.map((format) => ({ format, ...(blend && { blend }) })) },
      });
    const [pairs, crowd, add, plate] = await Promise.all([
      pipe('pairs', undefined, ['rgba8unorm']),
      pipe('crowd', pictures(['float']), ['r8unorm']),
      pipe('add', pictures(['float', 'float']), SUMS, { color: added, alpha: added }),
      pipe('plate', pictures(['float', 'float', 'float', 'float'], 2), formats),
    ]);
    return new Press(device, page, { pairs, crowd, add, plate });
  }

  /** The pass that lays down all that is seen on a plate. */
  laying(more: Partial<GPURenderPassDescriptor>): GPURenderPassDescriptor {
    return {
      colorAttachments: this.#raw.map((t) => ({
        ...{ view: t.createView(), loadOp: 'clear' as const, storeOp: 'store' as const },
      })),
      depthStencilAttachment: {
        ...{ view: this.#depth.createView(), depthClearValue: 0 },
        ...{ depthLoadOp: 'clear', depthStoreOp: 'discard' },
      },
      ...more,
    };
  }

  /**
   * Adds up what was laid down. After the last time it finishes the plate and puts it `into` its place. `room` binds the room
   * of the plate, and `timed` gives each pass something to time it with.
   */
  run(
    encoder: GPUCommandEncoder,
    { sum, first, share }: Laying,
    into: readonly GPUTextureView[] | undefined,
    room: (pass: GPURenderPassEncoder) => void,
    timed: () => Partial<GPURenderPassDescriptor>,
  ): void {
    const pass = (
      pipe: GPURenderPipeline,
      to: readonly GPUTextureView[],
      set?: GPUBindGroup,
      loadOp: GPULoadOp = 'clear',
    ) => {
      const p = encoder.beginRenderPass({
        ...timed(),
        colorAttachments: to.map((view) => ({ view, loadOp, storeOp: 'store' })),
      });
      p.setPipeline(pipe);
      p.setBlendConstant([share, share, share, share]);
      room(p);
      p.setBindGroup(1, this.#sets.raw);
      if (set) p.setBindGroup(2, set);
      p.draw(3);
      p.end();
    };
    const { pairs, crowd, add, plate } = this.#pipes;
    pass(pairs, [this.#pairs.createView()]);
    pass(crowd, [this.#crowd.createView()], this.#sets.pairs);
    const sums = this.#sums[sum]!.map((t) => t.createView());
    pass(add, sums, this.#sets.edges, first ? 'clear' : 'load');
    if (into) pass(plate, into, this.#sets.sums[sum]);
  }

  destroy(): void {
    for (const t of [...this.#raw, this.#depth, this.#pairs, this.#crowd, ...this.#sums.flat()]) t.destroy();
  }
}
