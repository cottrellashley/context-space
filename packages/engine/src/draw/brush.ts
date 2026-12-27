import {
  type Form,
  type List,
  moment,
  type Now,
  type Part,
  type State,
  type Record as Thing,
} from '@hkp/contract';
import { volumeOnChip } from '../gas/volume.ts';
import { groundOnChip } from '../globe/globe.ts';
import type { For, GasSeen, InView, Looked, Making, PartOnChip, Ready, Tray } from './part.ts';
import { penOnChip } from './pens.ts';
import { fileOf, picturesOnChip } from './pictures.ts';
import type { Files } from './shape.ts';
import { sheetOnChip } from './sheet.ts';
import { solidOnChip } from './solid.ts';
import { Steps } from './steps.ts';
import type { Structs } from './struct.ts';
import { SHAPES, shapeOf, structsOf } from './words.ts';

/** How each kind of part is drawn. A new kind needs a file of its own, and a line here. */
const partOnChip = (making: Making, part: Part): Promise<PartOnChip> => {
  switch (part.draw) {
    case 'solid':
      return solidOnChip(making, part);
    case 'ground':
      return groundOnChip(making, part);
    case 'lines':
    case 'sparks':
      return penOnChip(making, part);
    case 'strokes':
      return 'kept' in part.on ? penOnChip(making, part) : sheetOnChip(making, part, part.on.sheet);
    case 'volume':
      return volumeOnChip(making, part, making.finer);
  }
  throw new Error(`${making.form.id} has a part that the engine cannot draw yet: ${part.draw}.`);
};

/** A form that is ready to draw: its parts, and the lists that they all read. */
export class Brush {
  readonly form: Form;
  readonly structs: Structs;
  /** How many bytes one thing takes in the row of all things. */
  readonly size: number;
  readonly bytes: number;
  readonly #parts: readonly PartOnChip[];
  readonly #steps: Steps | undefined;
  /** The lists and the pictures of the form. */
  readonly #own: GPUBindGroup;

  private constructor(
    form: Form,
    parts: readonly PartOnChip[],
    steps: Steps | undefined,
    own: GPUBindGroup,
    bytes: number,
  ) {
    this.form = form;
    this.structs = structsOf(form);
    this.size = this.structs.get('Its').size;
    this.#parts = parts;
    this.#steps = steps;
    this.#own = own;
    this.bytes = parts.reduce((sum, p) => sum + p.bytes, bytes);
  }

  /**
   * `named` says which files a record has for the lists and pictures of the form. A form with steps, or with strokes on a
   * sheet, needs a brush for each thing that is drawn with it, because what they work out is kept in the brush. `finer`
   * cuts lines of sight through gas into shorter stretches, to see how right they are.
   */
  static async make(
    tray: Tray,
    form: Form,
    files: Files = noFiles,
    named: Thing['files'] = {},
    finer = 1,
  ): Promise<Brush> {
    const { device } = tray;
    const names = Object.keys(form.lists ?? {});
    const { VERTEX, FRAGMENT, COMPUTE } = GPUShaderStage;
    const visibility = VERTEX | FRAGMENT | COMPUTE;
    const own = device.createBindGroupLayout({
      entries: [
        ...names.map((_, binding) => ({
          ...{ binding, visibility },
          buffer: { type: 'read-only-storage' as const },
        })),
        ...Object.values(form.pictures ?? {}).map((p, i) => ({
          ...{ binding: names.length + i, visibility },
          texture: { viewDimension: SHAPES[shapeOf(p)].view },
        })),
      ],
    });
    let bytes = 0;
    const [rows, pictures] = await Promise.all([
      Promise.all(names.map((name) => rowOf(name, form.lists![name]!, files, named))),
      picturesOnChip(tray, form, files, named),
    ]);
    const buffers = rows.map((row) => {
      const buffer = device.createBuffer({
        ...{ size: row.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST },
      });
      device.queue.writeBuffer(buffer, 0, row.buffer as ArrayBuffer, row.byteOffset, row.byteLength);
      bytes += row.byteLength;
      return buffer;
    });
    const bind = (filling?: string, last?: GPUTexture) =>
      device.createBindGroup({
        layout: own,
        entries: [
          ...buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
          ...pictures.map(({ name, all, view }, i) => ({
            ...{ binding: names.length + i, resource: (name === filling ? last! : all[0]!).createView(view) },
          })),
        ],
      });
    const making: Making = {
      ...{ tray, form, files, own, finer, lists: buffers },
      layout: device.createPipelineLayout({ bindGroupLayouts: [tray.room, tray.thing, own] }),
    };
    const [steps, parts] = await Promise.all([
      form.steps && Steps.make(making, pictures, bind),
      Promise.all(form.parts.map((part) => partOnChip(making, part))),
    ]);
    if (parts.filter((p) => p.gas).length > 1) throw new Error(`${form.id} has more than one volume.`);
    return new Brush(form, parts, steps, bind(), bytes);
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

  /** Whether some of it can shine by itself, and throw light on a dark page. */
  get glows(): boolean {
    return this.over || this.form.parts.some((p) => /\.glow\b/.test(p.shader));
  }

  /** Whether some of it is drawn over the finished page. */
  get over(): boolean {
    return this.#parts.some((p) => p.over);
  }

  /** Whether some of it is gas. */
  get gas(): boolean {
    return this.#parts.some((p) => p.gas);
  }

  /** Called for each picture, before anything of the form is looked at. */
  begin(): void {
    for (const part of this.#parts) part.begin?.();
  }
  /** What is seen of a thing in a room, for each part that is too large to be drawn whole. */
  see(look: Looked): readonly (InView | undefined)[] | undefined {
    return this.#parts.some((p) => p.see) ? this.#parts.map((p) => p.see?.(look)) : undefined;
  }
  /** Called when all things in all rooms have been looked at. */
  send(): void {
    for (const part of this.#parts) part.send?.();
  }

  /** Works out its pictures, before anything is drawn. */
  work(ready: Ready): void {
    this.#steps?.run(ready);
  }

  /** Works out what is drawn over the page, once the gas has been seen. */
  ready(ready: Ready & { readonly seen: GasSeen }): void {
    const bind = (pass: GPUComputePassEncoder) => {
      ready.bind(pass);
      pass.setBindGroup(2, this.#own);
    };
    for (const part of this.#parts) part.ready?.({ ...ready, bind });
  }

  /** Lays the thing down for a picture of this kind. `seen` is what `see` has said. */
  draw(pass: GPURenderPassEncoder, to: For, seen?: readonly (InView | undefined)[]): void {
    for (const [i, part] of this.#parts.entries()) {
      pass.setBindGroup(2, this.#own);
      part.draw(pass, to, seen?.[i]);
    }
  }
}

const rowOf = async (
  name: string,
  list: List,
  files: Files,
  named: NonNullable<Thing['files']>,
): Promise<Float32Array | Uint32Array> => {
  if ('make' in list) return list.make();
  if ('file' in list || 'from' in list) return new Uint32Array(await files(fileOf(list, named)));
  throw new Error(`The engine cannot fill the list ${name} yet.`);
};

const noFiles: Files = (name) => Promise.reject(new Error(`Nobody said where ${name} is.`));
