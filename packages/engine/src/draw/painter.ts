import type { Moment, Now, Point, State, Vec3 } from '@hkp/contract';
import { into, long, type Pose, unit } from '../maths.ts';
import { DOTS, type Page, type Place, SPARE } from '../page/page.ts';
import { type Pace, Plates } from '../page/plates.ts';
import { clipOf, type Room } from '../where/room.ts';
import { type Brush, compiled, DEPTH, type For, LAYERS, type Tray } from './brush.ts';
import { chanceOnChip, paperAt } from './chance.ts';
import { Row } from './row.ts';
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

/** What lays a thing down. */
export type Lays = Pick<Brush, 'draw' | 'size' | 'structs'>;

/** One thing that is there. */
export interface Drawn {
  readonly brush: Lays;
  readonly state: State;
  /** How it lies in a room. */
  readonly pose: (room: Room) => Pose;
  /** For what stands on the ground and keeps still. What moves by the clock is drawn anew for every picture. */
  readonly still?: {
    readonly at: Point;
    /** How far it reaches from there, in metres. */
    readonly reach: number;
    /** Says what it looks like. For as long as this is the same, so is the thing. */
    readonly key: string;
  };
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

const PACE: Pace = { most: 4, next: 1 };
/** How many dots the pictures of the shade are wide. */
const SHADE = 2048;

/** How the page near the ground is kept. */
export interface Keeps {
  readonly page: Page;
  /** How many plates there is room for. One takes about 3 MB. */
  readonly plates: number;
  /** Whether the lines of anything on the ground follow a rule of their own. */
  readonly ruled?: boolean;
}

/**
 * Draws pictures. A picture follows from what it is given, and from nothing else. Near the ground it may keep what it has
 * laid down before, but only as long as laying it down again would give the same.
 */
export class Painter {
  readonly tray: Tray;
  readonly timer: Timer;
  readonly #device: GPUDevice;
  readonly #ink: GPURenderPipeline;
  readonly #layout: GPUBindGroupLayout;
  readonly #structs = structsOf();
  /** The rooms that something is drawn in for a picture: that of the view, and one for each plate that is made. */
  readonly #rooms: Row;
  /** What is true of each thing in each of these rooms. */
  readonly #things: Row;
  readonly #shade: GPUTexture;
  #plates: Plates | undefined;
  #size: readonly [number, number] = [0, 0];
  #layers: readonly GPUTexture[] = [];
  #depth?: GPUTexture;
  #laid?: GPUBindGroup;
  #last?: readonly [GPUBindGroup, GPUBindGroup];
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
    const smooth = { magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear' } as const;
    this.#rooms = new Row(device, tray.room, [
      { binding: 1, resource: device.createSampler(smooth) },
      {
        binding: 2,
        resource: device.createSampler({ ...smooth, addressModeU: 'repeat', addressModeV: 'repeat' }),
      },
      { binding: 3, resource: chanceOnChip(device).createView() },
    ]);
    this.#things = new Row(device, tray.thing);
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
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: { type: 'uniform', hasDynamicOffset: true } },
        { binding: 1, visibility: VERTEX | FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 2, visibility: VERTEX | FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 3, visibility: VERTEX | FRAGMENT, texture: { sampleType: 'float' } },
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

  /** What the last picture was drawn with, for whoever draws over it: its room, and its things. Both begin at 0. */
  get sets(): readonly [room: GPUBindGroup, things: GPUBindGroup] | undefined {
    return this.#last;
  }

  /** From now on it keeps the page near the ground in plates, or no longer if nothing is given. */
  async keep(keeps?: Keeps): Promise<void> {
    const { page, plates = 0, ruled = false } = keeps ?? {};
    const next = page && (await Plates.make(this.tray, page, this.#structs, plates, ruled));
    this.#plates?.destroy();
    this.#plates = next || undefined;
  }

  /** The plates that it keeps, if any. */
  get plates(): Plates | undefined {
    return this.#plates;
  }

  /**
   * Draws a picture so many pixels wide and high. `pace` says how many plates it may make for it. What it gives back is how
   * many are still missing. Until they are there, coarser ones stand in, and the picture should be drawn again.
   */
  paint(target: GPUTextureView, width: number, height: number, picture: Picture, pace: Pace = PACE): number {
    this.#resize(width, height);
    this.#rooms.clear();
    this.#things.clear();
    const { room, things } = picture;
    // the plates hold the ground as a page, and what stands still on it
    const plates = room.flat === 1 ? this.#plates : undefined;
    const still = plates ? things.filter((t) => t.still) : [];
    const lively = plates ? things.filter((t) => !t.still) : things;
    const plan = plates?.plan(room, [width, height], { on: (place) => keyOf(plates, still, place) }, pace);

    const view = this.#writeRoom(picture, room, [width, height]);
    const own = new Map(things.map((t, i) => [t, this.#writeThing(picture, room, height, t, i + 1)]));
    const orders = (plan?.make ?? []).map((order) => {
      const on = still.filter((t) => plates!.page.touches(order.place, t.still!.at, t.still!.reach));
      const high = on.reduce((sum, t) => sum + (t.still!.at[2] ?? 0), 0) / Math.max(on.length, 1);
      const at = plates!.page.room(room.in, order.place, high);
      const size = [DOTS + 2 * SPARE, plates!.page.rows + 2 * SPARE] as const;
      return {
        order,
        room: this.#writeRoom(picture, at, size),
        things: on.map((t) => ({ t, at: this.#writeThing(picture, at, size[1], t, things.indexOf(t) + 1) })),
      };
    });
    const [rooms, all] = [this.#rooms.send(), this.#things.send()];
    this.#last = [rooms, all];

    const encoder = this.#device.createCommandEncoder();
    const lay = (
      pass: GPURenderPassEncoder,
      at: number,
      list: Iterable<readonly [Drawn, number]>,
      to: For,
    ) => {
      pass.setBindGroup(0, rooms, [at]);
      for (const [t, offset] of list) {
        pass.setBindGroup(1, all, [offset]);
        t.brush.draw(pass, to);
      }
    };
    for (const [i, to] of (['lamp', 'above'] as const).entries()) {
      const layer = this.#shade.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 });
      const pass = encoder.beginRenderPass({
        ...this.timer.pass(i ? 'the sky from above' : 'shadows'),
        colorAttachments: [],
        depthStencilAttachment: {
          ...{ view: layer, depthClearValue: 0 },
          ...{ depthLoadOp: 'clear', depthStoreOp: 'store' },
        },
      });
      lay(pass, view, own, to);
      pass.end();
    }
    for (const { order, room: at, things: on } of orders) {
      const pass = encoder.beginRenderPass(plates!.laying(this.timer.pass('laying plates')));
      lay(
        pass,
        at,
        on.map((o) => [o.t, o.at] as const),
        'plate',
      );
      pass.end();
      plates!.finish(
        encoder,
        order,
        (p) => p.setBindGroup(0, rooms, [at]),
        () => this.timer.pass('finishing plates'),
      );
    }
    const laying = encoder.beginRenderPass({
      ...this.timer.pass('laying down'),
      colorAttachments: this.#layers.map((t) => ({
        ...{ view: t.createView(), loadOp: 'clear' as const, storeOp: 'store' as const },
      })),
      depthStencilAttachment: {
        ...{ view: this.#depth!.createView(), depthClearValue: 0 },
        ...{ depthLoadOp: 'clear', depthStoreOp: 'store' },
      },
    });
    laying.setBindGroup(0, rooms, [view]);
    plates?.lay(laying);
    lay(
      laying,
      view,
      lively.map((t) => [t, own.get(t)!] as const),
      'screen',
    );
    laying.end();
    const last = encoder.beginRenderPass({
      ...this.timer.pass('light and ink'),
      colorAttachments: [{ view: target, loadOp: 'clear', storeOp: 'store' }],
    });
    last.setPipeline(this.#ink);
    last.setBindGroup(0, rooms, [view]);
    last.setBindGroup(1, this.#laid!);
    last.draw(3);
    last.end();
    const timed = this.timer.end(encoder);
    this.#device.queue.submit([encoder.finish()]);
    timed();
    return plan?.left ?? 0;
  }

  /** Writes down a room, and says where in the row it lies. */
  #writeRoom(
    { now, light, shaded, hollow }: Picture,
    r: Room,
    [width, height]: readonly [number, number],
  ): number {
    const { at, bytes } = this.#rooms.add(this.#structs.get('Room').size);
    const suns = shadeOf(light.sun, shaded);
    const above = shadeOf([0, 0, 1], shaded);
    const fine = Math.max(1, height / 900);
    this.#structs.write(bytes, at, 'Room', {
      ...{ clip: clipOf(r), right: r.right, up: r.up, toward: r.toward, near: r.near },
      ...{ wide: r.wide, high: r.high, deep: r.deep, size: [width, height] },
      ...{ sun: light.sun, sunlight: light.sunlight, sky: light.sky, exposure: light.exposure },
      ...{ night: light.night, fine, beat: now.beat, metres: r.pose.by, base: r.globe?.at[2] ?? 0 },
      ...{ dot_: [suns.dot, above.dot], reach: [0, hollow] },
      ...this.#paper(r, [width, height], fine),
    });
    const { at: shade } = this.#structs.get('Room').fields.get('shade')!;
    for (const [i, v] of [...suns.matrix, ...above.matrix].entries())
      bytes.setFloat32(at + shade + i * 4, v, true);
    return at;
  }

  /** Where the paper lies under a picture. On the page it lies still on the ground. */
  #paper(r: Room, size: readonly [number, number], fine: number) {
    if (r.flat < 1 || !this.#plates) return paperAt(0, 0, 1, 150 * fine);
    const { right, ahead, half, pixel } = this.#plates.page.seen(r, size);
    return paperAt(right - half[0], (ahead + half[1]) * this.#plates.page.slant, pixel, 150 * fine);
  }

  /** Writes down what is true of a thing in a room, and says where in the row it lies. */
  #writeThing({ now, light }: Picture, room: Room, height: number, thing: Drawn, number: number): number {
    const { brush, state } = thing;
    const { at, bytes } = this.#things.add(brush.size);
    const pose = thing.pose(room);
    const metres = pose.by * room.pose.by;
    const back = (v: Vec3): Vec3 => into(pose.axes, v);
    const sun = back(light.sun);
    const from = back([-pose.at[0], -pose.at[1], -pose.at[2]]).map((v) => v / pose.by) as unknown as Vec3;
    const behind = back(room.toward);
    const off = room.near > 0 ? 1 / room.near / pose.by : 0;
    brush.structs.write(bytes, at, 'Its', {
      thing: {
        ...{ scale: pose.by, metres, number },
        now: {
          ...{ pace: now.pace, shutter: now.shutter, beat: now.beat, stands: now.stands },
          ...{ across: now.across, here: 1, size: pose.by * height * room.high },
        },
        eye: {
          at: from.map((v, k) => v - behind[k]! * off),
          ...{ pixel: pixelOf(room, height) * (room.near > 0 ? room.near : 1 / pose.by) },
          ...{ toward: behind, unit: metres, up: back(room.up), parallel: room.near > 0 ? 0 : 1 },
        },
        lamp: { toward: sun, light: light.sunlight, at: sun.map((v) => v * 1e6), wide: 0.004_65 },
      },
      state,
    });
    const o = at + brush.structs.get('Thing').fields.get('out_')!.at;
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 3; k++)
        bytes.setFloat32(o + (row * 4 + k) * 4, pose.axes[k]![row]! * pose.by, true);
      bytes.setFloat32(o + (row * 4 + 3) * 4, pose.at[row]!, true);
    }
    return at;
  }
}

/** What is seen on a plate, and what each thing there looks like. */
const keyOf = (plates: Plates, still: readonly Drawn[], place: Place): string =>
  still
    .flatMap((t, i) =>
      plates.page.touches(place, t.still!.at, t.still!.reach) ? [`${i}:${t.still!.key}`] : [],
    )
    .join(' ');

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
