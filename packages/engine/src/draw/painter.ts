import type { Maps, Moment, Now, Vec3 } from '@hkp/contract';
import { Gas, MOST } from '../gas/gas.ts';
import { Atlas } from '../globe/atlas.ts';
import { type Sight, sightOf } from '../globe/seen.ts';
import { into, less, long, type Pose, unit } from '../maths.ts';
import { DOTS, SPARE } from '../page/page.ts';
import { type Keeps, type Left, NOTHING_LEFT, Plates, type Shown } from '../page/plates.ts';
import { clipOf, type Room } from '../where/room.ts';
import type { Pace } from './budget.ts';
import { chanceOnChip, paperAt } from './chance.ts';
import type { Drawn, Still } from './drawn.ts';
import { Glow } from './glow.ts';
import { compiled, DEPTH, type For, type InView, LAYERS, type Ready, SHADES, type Tray } from './part.ts';
import { PAGE } from './pens.ts';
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
  /**
   * The lamp itself, where it stands so near that its light is not the same everywhere, as a star in its own disc of dust.
   * All of it is told in the room, and `light` is what arrives at a distance of 1.
   */
  readonly lamp?: { readonly at: Vec3; readonly radius: number; readonly light: Vec3 } | undefined;
}

/** All that a picture follows from. */
export interface Picture {
  readonly room: Room;
  readonly now: Now;
  readonly light: Daylight;
  /** What moves by the clock, or is not on the ground. It is drawn anew for every picture. */
  readonly things: readonly Drawn[];
  /** What stands still on the ground, and perhaps what comes after it. */
  readonly shown?: Shown | undefined;
  /**
   * What the picture of the shade has to hold: half its width and depth on the ground, and how low and how high things
   * stand there, in the room. Without it nothing throws a shadow, and nothing takes the sky from anything.
   */
  readonly shaded?:
    | { readonly half: readonly [number, number]; readonly low: number; readonly high: number }
    | undefined;
  /** How far away the walls and roofs are that take the sky from a spot, in the room. 0 where there is no sky. */
  readonly hollow: number;
}

const PACE: Pace = { most: 4, next: 1 };
const NO_MAPS: Maps = { at: () => undefined };
/** How many dots the pictures of the shade are wide. */
const SHADE = 2048;

/**
 * Draws pictures. A picture follows from what it is given, and from nothing else. Near the ground it may keep what it has
 * laid down before, but only as long as laying it down again would give the same.
 */
export class Painter {
  readonly tray: Tray;
  readonly timer: Timer;
  readonly #device: GPUDevice;
  readonly #ink: GPURenderPipeline;
  /** The same, for a page that something is drawn over before it is shown. */
  readonly #under: GPURenderPipeline;
  readonly #glow: Glow;
  readonly #gas: Gas;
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
  readonly #compare: GPUSampler;
  /** How many bytes the layers take. */
  #bytes = 0;

  private constructor(
    tray: Tray,
    [ink, under]: readonly GPURenderPipeline[],
    glow: Glow,
    gas: Gas,
    layout: GPUBindGroupLayout,
  ) {
    const { device } = tray;
    this.tray = tray;
    this.#device = device;
    this.#ink = ink!;
    this.#under = under!;
    this.#glow = glow;
    this.#gas = gas;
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
      // two for what stands there now, and two for the next date
      ...{ size: [SHADE, SHADE, 4], format: SHADES },
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });
    this.#compare = device.createSampler({
      ...{ magFilter: 'linear', minFilter: 'linear' },
      compare: 'greater-equal',
    });
  }

  /** `finest` is how many metres the finest dot is wide, and `maps` is where measured maps come from. */
  static async make(
    device: GPUDevice,
    format: GPUTextureFormat,
    { finest = 0, maps = NO_MAPS }: { readonly finest?: number; readonly maps?: Maps } = {},
  ): Promise<Painter> {
    const { VERTEX, FRAGMENT, COMPUTE } = GPUShaderStage;
    const all = VERTEX | FRAGMENT | COMPUTE;
    const room = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: all, buffer: { type: 'uniform', hasDynamicOffset: true } },
        { binding: 1, visibility: all, sampler: { type: 'filtering' } },
        { binding: 2, visibility: all, sampler: { type: 'filtering' } },
        { binding: 3, visibility: all, texture: { sampleType: 'float' } },
      ],
    });
    const thing = device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: all, buffer: { type: 'uniform', hasDynamicOffset: true } }],
    });
    const seen = device.createBindGroupLayout({
      entries: [0, 1].map((binding) => ({ binding, visibility: VERTEX | FRAGMENT, texture: {} })),
    });
    const solids = device.createBindGroupLayout({
      entries: [{ binding: 0, visibility: FRAGMENT, texture: { sampleType: 'depth' } }],
    });
    const tray: Tray = { device, finest, room, thing, atlas: new Atlas(device, maps), seen, solids };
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
    const { RED, GREEN, BLUE, ALL } = GPUColorWrite;
    const COLOUR = RED | GREEN | BLUE;
    const inks = [format, PAGE].map((to) =>
      device.createRenderPipelineAsync({
        layout: device.createPipelineLayout({ bindGroupLayouts: [room, layout] }),
        vertex: { module, entryPoint: 'whole' },
        fragment: {
          module,
          entryPoint: 'ink',
          targets: [{ format: to, writeMask: to === PAGE ? COLOUR : ALL }],
        },
      }),
    );
    const [ink, glow, gas] = await Promise.all([
      Promise.all(inks),
      Glow.make(device, room, format),
      Gas.make(tray),
    ]);
    return new Painter(tray, ink, glow, gas, layout);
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
    this.#bytes = width * height * 4 * (LAYERS.length + 1);
    this.#laid = this.#device.createBindGroup({
      layout: this.#layout,
      entries: [
        ...[...this.#layers, this.#depth].map((t, binding) => ({ binding, resource: t.createView() })),
        { binding: 5, resource: this.#shade.createView({ dimension: '2d-array' }) },
        { binding: 6, resource: this.#compare },
      ],
    });
  }

  /** How many bytes the pictures take that grow with the screen. */
  get bytes(): number {
    return this.#bytes + this.#glow.bytes + this.#gas.bytes;
  }

  /** What the last picture was laid down in: the layers, and how far away everything is. */
  get laid(): readonly GPUTexture[] {
    return this.#depth ? [...this.#layers, this.#depth] : [];
  }

  /** What the last gas was seen on. */
  get gas(): Gas {
    return this.#gas;
  }

  /** From now on it keeps the page near the ground in plates, or no longer if nothing is given. */
  async keep(keeps?: Keeps): Promise<void> {
    const next = keeps && (await Plates.make(this.tray, keeps, this.#structs));
    this.#plates?.destroy();
    this.#plates = next || undefined;
  }

  /** The plates that it keeps, if any. */
  get plates(): Plates | undefined {
    return this.#plates;
  }

  /**
   * Draws a picture so many pixels wide and high. `pace` says how much it may lay down for plates while it is at it. What it
   * gives back is what is not done yet. Until then coarser plates stand in, and the picture should be drawn again.
   */
  paint(target: GPUTextureView, width: number, height: number, picture: Picture, pace: Pace = PACE): Left {
    this.#resize(width, height);
    this.#rooms.clear();
    this.#things.clear();
    const { room, shown, light, shaded } = picture;
    // plates hold the ground as a page. While it is still a ball, or if none are kept, all of it is drawn anew
    const plates = room.flat === 1 && shown ? this.#plates : undefined;
    const plan = plates?.plan(room, [width, height], shown!, pace);
    const [still, later = []] = [shown?.ground.things ?? [], shown?.next?.ground.things];
    const make = (plan?.make ?? []).map((laying) => ({ laying, on: laying.ground.on(laying.place).things }));
    const brushes = new Set(
      [picture.things, still, later, ...make.map((m) => m.on)].flat().map((t) => t.brush),
    );
    this.tray.atlas.begin();
    for (const b of brushes) b.begin?.();

    const size = [width, height] as const;
    const suns: Shades = {
      ...(shaded && { lamp: shadeOf(light.sun, shaded) }),
      ...(shaded && picture.hollow > 0 && { above: shadeOf([0, 0, 1], shaded) }),
    };
    const view = this.#writeRoom(picture, room, size, suns);
    const sees: Sees = {
      screen: [sightOf(room), pixelOf(room, height)],
      ...(suns.lamp && { lamp: [suns.lamp.sight, suns.lamp.dot] }),
      ...(suns.above && { above: [suns.above.sight, suns.above.dot] }),
    };
    const write = (things: readonly Drawn[], from: number, by = sees) =>
      things.map((t, i) => this.#writeThing(picture, room, height, t, from + i, by));
    const lively = write(picture.things, 1);
    // what lies on plates is not drawn on the screen, but it still throws its shadow
    const standing = write(still, FIRST, plates ? { ...sees, screen: undefined } : sees);
    // for the shade of the next date
    const coming = shown?.next ? write(later, FIRST, { ...sees, screen: undefined }) : [];
    const layings = make.map(({ laying, on }) => {
      const { ground, place, aside } = laying;
      const high = on.reduce((sum, t) => sum + (t.at[2] ?? 0), 0) / Math.max(on.length, 1);
      const at = plates!.page.room(room.in, place, high);
      const dots = [DOTS + 2 * SPARE, plates!.page.rows + 2 * SPARE] as const;
      const by: Sees = { plate: [sightOf(at), pixelOf(at, dots[1])] };
      const number = (t: Still) => FIRST + ground.things.indexOf(t);
      return {
        laying,
        room: this.#writeRoom(picture, at, dots, suns, aside),
        things: on.map((t) => this.#writeThing(picture, at, dots[1], t, number(t), by, turnOf(t.name))),
      };
    });
    const [rooms, all] = [this.#rooms.send(), this.#things.send()];
    for (const b of brushes) b.send?.();
    this.tray.atlas.fetch();

    const encoder = this.#device.createCommandEncoder();
    const lay = (pass: GPURenderPassEncoder, at: number, list: readonly Written[], to: For) => {
      pass.setBindGroup(0, rooms, [at]);
      for (const { thing, at: offset, seen } of list) {
        pass.setBindGroup(1, all, [offset]);
        thing.brush.draw(pass, to, seen[to]);
      }
    };
    const ready = (t: Drawn, offset: number): Ready => ({
      ...{ encoder, now: picture.now, state: t.state, timer: this.timer },
      bind: (pass) => {
        pass.setBindGroup(0, rooms, [view]);
        pass.setBindGroup(1, all, [offset]);
      },
    });
    for (const { thing: t, at } of lively) t.brush.work?.(ready(t, at));
    for (const [date, there] of (shown?.next ? [standing, coming] : [standing]).entries())
      for (const [i, to] of SUNS.entries()) {
        if (!suns[to]) continue;
        const own = { dimension: '2d', baseArrayLayer: date * 2 + i, arrayLayerCount: 1 } as const;
        const pass = encoder.beginRenderPass({
          ...this.timer.pass(i ? 'the sky from above' : 'shadows'),
          colorAttachments: [],
          depthStencilAttachment: {
            ...{ view: this.#shade.createView(own), depthClearValue: 0 },
            ...{ depthLoadOp: 'clear', depthStoreOp: 'store' },
          },
        });
        lay(pass, view, [...lively, ...there], to);
        pass.end();
      }
    for (const { laying, room: at, things } of layings) {
      const { press, stack } = plates!;
      const pass = encoder.beginRenderPass(press.laying(this.timer.pass('laying plates')));
      lay(pass, at, things, 'plate');
      pass.end();
      press.run(
        ...[encoder, laying, laying.layer === undefined ? undefined : stack.into(laying.layer)],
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
    lay(laying, view, plates ? lively : [...lively, ...standing], 'screen');
    laying.end();
    // what shines on a dark page throws light on it, and a pen draws over the page before it is shown
    const over = lively.filter(({ thing }) => thing.brush.over);
    // of more clouds than can be joined, the ones that fill the most of the picture are seen
    const gas = lively
      .filter(({ thing }) => thing.brush.gas)
      .map((w) => [w, w.thing.pose(room)] as const)
      .toSorted(([, a], [, b]) => b.by / farOf(room, b.at) - a.by / farOf(room, a.at))
      .slice(0, MOST)
      .map(([w]) => w);
    const glows = light.night > 0 && [...lively, ...standing].some(({ thing }) => thing.brush.glows);
    const page = over.length || gas.length || glows ? this.#glow.page(width, height) : undefined;
    const last = encoder.beginRenderPass({
      ...this.timer.pass('light and ink'),
      colorAttachments: [{ view: page ?? target, loadOp: 'clear', storeOp: 'store' }],
    });
    last.setPipeline(page ? this.#under : this.#ink);
    last.setBindGroup(0, rooms, [view]);
    last.setBindGroup(1, this.#laid!);
    last.draw(3);
    last.end();
    if (page && (over.length || gas.length)) {
      const own = {
        ...{ encoder, timer: this.timer },
        room: (pass: GPURenderPassEncoder) => pass.setBindGroup(0, rooms, [view]),
      };
      const looks = gas.map(({ thing: t, at }) => (pass: GPURenderPassEncoder) => {
        pass.setBindGroup(1, all, [at]);
        t.brush.draw(pass, 'gas');
      });
      const seen = this.#gas.see(own, size, this.#depth!, looks);
      if (gas.length) this.#gas.wash(own, page, seen);
      for (const { thing: t, at } of over) t.brush.ready?.({ ...ready(t, at), seen });
      if (over.length) {
        const pass = encoder.beginRenderPass({
          ...this.timer.pass('strokes'),
          colorAttachments: [{ view: page, loadOp: 'load', storeOp: 'store' }],
          depthStencilAttachment: { view: this.#depth!.createView(), depthReadOnly: true },
        });
        pass.setBindGroup(3, seen.set);
        lay(pass, view, over, 'over');
        pass.end();
      }
    }
    if (page) this.#glow.show(encoder, target, (p) => p.setBindGroup(0, rooms, [view]), this.timer);
    const timed = this.timer.end(encoder);
    this.#device.queue.submit([encoder.finish()]);
    timed();
    return plan ?? NOTHING_LEFT;
  }

  /** Writes down a room, and says where in the row it lies. */
  #writeRoom(
    { now, light, hollow, shown }: Picture,
    r: Room,
    [width, height]: readonly [number, number],
    suns: Shades,
    aside: readonly [number, number] = [0, 0],
  ): number {
    const { at, bytes } = this.#rooms.add(this.#structs.get('Room').size);
    const fine = Math.max(1, height / 900);
    const clip = clipOf(r);
    // only a plate is ever moved aside, and there the lines of sight run side by side
    clip[12]! += (2 * aside[0]) / width;
    clip[13]! -= (2 * aside[1]) / height;
    this.#structs.write(bytes, at, 'Room', {
      ...{ aside, next: shown?.next?.much ?? 0 },
      ...{ clip, right: r.right, up: r.up, toward: r.toward, near: r.near },
      ...{ wide: r.wide, high: r.high, deep: r.deep, size: [width, height] },
      ...{ sun: light.sun, sunlight: light.sunlight, sky: light.sky, exposure: light.exposure },
      ...{ night: light.night, fine, beat: now.beat, metres: r.pose.by, base: r.globe?.at[2] ?? 0 },
      ...{ dot_: SUNS.map((s) => suns[s]?.dot ?? 0), reach: [0, hollow] },
      ...this.#paper(r, [width, height], fine),
    });
    const { at: shade } = this.#structs.get('Room').fields.get('shade')!;
    const matrices = SUNS.flatMap((s) => suns[s]?.matrix ?? NOWHERE);
    for (const [i, v] of matrices.entries()) bytes.setFloat32(at + shade + i * 4, v, true);
    return at;
  }

  /** Where the paper lies under a picture. On the page it lies still on the ground. */
  #paper(r: Room, size: readonly [number, number], fine: number) {
    if (r.flat < 1 || !this.#plates) return paperAt(0, 0, 1, 150 * fine);
    const { right, ahead, half, pixel } = this.#plates.page.seen(r, size);
    return paperAt(right - half[0], (ahead + half[1]) * this.#plates.page.slant, pixel, 150 * fine);
  }

  /** Writes down what is true of a thing in a room, and finds out what of it is seen there. */
  #writeThing(
    ...[{ now, light }, room, height, thing, number, sees, turn = 0]: [
      ...[Picture, Room, number, Drawn, number, Sees],
      number?,
    ]
  ): Written {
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
        ...{ scale: pose.by, metres, number, turn },
        now: {
          ...{ pace: now.pace, shutter: now.shutter, beat: now.beat, stands: now.stands },
          ...{ across: now.across, here: 1, size: pose.by * height * room.high },
        },
        eye: {
          at: from.map((v, k) => v - behind[k]! * off),
          ...{ pixel: pixelOf(room, height) * (room.near > 0 ? room.near : 1 / pose.by) },
          ...{ toward: behind, unit: metres, up: back(room.up), parallel: room.near > 0 ? 0 : 1 },
        },
        lamp: lampIn(pose, light, sun),
      },
      state,
    });
    const o = at + brush.structs.get('Thing').fields.get('out_')!.at;
    for (let row = 0; row < 3; row++) {
      for (let k = 0; k < 3; k++)
        bytes.setFloat32(o + (row * 4 + k) * 4, pose.axes[k]![row]! * pose.by, true);
      bytes.setFloat32(o + (row * 4 + 3) * 4, pose.at[row]!, true);
    }
    const seen: Partial<Record<For, readonly (InView | undefined)[]>> = {};
    if (brush.see)
      for (const [to, by] of Object.entries(sees) as [For, readonly [Sight, number] | undefined][]) {
        const some = by && brush.see({ thing, room, pose, sight: by[0], pixel: by[1] });
        if (some) seen[to] = some;
      }
    return { thing, at, seen };
  }
}

/** Who looks at something, and how wide a pixel is there, for each kind of picture. */
type Sees = Readonly<Partial<Record<For, readonly [Sight, number] | undefined>>>;
/** A thing, where in the row lies what was written down of it, and what of it is seen in each kind of picture. */
interface Written {
  readonly thing: Drawn;
  readonly at: number;
  readonly seen: Readonly<Partial<Record<For, readonly (InView | undefined)[]>>>;
}

/** How far a place in the room is from the eye. Where lines of sight run side by side, everything is equally far. */
const farOf = (room: Room, at: Vec3): number =>
  room.near > 0
    ? Math.max(long(less(at, room.toward.map((v) => -v / room.near) as unknown as Vec3)), 1e-9)
    : 1;

/** The lamp, as a thing in the room has it. */
const lampIn = ({ at, axes, by }: Pose, { lamp, sunlight }: Daylight, sun: Vec3) => {
  if (!lamp) return { toward: sun, light: sunlight, at: sun.map((v) => v * 1e6), wide: 0.004_65 };
  const its = into(axes, less(lamp.at, at)).map((v) => v / by) as unknown as Vec3;
  const far = Math.max(long(its), 1);
  return {
    ...{ at: its, radius: lamp.radius / by, toward: unit(its) },
    // what arrives in the middle of it, or at a distance of 1 where the lamp stands inside it
    light: lamp.light.map((v) => v / (far * by) ** 2),
    wide: lamp.radius / by / far,
  };
};

/** What stands on the ground has numbers of its own, so that it keeps them whatever else is there. */
const FIRST = 1024;

/** When a thing changes while one date gives way to the next, from 0 to 1. It follows from its name. */
const turnOf = (name: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca77);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
};

/** How wide a pixel is at the middle of the room. */
const pixelOf = (r: Room, height: number): number => 2 / (r.high * height);

/** The two pictures of shade: what the lamp sees, and what is seen from straight above. */
const SUNS = ['lamp', 'above'] as const;
type Shades = Readonly<Partial<Record<(typeof SUNS)[number], Shade>>>;
/** One of them: how it is taken, and how wide a dot of it is. */
interface Shade {
  readonly matrix: readonly number[];
  readonly dot: number;
  readonly sight: Sight;
}

/**
 * How the lamp sees the part of the ground that is on the picture. What it shades is flat ground and what stands on it, so
 * the lower the lamp stands, the flatter its picture may be, and no dot is lost on what nobody sees.
 */
const shadeOf = (sun: Vec3, { half: [w, d], low, high }: NonNullable<Picture['shaded']>): Shade => {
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
  // what stands farther towards the lamp than this is put at its near end, so it throws its shadow all the same
  const deep = 2 + 2 * long([w, d, high]);
  const last = [z[0] / (2 * deep), z[1] / (2 * deep), z[2] / (2 * deep), 0.5];
  const all = [rows[0]!.row, rows[1]!.row, last, [0, 0, 0, 1]];
  const [across, up] = rows.map(({ row }) => row as unknown as [...Vec3, number]);
  return {
    matrix: [0, 1, 2, 3].flatMap((c) => all.map((row) => row[c]!)),
    dot: Math.max(rows[0]!.step, rows[1]!.step),
    sight: { x: across!, y: up!, toward: [-z[0], -z[1], -z[2]], near: 0 },
  };
};
/** Puts every spot beside the picture of the shade, where nothing is ever shaded. */
const NOWHERE = [...new Array<number>(12).fill(0), 2, 2, 0, 1] as const;

/** What moves by the clock stands still in a held picture. */
export const heldNow = (when: Moment, across: number, at: Vec3, frame: string): Now => ({
  ...{ in: frame, at, across, when, pace: 0, covers: [when, when], shutter: 0, beat: 0, stands: 1 },
});
