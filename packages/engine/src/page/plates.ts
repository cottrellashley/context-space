import { compiled, DEPTH, LAYERS, type Tray } from '../draw/brush.ts';
import type { Pace } from '../draw/budget.ts';
import type { Structs } from '../draw/struct.ts';
import { pageShader } from '../draw/words.ts';
import { clamp } from '../maths.ts';
import type { Room } from '../where/room.ts';
import type { Ground } from './ground.ts';
import { DOTS, nameOf, type Page, type Place, RIM } from './page.ts';
import { fixedOf, type Laying, Press, spotsOf } from './press.ts';
import { type Kept, Stack } from './stack.ts';

/** How many plates the page can be laid from at once. */
const MOST = 1024;
/** How wide a dot may be on a large screen, in 900ths of its height. All lines are broader there too. */
const COARSE = 0.75;
/** Edges stay sharp when a model is looked at more closely than it was made for. So dots may be so many times finer. */
const SHARPER = 5;

/** What stands on the ground, and what comes after it. */
export interface Shown {
  readonly ground: Ground;
  /** The ground at another date, and how far it has come to take the place of the first, from 0 to 1. */
  readonly next?: { readonly ground: Ground; readonly much: number } | undefined;
  /** What should be made ready, because it comes after all that. */
  readonly soon?: Ground | undefined;
}

/** What was made for a picture, and what is not done yet. */
export interface Left {
  /** So often something was laid down for a plate. */
  readonly made: number;
  /** So many plates are missing of what is shown. Coarser ones stand in for them. */
  readonly missing: number;
  /** So many are missing of what comes after it. */
  readonly soon: number;
  /** So many could still be cleaner. */
  readonly rough: number;
  /** Whether anybody would see that `soon` is another date. */
  readonly differs: boolean;
}
export const NOTHING_LEFT: Left = { made: 0, missing: 0, soon: 0, rough: 0, differs: false };

export interface Plan extends Left {
  readonly make: readonly Laying[];
}

/** How the page near the ground is kept. */
export interface Keeps {
  readonly page: Page;
  /** How many plates there is room for. One takes about 3 MB. */
  readonly plates: number;
  /** Whether the lines of anything on the ground follow a rule of their own. */
  readonly ruled?: boolean;
  /** How often each plate is laid down in the end, when there is time for it. The more often, the cleaner it is. */
  readonly times?: number;
}

/** A plate that somebody needs. */
interface Needed {
  readonly name: string;
  readonly place: Place;
  readonly ground: Ground;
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
  readonly press: Press;
  readonly stack: Stack;
  readonly #tray: Tray;
  readonly #structs: Structs;
  readonly #lay: GPURenderPipeline;
  readonly #set: GPUBindGroup;
  readonly #sheets: GPUBuffer;
  readonly #bytes: DataView<ArrayBuffer>;
  /** Where in a dot everything is laid down for a clean plate. */
  readonly #spots: readonly (readonly [number, number])[];
  /** The plate that is getting cleaner, and how often it has been laid down for that. */
  #better?: (Needed & { readonly plate: Kept; time: number }) | undefined;

  private constructor(
    ...[tray, { page, times = 8 }, structs, stack, press, lay]: [
      ...[Tray, Keeps, Structs, Stack],
      ...[Press, GPURenderPipeline],
    ]
  ) {
    const { device } = tray;
    this.#tray = tray;
    this.page = page;
    this.#spots = spotsOf(times);
    this.#structs = structs;
    this.stack = stack;
    this.press = press;
    this.#lay = lay;
    const { size } = structs.get('Sheets');
    this.#bytes = new DataView(new ArrayBuffer(size));
    this.#sheets = device.createBuffer({ size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.#set = device.createBindGroup({
      layout: lay.getBindGroupLayout(1),
      entries: [{ buffer: this.#sheets }, ...stack.views].map((resource, binding) => ({ binding, resource })),
    });
  }

  static async make(tray: Tray, keeps: Keeps, structs: Structs): Promise<Plates> {
    const { device } = tray;
    const { page, plates, ruled = false } = keeps;
    const visibility = GPUShaderStage.FRAGMENT;
    const stack = new Stack(device, [DOTS + 2 * RIM, page.rows + 2 * RIM], plates, ruled);
    const sheets = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility, buffer: { type: 'uniform' } },
        ...(['float', 'uint', 'float', 'uint'] as const).map((sampleType, i) => ({
          ...{ binding: i + 1, visibility },
          texture: { sampleType, viewDimension: '2d-array' as const },
        })),
      ],
    });
    const module = await compiled(device, pageShader(fixedOf(page, ruled)));
    const [press, lay] = await Promise.all([
      Press.make(tray, page, stack.formats, ruled),
      device.createRenderPipelineAsync({
        layout: device.createPipelineLayout({ bindGroupLayouts: [tray.room, sheets] }),
        vertex: { module, entryPoint: 'whole' },
        fragment: { module, entryPoint: 'lay', targets: LAYERS.map((format) => ({ format })) },
        depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' },
      }),
    ]);
    return new Plates(tray, keeps, structs, stack, press, lay);
  }

  get bytes(): number {
    return this.stack.bytes + this.press.bytes;
  }

  /**
   * Works out which plates a view is laid from, and what has to be laid down for it. For what is not ready yet a coarser
   * plate stands in, so there is never a hole.
   *
   * First comes what is missing of the picture, from the middle out, and then what is missing of the date that follows. When
   * all of that is there, the plates that are seen get cleaner, and at last those are made that may be seen next.
   */
  plan(view: Room, size: readonly [number, number], shown: Shown, { most, next }: Pace): Plan {
    const { page, stack } = this;
    stack.begin();
    const seen = page.seen(view, size);
    const dot = Math.max(1, (Math.min(...size) / 900) * COARSE);
    const { level, much } = page.level(seen.pixel * dot, this.#tray.finest / SHARPER, view.globe!.at[1]);
    const levels = much < 1 && level > 1 ? [level, level - 1] : [level];
    /** The plates of a level under a part of the ground that is so many times as wide as the view, from the middle out. */
    const under = (l: number, times = 1): Place[] => {
      const half = [seen.half[0] * times, seen.half[1] * times] as const;
      const { i, j, across, along } = page.under({ ...seen, half }, l);
      const n = 2 ** l;
      const from = (p: Place): number =>
        Math.hypot((p.i + 0.5) / n - seen.right, ((p.j + 0.5) / n - seen.ahead) * page.slant);
      return Array.from({ length: across * along }, (_, k) => ({
        ...{ level: l, i: i + (k % across), j: j + Math.floor(k / across) },
      })).sort((a, b) => from(a) - from(b));
    };
    const places = [under(Math.max(1, level - 3)), ...levels.map((l) => under(l))].flat();

    // this also tells the stack what is in use
    const known = new Set<string>();
    const missing = (ground: Ground | undefined, all: readonly Place[] = places): Needed[] =>
      (ground ? all : []).flatMap((place) => {
        const name = nameIn(ground!, place);
        if (!name || known.has(name)) return [];
        known.add(name);
        return stack.get(name) ? [] : [{ name, place, ground: ground! }];
      });
    const now = [...missing(shown.ground), ...missing(shown.next?.ground)];
    const soon = missing(shown.soon);

    const make: Laying[] = [];
    const start = (all: readonly Needed[], times: number): void => {
      for (const { name, place, ground } of all) {
        const plate = stack.put(name);
        if (!plate) return;
        plate.times = times;
        for (const [k, aside] of spotsOf(times).entries()) {
          const layer = k === times - 1 ? plate.layer : undefined;
          make.push({ ...{ place, ground, aside, share: 1 / times, sum: 0, first: k === 0 }, layer });
        }
      }
    };
    const needed = [...now, ...soon].slice(0, most);
    if (needed.length) start(needed, clamp(Math.floor(most / needed.length), 1, this.#spots.length));

    // what is there may get cleaner, unless it will soon be another date
    const rough: Needed[] = [];
    if (!shown.next && !shown.soon) {
      for (const place of levels.flatMap((l) => under(l))) {
        const name = nameIn(shown.ground, place);
        const plate = name && stack.get(name);
        if (plate && plate.times < this.#spots.length) rough.push({ name, place, ground: shown.ground });
      }
      while (make.length < most && this.#clean(rough, make));
    }
    if (!make.length)
      start(missing(shown.ground, [...under(level, 2), ...under(level + 1, 0.5)]).slice(0, next), 1);

    this.#write(view, size, levels, much, shown);
    return {
      ...{ make, made: make.length },
      missing: Math.max(0, now.length - needed.length),
      soon: Math.min(soon.length, now.length + soon.length - needed.length),
      rough: rough.length,
      differs: places.some(
        (p) => shown.soon && shown.soon.on(p).key !== (shown.next?.ground ?? shown.ground).on(p).key,
      ),
    };
  }

  /** Lays one plate down once more. After the last time, the cleaner one takes the place of what was there. */
  #clean(rough: Needed[], make: Laying[]): boolean {
    const old = this.#better;
    if (!old || !this.stack.has(old.plate)) {
      const first = rough[0];
      if (!first) return false;
      this.#better = { ...first, plate: this.stack.get(first.name)!, time: 0 };
    }
    const { place, ground, plate, time, name } = this.#better!;
    const { length } = this.#spots;
    const last = time === length - 1;
    make.push({
      ...{ place, ground, aside: this.#spots[time]!, share: 1 / length, sum: 1, first: time === 0 },
      layer: last ? plate.layer : undefined,
    });
    this.#better!.time++;
    if (last) {
      plate.times = length;
      this.#better = undefined;
      const i = rough.findIndex((r) => r.name === name);
      if (i >= 0) rough.splice(i, 1);
    }
    return true;
  }

  /** The plate that shows a square at a date, or the nearest coarser one, and where the square lies in it. */
  #shown(ground: Ground, { level, i, j }: Place): readonly number[] {
    for (let k = 0; k < level && k < 12; k++) {
      const n = 2 ** k;
      const own = { level: level - k, i: Math.floor(i / n), j: Math.floor(j / n) };
      const name = nameIn(ground, own);
      if (!name) return NOTHING;
      const kept = this.stack.get(name);
      if (!kept?.times) continue;
      return [
        ...[kept.layer, 1 / n, ((i - own.i * n) / n) * DOTS],
        (((own.j + 1) * n - (j + 1)) / n) * this.page.rows,
      ];
    }
    return NOTHING;
  }

  #write(
    view: Room,
    size: readonly [number, number],
    levels: readonly number[],
    much: number,
    { ground, next }: Shown,
  ): void {
    const { page } = this;
    const seen = page.seen(view, size);
    const [sheet, plates] = [this.#structs.get('Sheet'), this.#structs.get('Sheets').fields.get('plates')!];
    let first = 0;
    for (const [d, date] of [ground, next?.ground].entries())
      for (const [s, level] of levels.entries()) {
        if (!date) continue;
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
        this.#structs.write(this.#bytes, (d * 2 + s) * sheet.size, 'Sheet', {
          ...{ corner, step: seen.pixel * n * DOTS, much: levels.length > 1 ? much : 1 },
          ...{ across, down: along, first, metres: view.globe!.wide / n / DOTS },
          slanted: slanted - Math.floor(slanted / ROUND) * ROUND,
        });
        for (let k = 0; k < across * along && first < MOST; k++, first++) {
          const place = { level, i: i + (k % across), j: top - 1 - Math.floor(k / across) };
          for (const [c, v] of this.#shown(date, place).entries())
            this.#bytes.setFloat32(plates.at + first * 16 + c * 4, v, true);
        }
      }
    this.#tray.device.queue.writeBuffer(this.#sheets, 0, this.#bytes.buffer, 0, plates.at + first * 16);
  }

  /** Lays the page down. The room of the picture has to be bound. */
  lay(pass: GPURenderPassEncoder): void {
    pass.setPipeline(this.#lay);
    pass.setBindGroup(1, this.#set);
    pass.draw(3);
  }

  destroy(): void {
    this.stack.destroy();
    this.press.destroy();
    this.#sheets.destroy();
  }
}

/** A plate is told by its place and by what is seen on it. So one that looks the same at two dates is made only once. */
const nameIn = (ground: Ground, place: Place): string => {
  const { key } = ground.on(place);
  return key && `${nameOf(place)} ${key}`;
};
const NOTHING = [-1, 1, 0, 0] as const;
/** The slant of the lines on level ground. The same as in `pen.wgsl`. */
const SLANTED = [0.9056, 0.3522] as const;
/** So many dots go by before the slanted lines are counted anew. It is a power of two, and many lines wide. */
const ROUND = 4096;
