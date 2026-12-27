import { leanOf } from '@hkp/contract';
import { compiled, DEPTH, LAYERS, RAW, type Tray } from '../draw/brush.ts';
import type { Structs } from '../draw/struct.ts';
import { type Fixed, pageShader, plateShader } from '../draw/words.ts';
import type { Room } from '../where/room.ts';
import { DOTS, nameOf, type Page, type Place, RIM, SPARE } from './page.ts';

/** How far from an outline its distance is still known, in dots. */
const NEAREST = 3.4;
/** How many plates the page can be laid from at once. */
const MOST = 512;
/** What a finished plate is made of. See `Plate` in `plate.wgsl`. */
const KEPT: readonly GPUTextureFormat[] = ['rgba8unorm-srgb', 'rg32uint', 'rgba8unorm'];
const RULE: GPUTextureFormat = 'rgba16uint';
/** How many bytes a dot takes in each of them. */
const WEIGHS = { kept: 16, rule: 8 };

/** A plate that is there. */
interface Kept {
  readonly place: Place;
  /** What it was made of. When that is something else now, the plate is out of date. */
  readonly key: string;
  /** Where it is in the stack, or less than 0 when nothing stands there and nothing has to be kept. */
  readonly layer: number;
  /** The last picture that it was wanted for. */
  used: number;
}

/** How many plates may be made for a picture: of those that are seen in it, and of those that may be seen next. */
export interface Pace {
  readonly most: number;
  readonly next: number;
}

/** What has to be laid down for one plate. */
export interface Order {
  readonly place: Place;
  readonly layer: number;
}

interface Pipes {
  /** Finds the edges of all that is on a plate. */
  readonly pairs: GPURenderPipeline;
  /** Finds where they crowd each other. */
  readonly crowd: GPURenderPipeline;
  /** Finishes a plate. */
  readonly plate: GPURenderPipeline;
  /** Lay the page down from plates. */
  readonly lay: GPURenderPipeline;
}

/** What the plates have to know of all that stands on the ground. */
export interface Standing {
  /** Which things are seen on a plate, and from when they are as they are. It is empty when there is nothing. */
  readonly on: (place: Place) => string;
}

/**
 * Keeps the page near the ground. Each square of it is laid down once, when it comes into view, and then the page is laid
 * from these plates for as long as nothing on them changes. How much there is on the ground does not matter then: moving
 * over a city costs as little as moving over a field.
 *
 * A plate holds no light, no shadow and no ink, only what they follow from. So any hour of any day can fall on it, and its
 * lines are right from every height.
 */
export class Plates {
  readonly page: Page;
  /** How many plates it can keep. */
  readonly room: number;
  readonly #tray: Tray;
  readonly #structs: Structs;
  readonly #kept = new Map<string, Kept>();
  readonly #free: number[];
  readonly #raw: readonly GPUTexture[];
  readonly #rawDepth: GPUTexture;
  readonly #pairs: GPUTexture;
  readonly #crowd: GPUTexture;
  readonly #stack: readonly GPUTexture[];
  readonly #rule: GPUTexture;
  readonly #ruled: boolean;
  readonly #pipes: Pipes;
  readonly #sets: {
    readonly raw: GPUBindGroup;
    readonly pairs: GPUBindGroup;
    readonly both: GPUBindGroup;
    readonly page: GPUBindGroup;
  };
  readonly #sheets: GPUBuffer;
  readonly #bytes: DataView;
  #picture = 0;
  readonly bytes: number;

  private constructor(tray: Tray, page: Page, structs: Structs, count: number, ruled: boolean, pipes: Pipes) {
    const { device } = tray;
    this.#tray = tray;
    this.page = page;
    this.room = count;
    this.#structs = structs;
    this.#ruled = ruled;
    this.#pipes = pipes;
    this.#free = Array.from({ length: count }, (_, i) => count - 1 - i);
    const { RENDER_ATTACHMENT, TEXTURE_BINDING, COPY_SRC } = GPUTextureUsage;
    const usage = RENDER_ATTACHMENT | TEXTURE_BINDING | COPY_SRC;
    const raw: [number, number] = [DOTS + 2 * SPARE, page.rows + 2 * SPARE];
    const make = (format: GPUTextureFormat) => device.createTexture({ size: raw, format, usage });
    this.#raw = RAW.map(make);
    this.#rawDepth = make(DEPTH);
    this.#pairs = make('rgba8unorm');
    this.#crowd = device.createTexture({ size: raw.map((n) => Math.ceil(n / 4)), format: 'r8unorm', usage });
    const size: [number, number, number] = [DOTS + 2 * RIM, page.rows + 2 * RIM, count];
    this.#stack = KEPT.map((format) => device.createTexture({ size, format, usage }));
    this.#rule = device.createTexture({ size: ruled ? size : [1, 1, 1], format: RULE, usage });
    this.bytes = size[0] * size[1] * count * (WEIGHS.kept + (ruled ? WEIGHS.rule : 0)) + raw[0] * raw[1] * 32;
    const { size: bytes } = structs.get('Sheets');
    this.#bytes = new DataView(new ArrayBuffer(bytes));
    this.#sheets = device.createBuffer({
      ...{ size: bytes, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST },
    });
    const set = (pipe: GPURenderPipeline, group: number, entries: readonly GPUBindingResource[]) =>
      device.createBindGroup({
        layout: pipe.getBindGroupLayout(group),
        entries: entries.map((resource, binding) => ({ binding, resource })),
      });
    const stacked = { dimension: '2d-array' } as const;
    this.#sets = {
      raw: set(
        pipes.plate,
        1,
        this.#raw.map((t) => t.createView()),
      ),
      pairs: set(pipes.crowd, 2, [this.#pairs.createView()]),
      both: set(pipes.plate, 2, [this.#pairs.createView(), this.#crowd.createView()]),
      page: set(pipes.lay, 1, [
        { buffer: this.#sheets },
        ...[...this.#stack, this.#rule].map((t) => t.createView(stacked)),
      ]),
    };
  }

  /** `count` says how many plates are kept, and `ruled` whether anything on them has lines that follow a rule of their own. */
  static async make(
    tray: Tray,
    page: Page,
    structs: Structs,
    count: number,
    ruled: boolean,
  ): Promise<Plates> {
    const { device } = tray;
    const seen = GPUShaderStage.FRAGMENT;
    const pictures = (
      kinds: readonly GPUTextureSampleType[],
      viewDimension: GPUTextureViewDimension,
      from = 0,
    ) =>
      kinds.map((sampleType, i) => ({
        binding: i + from,
        visibility: seen,
        texture: { sampleType, viewDimension },
      }));
    const layout = (entries: GPUBindGroupLayoutEntry[]) => device.createBindGroupLayout({ entries });
    const raw = layout(pictures(['float', 'float', 'uint', 'unfilterable-float', 'float', 'uint'], '2d'));
    const [pairs, both] = [layout(pictures(['float'], '2d')), layout(pictures(['float', 'float'], '2d'))];
    const sheets = layout([
      { binding: 0, visibility: seen, buffer: { type: 'uniform' } },
      ...pictures(['float', 'uint', 'float', 'uint'], '2d-array', 1),
    ]);
    const all: Fixed = {
      ...{ DOTS, ROWS: page.rows, RIM, SPARE: SPARE - RIM, NEAREST, RULED: ruled ? 1 : 0 },
      ...{ SLANT: page.slant, LEAN: leanOf(page.angle) },
    };
    const [makes, lays] = await Promise.all([
      compiled(device, plateShader(all)),
      compiled(device, pageShader(all)),
    ]);
    const pipe = (
      module: GPUShaderModule,
      entryPoint: string,
      bindGroupLayouts: GPUBindGroupLayout[],
      formats: readonly GPUTextureFormat[],
      more: Partial<GPURenderPipelineDescriptor> = {},
    ) =>
      device.createRenderPipelineAsync({
        layout: device.createPipelineLayout({ bindGroupLayouts }),
        vertex: { module, entryPoint: 'whole' },
        fragment: { module, entryPoint, targets: formats.map((format) => ({ format })) },
        ...more,
      });
    const over: GPUDepthStencilState = { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' };
    const [edges, crowd, plate, lay] = await Promise.all([
      pipe(makes, 'pairs', [tray.room, raw], ['rgba8unorm']),
      pipe(makes, 'crowd', [tray.room, raw, pairs], ['r8unorm']),
      pipe(makes, 'plate', [tray.room, raw, both], ruled ? [...KEPT, RULE] : KEPT),
      pipe(lays, 'lay', [tray.room, sheets], LAYERS, { depthStencil: over }),
    ]);
    return new Plates(tray, page, structs, count, ruled, { pairs: edges, crowd, plate, lay });
  }

  /**
   * Works out which plates a view is laid from, and which of them have to be made for it. It asks for no more than `most`
   * at a time. For what is not ready yet a coarser plate stands in, so there is never a hole. When all is there, it asks for
   * as many as `next` of those that lie just outside, or that a closer view would need. `left` says how many are still
   * missing.
   */
  plan(
    view: Room,
    size: readonly [number, number],
    standing: Standing,
    { most, next }: Pace,
  ): { readonly make: readonly Order[]; readonly left: number } {
    const { page } = this;
    const picture = ++this.#picture;
    const seen = page.seen(view, size);
    // on a large screen all lines are broader, so its dots may be larger too
    const dot = Math.max(1, (Math.min(...size) / 900) * 0.6);
    const { level, much } = page.level(seen.pixel * dot, this.#tray.finest, view.globe!.at[1]);
    const sheets = much < 1 && level > 1 ? [level, level - 1] : [level];
    /** The plates of a level under a part of the ground that is so many times as wide as the view, from the middle out. */
    const placesOf = (l: number, times = 1): Place[] => {
      const half = [seen.half[0] * times, seen.half[1] * times] as const;
      const { i, j, across, along } = page.under({ ...seen, half }, l);
      const n = 2 ** l;
      const from = (p: Place): number =>
        Math.hypot((p.i + 0.5) / n - seen.right, ((p.j + 0.5) / n - seen.ahead) * page.slant);
      return Array.from({ length: across * along }, (_, k) => ({
        ...{ level: l, i: i + (k % across), j: j + Math.floor(k / across) },
      })).sort((a, b) => from(a) - from(b));
    };
    // first a coarse one everywhere, then what is seen, and at last what may be seen next
    const wanted = [placesOf(Math.max(1, level - 3)), ...sheets.map((l) => placesOf(l))].flat();
    const make: Order[] = [];
    let left = 0;
    const ask = (place: Place, many: number): void => {
      const name = nameOf(place);
      const key = standing.on(place);
      const have = this.#kept.get(name);
      if (have) have.used = picture;
      if (have?.key === key) return;
      if (!key) {
        if (have && have.layer >= 0) this.#free.push(have.layer);
        this.#kept.set(name, { place, key, layer: -1, used: picture });
        return;
      }
      if (make.length >= many) {
        left++;
        return;
      }
      const layer = have && have.layer >= 0 ? have.layer : this.#layer(picture);
      if (layer === undefined) return;
      this.#kept.set(name, { place, key, layer, used: picture });
      make.push({ place, layer });
    };
    for (const place of wanted) ask(place, most);
    if (!make.length && !left)
      for (const place of [...placesOf(level, 1), ...placesOf(level + 1)]) ask(place, next);
    this.#write(view, size, sheets, much);
    return { make, left };
  }

  /** A free place in the stack. If there is none, the plate that nobody has asked for the longest makes room. */
  #layer(picture: number): number | undefined {
    const free = this.#free.pop();
    if (free !== undefined) return free;
    let last: Kept | undefined;
    for (const k of this.#kept.values())
      if (k.layer >= 0 && k.used < picture && (!last || k.used < last.used)) last = k;
    if (!last) return undefined;
    this.#kept.delete(nameOf(last.place));
    return last.layer;
  }

  /** The plate that shows a square, or the nearest coarser one, and where the square lies in it. */
  #shown({ level, i, j }: Place): readonly number[] {
    for (let k = 0; k < level && k < 12; k++) {
      const n = 2 ** k;
      const own = { level: level - k, i: Math.floor(i / n), j: Math.floor(j / n) };
      const kept = this.#kept.get(nameOf(own));
      if (!kept) continue;
      if (kept.layer < 0) return NOTHING;
      return [
        ...[kept.layer, 1 / n, ((i - own.i * n) / n) * DOTS],
        (((own.j + 1) * n - (j + 1)) / n) * this.page.rows,
      ];
    }
    return NOTHING;
  }

  #write(view: Room, size: readonly [number, number], sheets: readonly number[], much: number): void {
    const { page } = this;
    const seen = page.seen(view, size);
    const [sheet, plates] = [this.#structs.get('Sheet'), this.#structs.get('Sheets').fields.get('plates')!];
    let first = 0;
    for (const [s, level] of sheets.entries()) {
      const { i, j, across, along } = page.under(seen, level);
      const n = 2 ** level;
      // the first plate is the one at the top left
      const top = j + along;
      const corner = [
        ((seen.right - seen.half[0]) * n - i) * DOTS,
        (top - (seen.ahead + seen.half[1]) * n) * page.rows,
      ];
      const [x, y] = [i * DOTS, (top * page.rows) / page.slant];
      const slanted = x * SLANTED[0] + y * SLANTED[1];
      this.#structs.write(this.#bytes, s * sheet.size, 'Sheet', {
        ...{
          corner,
          step: seen.pixel * n * DOTS,
          much: sheets.length > 1 ? much : 1,
          across,
          down: along,
          first,
        },
        ...{ metres: view.globe!.wide / n / DOTS, slanted: slanted - Math.floor(slanted / ROUND) * ROUND },
      });
      for (let k = 0; k < across * along && first < MOST; k++, first++) {
        const place = { level, i: i + (k % across), j: top - 1 - Math.floor(k / across) };
        for (const [c, v] of this.#shown(place).entries())
          this.#bytes.setFloat32(plates.at + first * 16 + c * 4, v, true);
      }
    }
    this.#tray.device.queue.writeBuffer(this.#sheets, 0, this.#bytes.buffer as ArrayBuffer);
  }

  /** The pass that lays down all that is seen on a plate. */
  laying(more: Partial<GPURenderPassDescriptor>): GPURenderPassDescriptor {
    return {
      colorAttachments: this.#raw.map((t) => ({
        ...{ view: t.createView(), loadOp: 'clear' as const, storeOp: 'store' as const },
      })),
      depthStencilAttachment: {
        ...{ view: this.#rawDepth.createView(), depthClearValue: 0 },
        ...{ depthLoadOp: 'clear', depthStoreOp: 'discard' },
      },
      ...more,
    };
  }

  /** Finishes a plate, once everything on it has been laid down. `room` binds the room of the plate. */
  finish(
    encoder: GPUCommandEncoder,
    { layer }: Order,
    room: (pass: GPURenderPassEncoder) => void,
    timed: () => Partial<GPURenderPassDescriptor>,
  ): void {
    const run = (
      pipe: GPURenderPipeline,
      to: readonly GPUTextureView[],
      ...sets: readonly GPUBindGroup[]
    ) => {
      const pass = encoder.beginRenderPass({
        ...timed(),
        colorAttachments: to.map((view) => ({ view, loadOp: 'clear', storeOp: 'store' })),
      });
      pass.setPipeline(pipe);
      room(pass);
      for (const [i, set] of sets.entries()) pass.setBindGroup(i + 1, set);
      pass.draw(3);
      pass.end();
    };
    run(this.#pipes.pairs, [this.#pairs.createView()], this.#sets.raw);
    run(this.#pipes.crowd, [this.#crowd.createView()], this.#sets.raw, this.#sets.pairs);
    const stack = this.#ruled ? [...this.#stack, this.#rule] : this.#stack;
    const views = stack.map((t) =>
      t.createView({ dimension: '2d', baseArrayLayer: layer, arrayLayerCount: 1 }),
    );
    run(this.#pipes.plate, views, this.#sets.raw, this.#sets.both);
  }

  /** Lays the page down. The room of the picture has to be bound. */
  lay(pass: GPURenderPassEncoder): void {
    pass.setPipeline(this.#pipes.lay);
    pass.setBindGroup(1, this.#sets.page);
    pass.draw(3);
  }

  destroy(): void {
    const own = [...this.#raw, this.#rawDepth, this.#pairs, this.#crowd, ...this.#stack, this.#rule];
    for (const t of own) t.destroy();
    this.#sheets.destroy();
  }
}
const NOTHING = [-1, 1, 0, 0] as const;
/** The slant of the lines on level ground. The same as in `pen.wgsl`. */
const SLANTED = [0.9056, 0.3522] as const;
/** So many dots go by before the slanted lines are counted anew. It is a power of two, and many lines wide. */
const ROUND = 4096;
