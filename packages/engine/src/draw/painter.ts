import type { Moment, Now, State, Vec3 } from '@hkp/contract';
import { into, long, type Pose, unit } from '../maths.ts';
import { clipOf, type Room } from '../where/room.ts';
import { type Brush, compiled, DEPTH, LAYERS, type Tray } from './brush.ts';
import { Timer } from './timer.ts';
import { inkShader, structsOf } from './words.ts';

/** The light of a place at a moment: where it comes from, and how much. */
export interface Daylight {
  /** The way to the lamp, in the axes of the room. */
  readonly sun: Vec3;
  readonly sunlight: Vec3;
  /** The light of the whole sky on level ground. */
  readonly sky: Vec3;
  readonly exposure: number;
  /** How dark the page is. */
  readonly night: number;
}

/** What lays a thing down. `shade` says for which of the two pictures of the shade it is asked. */
export type Lays = Pick<Brush, 'draw' | 'size' | 'structs'>;

/** One thing that is there. */
export interface Drawn {
  readonly brush: Lays;
  /** How it lies in the room. */
  readonly pose: Pose;
  readonly state: State;
}

/** All that a picture follows from. */
export interface Picture {
  readonly room: Room;
  readonly now: Now;
  readonly light: Daylight;
  readonly things: readonly Drawn[];
  /**
   * What the picture of the shade has to hold: half its width and depth on the ground, and how low and how high things
   * stand there, in the room.
   */
  readonly shaded: { readonly half: readonly [number, number]; readonly low: number; readonly high: number };
  /** How far away the walls and roofs are that take the sky from a spot, in the room. */
  readonly hollow: number;
}

/** How many dots the pictures of the shade are wide. */
const SHADE = 2048;

/**
 * Draws pictures. It keeps nothing from one to the next: a picture follows from what it is given, and from nothing else.
 */
export class Painter {
  readonly tray: Tray;
  readonly timer: Timer;
  readonly #device: GPUDevice;
  readonly #ink: GPURenderPipeline;
  readonly #layout: GPUBindGroupLayout;
  readonly #structs = structsOf();
  readonly #room: GPUBuffer;
  readonly #roomSet: GPUBindGroup;
  readonly #shade: GPUTexture;
  #size: readonly [number, number] = [0, 0];
  #layers: readonly GPUTexture[] = [];
  #depth?: GPUTexture;
  #laid?: GPUBindGroup;
  #things?: {
    readonly buffer: GPUBuffer;
    readonly set: GPUBindGroup;
    readonly each: number;
    readonly count: number;
  };
  readonly #compare: GPUSampler;
  /** How many bytes the pictures take that are as large as the screen. */
  bytes = 0;

  private constructor(tray: Tray, ink: GPURenderPipeline, layout: GPUBindGroupLayout) {
    const { device } = tray;
    this.tray = tray;
    this.#device = device;
    this.#ink = ink;
    this.#layout = layout;
    this.timer = new Timer(device);
    this.#room = device.createBuffer({
      ...{ size: this.#structs.get('Room').size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST },
    });
    const smooth = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
    this.#roomSet = device.createBindGroup({
      layout: tray.room,
      entries: [
        { binding: 0, resource: { buffer: this.#room } },
        { binding: 1, resource: device.createSampler(smooth) },
        {
          binding: 2,
          resource: device.createSampler({ ...smooth, addressModeU: 'repeat', addressModeV: 'repeat' }),
        },
      ],
    });
    this.#shade = device.createTexture({
      ...{ size: [SHADE, SHADE, 2], format: DEPTH },
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.#compare = device.createSampler({
      ...{ magFilter: 'linear', minFilter: 'linear' },
      compare: 'greater-equal',
    });
  }

  static async make(device: GPUDevice, format: GPUTextureFormat, finest = 0): Promise<Painter> {
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const room = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: VERTEX | FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 2, visibility: VERTEX | FRAGMENT, sampler: { type: 'filtering' } },
      ],
    });
    const thing = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } },
      ],
    });
    const layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 1, visibility: FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 2, visibility: FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 3, visibility: FRAGMENT, texture: { sampleType: 'uint' } },
        { binding: 4, visibility: FRAGMENT, texture: { sampleType: 'depth' } },
        { binding: 5, visibility: FRAGMENT, texture: { sampleType: 'depth', viewDimension: '2d-array' } },
        { binding: 6, visibility: FRAGMENT, sampler: { type: 'comparison' } },
      ],
    });
    const module = await compiled(device, inkShader());
    const ink = await device.createRenderPipelineAsync({
      layout: device.createPipelineLayout({ bindGroupLayouts: [room, layout] }),
      vertex: { module, entryPoint: 'whole' },
      fragment: { module, entryPoint: 'ink', targets: [{ format }] },
    });
    return new Painter({ device, finest, room, thing }, ink, layout);
  }

  #resize(width: number, height: number): void {
    if (this.#size[0] === width && this.#size[1] === height) return;
    for (const t of [...this.#layers, this.#depth]) t?.destroy();
    this.#size = [width, height];
    const usage =
      GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_SRC;
    const make = (format: GPUTextureFormat) =>
      this.#device.createTexture({ size: [width, height], format, usage });
    this.#layers = LAYERS.map(make);
    this.#depth = make(DEPTH);
    this.bytes = width * height * 4 * (LAYERS.length + 1);
    this.#laid = this.#device.createBindGroup({
      layout: this.#layout,
      entries: [
        ...[...this.#layers, this.#depth].map((t, binding) => ({ binding, resource: t.createView() })),
        { binding: 5, resource: this.#shade.createView({ dimension: '2d-array' }) },
        { binding: 6, resource: this.#compare },
      ],
    });
  }

  /** What the last picture was laid down in: the layers, and how far away everything is. */
  get laid(): readonly GPUTexture[] {
    return this.#depth ? [...this.#layers, this.#depth] : [];
  }

  /** What the last picture was drawn with, for whoever draws over it: the room, and all things in one row. */
  get sets(): readonly [room: GPUBindGroup, things: GPUBindGroup | undefined] {
    return [this.#roomSet, this.#things?.set];
  }

  /** Draws a picture so many pixels wide and high. */
  paint(target: GPUTextureView, width: number, height: number, picture: Picture): void {
    this.#resize(width, height);
    this.#writeRoom(picture, width, height);
    const at = this.#writeThings(picture);
    const encoder = this.#device.createCommandEncoder();
    const lay = (pass: GPURenderPassEncoder, shade?: number) => {
      pass.setBindGroup(0, this.#roomSet);
      for (const [i, { brush }] of picture.things.entries()) {
        pass.setBindGroup(1, this.#things!.set, [at[i]!]);
        brush.draw(pass, shade);
      }
      pass.end();
    };
    for (const shade of [0, 1]) {
      const view = this.#shade.createView({ dimension: '2d', baseArrayLayer: shade, arrayLayerCount: 1 });
      lay(
        encoder.beginRenderPass({
          ...this.timer.pass(shade ? 'the sky from above' : 'shadows'),
          colorAttachments: [],
          depthStencilAttachment: { view, depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' },
        }),
        shade,
      );
    }
    lay(
      encoder.beginRenderPass({
        ...this.timer.pass('laying down'),
        colorAttachments: this.#layers.map((t) => ({
          ...{ view: t.createView(), loadOp: 'clear' as const, storeOp: 'store' as const },
        })),
        depthStencilAttachment: {
          ...{ view: this.#depth!.createView(), depthClearValue: 0 },
          ...{ depthLoadOp: 'clear', depthStoreOp: 'store' },
        },
      }),
    );
    const last = encoder.beginRenderPass({
      ...this.timer.pass('light and ink'),
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store' }],
    });
    last.setPipeline(this.#ink);
    last.setBindGroup(0, this.#roomSet);
    last.setBindGroup(1, this.#laid!);
    last.draw(3);
    last.end();
    const timed = this.timer.end(encoder);
    this.#device.queue.submit([encoder.finish()]);
    timed();
  }

  #writeRoom({ room: r, now, light, shaded, hollow }: Picture, width: number, height: number): void {
    const bytes = new DataView(new ArrayBuffer(this.#structs.get('Room').size));
    const suns = shadeOf(light.sun, shaded);
    const above = shadeOf([0, 0, 1], shaded);
    this.#structs.write(bytes, 0, 'Room', {
      ...{ clip: clipOf(r), right: r.right, up: r.up, toward: r.toward, near: r.near },
      ...{ wide: r.wide, high: r.high, deep: r.deep, size: [width, height] },
      ...{ sun: light.sun, sunlight: light.sunlight, sky: light.sky, exposure: light.exposure },
      ...{ night: light.night, fine: Math.max(1, height / 900), beat: now.beat, metres: r.pose.by },
      ...{ dot_: [suns.dot, above.dot], reach: [0, hollow] },
    });
    const { at } = this.#structs.get('Room').fields.get('shade')!;
    for (const [i, v] of [...suns.matrix, ...above.matrix].entries()) bytes.setFloat32(at + i * 4, v, true);
    this.#device.queue.writeBuffer(this.#room, 0, bytes.buffer as ArrayBuffer);
  }

  /** Writes what is true for each thing, and says where in the row it lies. */
  #writeThings({ things, now, room, light }: Picture): readonly number[] {
    const { minUniformBufferOffsetAlignment: step } = this.#device.limits;
    let end = 0;
    const at = things.map(({ brush }) => {
      const here = end;
      end += Math.ceil(brush.size / step) * step;
      return here;
    });
    const each = Math.max(256, ...things.map(({ brush }) => brush.size));
    if (!this.#things || this.#things.count < end + each || this.#things.each < each) {
      this.#things?.buffer.destroy();
      const count = Math.ceil((end + each) * 1.5);
      const buffer = this.#device.createBuffer({
        ...{ size: count, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST },
      });
      const set = this.#device.createBindGroup({
        layout: this.tray.thing,
        entries: [{ binding: 0, resource: { buffer, size: each } }],
      });
      this.#things = { buffer, set, each, count };
    }
    const bytes = new DataView(new ArrayBuffer(end));
    for (const [i, { brush, pose, state }] of things.entries()) {
      const metres = pose.by * room.pose.by;
      const back = (v: Vec3): Vec3 => into(pose.axes, v);
      const sun = back(light.sun);
      const from = back([-pose.at[0], -pose.at[1], -pose.at[2]]).map((v) => v / pose.by) as unknown as Vec3;
      const behind = back(room.toward);
      const off = room.near > 0 ? 1 / room.near / pose.by : 0;
      brush.structs.write(bytes, at[i]!, 'Its', {
        thing: {
          ...{ scale: pose.by, metres, number: i + 1 },
          now: {
            ...{ pace: now.pace, shutter: now.shutter, beat: now.beat, stands: now.stands },
            ...{ across: now.across, here: 1, size: (pose.by * this.#size[1] * room.high) / 1 },
          },
          eye: {
            at: from.map((v, k) => v - behind[k]! * off),
            ...{ pixel: pixelOf(room, this.#size[1]) * (room.near > 0 ? room.near : 1 / pose.by) },
            ...{ toward: behind, unit: metres, up: back(room.up), parallel: room.near > 0 ? 0 : 1 },
          },
          lamp: { toward: sun, light: light.sunlight, at: sun.map((v) => v * 1e6), wide: 0.004_65 },
        },
        state,
      });
      const o = at[i]! + brush.structs.get('Thing').fields.get('out_')!.at;
      for (let row = 0; row < 3; row++) {
        for (let k = 0; k < 3; k++)
          bytes.setFloat32(o + (row * 4 + k) * 4, pose.axes[k]![row]! * pose.by, true);
        bytes.setFloat32(o + (row * 4 + 3) * 4, pose.at[row]!, true);
      }
    }
    if (end) this.#device.queue.writeBuffer(this.#things.buffer, 0, bytes.buffer as ArrayBuffer);
    return at;
  }
}

/** How wide a pixel is at the middle of the room. */
const pixelOf = (r: Room, height: number): number => 2 / (r.high * height);

/**
 * How the lamp sees the part of the ground that is on the picture. What it shades is flat ground and what stands on it, so
 * the lower the lamp stands, the flatter its picture may be, and no dot is lost on what nobody sees.
 */
const shadeOf = (
  sun: Vec3,
  { half: [w, d], low, high }: Picture['shaded'],
): { readonly matrix: readonly number[]; readonly dot: number } => {
  const z = unit(sun);
  const level = Math.hypot(z[0], z[1]);
  const x: Vec3 = level < 1e-6 ? [1, 0, 0] : [-z[1] / level, z[0] / level, 0];
  const y: Vec3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const ends = [low, high].flatMap((h) => [-w, w].flatMap((a) => [-d, d].map((b): Vec3 => [a, b, h])));
  const rows = [x, y].map((axis) => {
    const on = ends.map((p) => p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2]);
    const [least, most] = [Math.min(...on), Math.max(...on)];
    // a whole number of dots from the middle of the room, and always as large, so that no edge of a shadow crawls
    const size = 2 ** (Math.ceil(Math.log2((most - least) * 1.03) * 4) / 4);
    const step = size / SHADE;
    const mid = Math.round((least + most) / 2 / step) * step;
    return { row: [...axis.map((v) => (v * 2) / size), (-mid * 2) / size], step };
  });
  // far enough towards the lamp for all that can throw a shadow into the picture
  const deep = 12 + 4 * long([w, d, high]);
  const last = [z[0] / (2 * deep), z[1] / (2 * deep), z[2] / (2 * deep), 0.5];
  const all = [rows[0]!.row, rows[1]!.row, last, [0, 0, 0, 1]];
  return {
    matrix: [0, 1, 2, 3].flatMap((c) => all.map((row) => row[c]!)),
    dot: Math.max(rows[0]!.step, rows[1]!.step),
  };
};

/** What moves by the clock stands still in a held picture. */
export const heldNow = (when: Moment, across: number, at: Vec3, frame: string): Now => ({
  ...{ in: frame, at, across, when, pace: 0, covers: [when, when], shutter: 0, beat: 0, stands: 1 },
});
