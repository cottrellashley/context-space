import {
  type Form,
  type List,
  moment,
  type Now,
  type Part,
  type State,
  type Record as Thing,
} from '@hkp/contract';
import type { For, Making, PartOnChip, Tray } from './part.ts';
import type { Files } from './shape.ts';
import { solidOnChip } from './solid.ts';
import type { Structs } from './struct.ts';
import { structsOf } from './words.ts';

/** How each kind of part is drawn. A new kind needs a file of its own, and a line here. */
const partOnChip = (making: Making, part: Part): Promise<PartOnChip> => {
  switch (part.draw) {
    case 'solid':
      return solidOnChip(making, part);
    default:
      throw new Error(`${making.form.id} has a part that the engine cannot draw yet: ${part.draw}.`);
  }
};

/** A form that is ready to draw: its parts, and the lists that they all read. */
export class Brush {
  readonly form: Form;
  readonly structs: Structs;
  /** How many bytes one thing takes in the row of all things. */
  readonly size: number;
  readonly bytes: number;
  readonly #parts: readonly PartOnChip[];
  /** The lists of the form, for other ways of drawing it. */
  readonly lists: { readonly layout: GPUBindGroupLayout; readonly set: GPUBindGroup };

  private constructor(
    form: Form,
    parts: readonly PartOnChip[],
    lists: { readonly layout: GPUBindGroupLayout; readonly set: GPUBindGroup },
    bytes: number,
  ) {
    this.form = form;
    this.structs = structsOf(form);
    this.size = this.structs.get('Its').size;
    this.#parts = parts;
    this.lists = lists;
    this.bytes = parts.reduce((sum, p) => sum + p.bytes, bytes);
  }

  static async make(tray: Tray, form: Form, files: Files = noFiles): Promise<Brush> {
    const { device } = tray;
    const names = Object.keys(form.lists ?? {});
    const layout = device.createBindGroupLayout({
      entries: names.map((_, binding) => ({
        ...{ binding, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT },
        buffer: { type: 'read-only-storage' as const },
      })),
    });
    let bytes = 0;
    const rows = await Promise.all(names.map((name) => rowOf(name, form.lists![name]!, files)));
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
    const making: Making = {
      ...{ tray, form, files },
      layout: device.createPipelineLayout({ bindGroupLayouts: [tray.room, tray.thing, layout] }),
    };
    const parts = await Promise.all(form.parts.map((part) => partOnChip(making, part)));
    return new Brush(form, parts, { layout, set: lists }, bytes);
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
    pass.setBindGroup(2, this.lists.set);
    for (const part of this.#parts) part.draw(pass, to);
  }
}

const rowOf = async (name: string, list: List, files: Files): Promise<Float32Array | Uint32Array> => {
  if ('make' in list) return list.make();
  if ('file' in list) return new Uint32Array(await files(list.file));
  throw new Error(`The engine cannot fill the list ${name} yet.`);
};

const noFiles: Files = (name) => Promise.reject(new Error(`Nobody said where ${name} is.`));
