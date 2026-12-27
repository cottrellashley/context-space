/** Draws the disc in Node, for the tests and to look at from the command line. */
import { readFile } from 'node:fs/promises';
import record from '../../../content/assets/solar-birth-disc/record.json';
import form from '../../../content/forms/dust-disc/dust-disc.ts';
import { chip } from '../../chip/chip.ts';
import { after, makeRun, starAt } from './run.ts';

/** A view of the disc: million years after the first solids, degrees round and up, and the distance in au. */
export interface Shot {
  readonly m: number;
  readonly az: number;
  readonly el: number;
  readonly d: number;
  readonly pace?: number;
}

const file = async (name: string) => {
  const b = await readFile(new URL(`../../../content/assets/solar-birth-disc/${name}`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

/** Makes ready to draw pictures of one size. `stretched` is for steps that are longer or shorter than asked for. */
export const drawer = async (w: number, h: number, stretched = 1) => {
  const { device } = await chip();
  device.pushErrorScope('validation');
  const run = await makeRun(device, form, record as never, file, 'rgba8unorm', 0.25, stretched);
  const fault = await device.popErrorScope();
  if (fault) throw new Error(fault.message);
  run.resize(w, h);
  const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
  const page = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage });

  /** The bytes of a texture, row by row. */
  const read = async (t: GPUTexture, wide: number, e = device.createCommandEncoder()) => {
    const row = Math.ceil((t.width * wide) / 256) * 256;
    const size = row * t.height;
    const back = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    e.copyTextureToBuffer({ texture: t }, { buffer: back, bytesPerRow: row }, [t.width, t.height]);
    device.queue.submit([e.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const from = new Uint8Array(back.getMappedRange());
    const out = new Uint8Array(t.width * wide * t.height);
    for (let y = 0; y < t.height; y++) {
      out.set(from.subarray(y * row, y * row + t.width * wide), y * t.width * wide);
    }
    back.destroy();
    return out;
  };
  /** Draws a view, and gives the page and the light that was seen along each line of sight. */
  return async (s: Shot) => {
    const [a, b] = [(s.az * Math.PI) / 180, (s.el * Math.PI) / 180];
    const eye = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)].map((x) => x * s.d);
    const when = after(s.m);
    const look = { eye, target: [0, 0, 0], fov: 48 };
    const pixels = await read(page, 4, run.frame(page, when, look, starAt(when), s.pace ?? 0));
    const light = await read(run.seen().light, 8);
    const halves = new Uint16Array(light.buffer);
    const [counts, steps] = [
      await run.counts(),
      halvesOf(new Uint16Array((await read(run.seen().depth, 8)).buffer)),
    ];
    return { pixels, light: halvesOf(halves), depth: steps, counts };
  };
};

const halvesOf = (a: Uint16Array) =>
  Float64Array.from(a, (h) => {
    const [e, f] = [(h >> 10) & 31, h & 1023];
    return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * (f / 1024));
  });
