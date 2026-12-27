import { compiled } from './part.ts';
import { PAGE } from './pens.ts';
import type { Timer } from './timer.ts';
import { haloShader } from './words.ts';

/** How many dots of the page go into one of each smaller page, along a side. */
const SMALLER = [4, 8, 16, 32, 64];
const LIGHT: GPUTextureFormat = 'rgba16float';

/**
 * Holds a page before it is shown, and lays the light over it that something bright throws round itself. Without it a pen on
 * a dark page has no light: the brightest that a screen can show is only white.
 */
export class Glow {
  readonly #device: GPUDevice;
  readonly #layout: GPUBindGroupLayout;
  readonly #pipes: readonly GPURenderPipeline[];
  readonly #soft: GPUSampler;
  #page?: GPUTexture;
  /** How many bytes its pages take. */
  bytes = 0;
  #smaller: readonly GPUTexture[] = [];
  /** The light of all smaller pages together. */
  #halo?: GPUTexture;
  #passes: readonly {
    readonly to?: GPUTextureView;
    readonly pipe: GPURenderPipeline;
    readonly set: GPUBindGroup;
  }[] = [];

  private constructor(device: GPUDevice, layout: GPUBindGroupLayout, pipes: readonly GPURenderPipeline[]) {
    this.#device = device;
    this.#layout = layout;
    this.#pipes = pipes;
    this.#soft = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  }

  static async make(device: GPUDevice, room: GPUBindGroupLayout, format: GPUTextureFormat): Promise<Glow> {
    const visibility = GPUShaderStage.FRAGMENT;
    const layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility, sampler: { type: 'filtering' } },
        ...[1, 2, 3, 4].map((binding) => ({
          ...{ binding, visibility, texture: { sampleType: 'float' as const } },
        })),
      ],
    });
    const module = await compiled(device, haloShader());
    const pipe = (entryPoint: string, to: GPUTextureFormat) =>
      device.createRenderPipelineAsync({
        layout: device.createPipelineLayout({ bindGroupLayouts: [room, layout] }),
        vertex: { module, entryPoint: 'whole' },
        fragment: { module, entryPoint, targets: [{ format: to }] },
      });
    const pipes = [pipe('bright', LIGHT), pipe('smaller', LIGHT), pipe('halo', LIGHT), pipe('show', format)];
    return new Glow(device, layout, await Promise.all(pipes));
  }

  /** The page to draw on, for a picture of this size. */
  page(width: number, height: number): GPUTextureView {
    if (this.#page?.width === width && this.#page.height === height) return this.#page.createView();
    for (const t of [this.#page, this.#halo, ...this.#smaller]) t?.destroy();
    const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
    const make = (k: number, format: GPUTextureFormat) =>
      this.#device.createTexture({ size: [Math.ceil(width / k), Math.ceil(height / k)], format, usage });
    const page = make(1, PAGE);
    this.#page = page;
    this.#smaller = SMALLER.map((k) => make(k, LIGHT));
    const halo = make(SMALLER[0]!, LIGHT);
    this.#halo = halo;
    this.bytes = [...this.#smaller, halo].reduce(
      (sum, t) => sum + t.width * t.height * 8,
      width * height * 4,
    );
    const [bright, smaller, all, show] = this.#pipes;
    // a pass that reads one picture is given the page for the others, and never looks at them
    const bind = (from: GPUTexture, others: readonly GPUTexture[] = [page, page, page]) =>
      this.#device.createBindGroup({
        layout: this.#layout,
        entries: [
          { binding: 0, resource: this.#soft },
          ...[from, ...others].map((t, i) => ({ binding: i + 1, resource: t.createView() })),
        ],
      });
    this.#passes = [
      ...this.#smaller.map((t, i) => ({
        to: t.createView(),
        pipe: i ? smaller! : bright!,
        set: bind(i ? this.#smaller[i - 1]! : page),
      })),
      { to: halo.createView(), pipe: all!, set: bind(this.#smaller[1]!, this.#smaller.slice(2)) },
      { pipe: show!, set: bind(page, [halo, halo, halo]) },
    ];
    return page.createView();
  }

  /** Brings the page to the screen, with its light. `room` binds the room of the picture. */
  show(
    encoder: GPUCommandEncoder,
    target: GPUTextureView,
    room: (pass: GPURenderPassEncoder) => void,
    timer: Timer,
  ): void {
    for (const { to, pipe, set } of this.#passes) {
      const pass = encoder.beginRenderPass({
        ...timer.pass(to ? 'glow' : 'show'),
        colorAttachments: [{ view: to ?? target, loadOp: 'clear', storeOp: 'store' }],
      });
      pass.setPipeline(pipe);
      room(pass);
      pass.setBindGroup(1, set);
      pass.draw(3);
      pass.end();
    }
  }
}
