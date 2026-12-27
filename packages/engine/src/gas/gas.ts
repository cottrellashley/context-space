import { compiled, type GasSeen, type Tray } from '../draw/part.ts';
import { PAGE } from '../draw/pens.ts';
import type { Timer } from '../draw/timer.ts';
import { mingleShader, washShader } from '../draw/words.ts';
import { LIGHT, SHARE } from './volume.ts';

/** How many volumes can be joined. */
export const MOST = 4;

type Pair = readonly [light: GPUTexture, marks: GPUTexture];

/** What the passes of the gas are drawn with. */
export interface Drawing {
  readonly encoder: GPUCommandEncoder;
  readonly timer: Timer;
  /** Binds the room of the picture. */
  room(pass: GPURenderPassEncoder): void;
}

/**
 * The gas of a picture. Every volume is looked through by itself, on a picture of its own, a quarter as large each way.
 * Where there are several, they are then joined along each line of sight. What comes of it is laid on the page, and what is
 * drawn over the page asks it how much of its light comes through.
 */
export class Gas {
  readonly #device: GPUDevice;
  readonly #tray: Tray;
  readonly #mingle: GPURenderPipeline;
  readonly #wash: GPURenderPipeline;
  /** What is seen where there is no gas. */
  readonly #none: GasSeen;
  /** One layer for each volume. */
  #each: Pair | undefined;
  #joined: Pair | undefined;
  /** How many bytes all of these take. */
  bytes = 0;
  #seen?: GasSeen;
  #apart?: GPUBindGroup;

  private constructor(tray: Tray, mingle: GPURenderPipeline, wash: GPURenderPipeline) {
    this.#device = tray.device;
    this.#tray = tray;
    this.#mingle = mingle;
    this.#wash = wash;
    const none = this.#pair([1, 1, 1], GPUTextureUsage.COPY_DST);
    // nothing sent, all let through, and no marks: 1 and 6e4 in numbers of 16 bits
    for (const [i, v] of [new Uint16Array([0, 0, 0, 0x3c00]), new Uint16Array(4).fill(0x7b53)].entries())
      this.#device.queue.writeTexture({ texture: none[i]! }, v, {}, [1, 1]);
    this.#none = this.#look(none);
  }

  static async make(tray: Tray): Promise<Gas> {
    const { device, room, seen } = tray;
    const texture = { sampleType: 'float', viewDimension: '2d-array' } as const;
    const apart = device.createBindGroupLayout({
      entries: [0, 1].map((binding) => ({ binding, visibility: GPUShaderStage.FRAGMENT, texture })),
    });
    const [mingle, wash] = await Promise.all([
      compiled(device, mingleShader(MOST)),
      compiled(device, washShader()),
    ]);
    const nothing = device.createBindGroupLayout({ entries: [] });
    return new Gas(
      tray,
      ...(await Promise.all([
        device.createRenderPipelineAsync({
          layout: device.createPipelineLayout({ bindGroupLayouts: [room, apart] }),
          vertex: { module: mingle, entryPoint: 'whole' },
          fragment: {
            ...{ module: mingle, entryPoint: 'mingle' },
            targets: [{ format: LIGHT }, { format: LIGHT }],
          },
        }),
        device.createRenderPipelineAsync({
          layout: device.createPipelineLayout({ bindGroupLayouts: [room, nothing, nothing, seen] }),
          vertex: { module: wash, entryPoint: 'whole' },
          fragment: {
            ...{ module: wash, entryPoint: 'wash' },
            targets: [
              {
                format: PAGE,
                blend: {
                  color: { srcFactor: 'one', dstFactor: 'src-alpha' },
                  alpha: { srcFactor: 'zero', dstFactor: 'one' },
                },
              },
            ],
          },
        }),
      ])),
    );
  }

  #pair(size: readonly [number, number, number], more = 0): Pair {
    const usage =
      GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC;
    const make = () => this.#device.createTexture({ size: [...size], format: LIGHT, usage: usage | more });
    return [make(), make()];
  }
  #look([light, marks]: Pair): GasSeen {
    const [a, b] = [light, marks].map((t) => t.createView({ dimension: '2d', arrayLayerCount: 1 }));
    const set = this.#device.createBindGroup({
      layout: this.#tray.seen,
      entries: [
        { binding: 0, resource: a! },
        { binding: 1, resource: b! },
      ],
    });
    return { light: a!, marks: b!, set };
  }

  /** The pictures that the last gas was seen on, for whoever wants to look at them. */
  get pictures(): Pair | undefined {
    return this.#joined ?? this.#each;
  }

  /** Looks through all volumes. `solids` says how far away everything solid is, and each of `all` draws one volume. */
  see(
    { encoder, timer, room }: Drawing,
    [width, height]: readonly [number, number],
    solids: GPUTexture,
    all: readonly ((pass: GPURenderPassEncoder) => void)[],
  ): GasSeen {
    if (!all.length) return this.#none;
    const [w, h] = [Math.ceil(width / SHARE), Math.ceil(height / SHARE)];
    const held = this.#each?.[0];
    if (held?.width !== w || held.height !== h || held.depthOrArrayLayers !== all.length) {
      for (const t of [...(this.#each ?? []), ...(this.#joined ?? [])]) t.destroy();
      const each = this.#pair([w, h, all.length]);
      const joined = all.length > 1 ? this.#pair([w, h, 1]) : undefined;
      [this.#each, this.#joined] = [each, joined];
      this.bytes = w * h * (all.length + (joined ? 1 : 0)) * 16;
      if (joined)
        this.#apart = this.#device.createBindGroup({
          layout: this.#mingle.getBindGroupLayout(1),
          entries: each.map((t, binding) => ({ binding, resource: t.createView({ dimension: '2d-array' }) })),
        });
      this.#seen = this.#look(joined ?? each);
    }
    const pass = (name: string, onto: Pair, layer: number) =>
      encoder.beginRenderPass({
        ...timer.pass(name),
        colorAttachments: onto.map((t) => ({
          view: t.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 }),
          ...{ loadOp: 'clear' as const, storeOp: 'store' as const },
        })),
      });
    const far = this.#device.createBindGroup({
      layout: this.#tray.solids,
      entries: [{ binding: 0, resource: solids.createView() }],
    });
    for (const [i, draw] of all.entries()) {
      const p = pass('gas', this.#each!, i);
      room(p);
      p.setBindGroup(3, far);
      draw(p);
      p.end();
    }
    if (this.#joined) {
      const p = pass('joining gas', this.#joined, 0);
      p.setPipeline(this.#mingle);
      room(p);
      p.setBindGroup(1, this.#apart!);
      p.draw(3);
      p.end();
    }
    return this.#seen!;
  }

  /** Lays the gas on the page. */
  wash({ encoder, timer, room }: Drawing, page: GPUTextureView, seen: GasSeen): void {
    const p = encoder.beginRenderPass({
      ...timer.pass('wash'),
      colorAttachments: [{ view: page, loadOp: 'load', storeOp: 'store' }],
    });
    p.setPipeline(this.#wash);
    room(p);
    p.setBindGroup(1, this.#nothing());
    p.setBindGroup(2, this.#nothing());
    p.setBindGroup(3, seen.set);
    p.draw(3);
    p.end();
  }
  #nothing(): GPUBindGroup {
    return this.#device.createBindGroup({ layout: this.#wash.getBindGroupLayout(1), entries: [] });
  }
}
