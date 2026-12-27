import {
  type Form,
  type List,
  moment,
  type Now,
  type Part,
  type State,
  type Record as Thing,
} from '@hkp/contract';
import { groundOnChip } from '../globe/globe.ts';
import type { For, InView, Looked, Making, PartOnChip, Tray } from './part.ts';
import { penOnChip } from './pens.ts';
import type { Files } from './shape.ts';
import { solidOnChip } from './solid.ts';
import type { Structs } from './struct.ts';
import { structsOf } from './words.ts';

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
      if ('kept' in part.on) return penOnChip(making, part);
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

  /** `named` says which files a record has for the lists of the form. */
  static async make(
    tray: Tray,
    form: Form,
    files: Files = noFiles,
    named: Thing['files'] = {},
  ): Promise<Brush> {
    const { device } = tray;
    const names = Object.keys(form.lists ?? {});
    const layout = device.createBindGroupLayout({
      entries: names.map((_, binding) => ({
        ...{ binding, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT },
        buffer: { type: 'read-only-storage' as const },
      })),
    });
    let bytes = 0;
    const rows = await Promise.all(names.map((name) => rowOf(name, form.lists![name]!, files, named)));
    const buffers = rows.map((row) => {
      const buffer = device.createBuffer({
        ...{ size: row.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST },
      });
      device.queue.writeBuffer(buffer, 0, row.buffer as ArrayBuffer, row.byteOffset, row.byteLength);
      bytes += row.byteLength;
      return buffer;
    });
    const lists = device.createBindGroup({
      layout,
      entries: buffers.map((buffer, binding) => ({ binding, resource: { buffer } })),
    });
    const making: Making = {
      ...{ tray, form, files, lists: buffers },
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

  /** Whether some of it can shine by itself, and throw light on a dark page. */
  get glows(): boolean {
    return this.over || this.form.parts.some((p) => /\.glow\b/.test(p.shader));
  }

  /** Whether some of it is drawn over the finished page. */
  get over(): boolean {
    return this.#parts.some((p) => p.over);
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

  /** Lays the thing down for a picture of this kind. `seen` is what `see` has said. */
  draw(pass: GPURenderPassEncoder, to: For, seen?: readonly (InView | undefined)[]): void {
    for (const [i, part] of this.#parts.entries()) {
      pass.setBindGroup(2, this.lists.set);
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
  if ('file' in list) return new Uint32Array(await files(list.file));
  if ('from' in list) {
    const file = named[list.from];
    if (!file) throw new Error(`The record does not say which file holds ${list.from}.`);
    return new Uint32Array(await files(file));
  }
  throw new Error(`The engine cannot fill the list ${name} yet.`);
};

const noFiles: Files = (name) => Promise.reject(new Error(`Nobody said where ${name} is.`));
