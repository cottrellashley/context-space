/** Draws the disc in Node, for the tests and to look at from the command line. */
import { readFile } from 'node:fs/promises';
import record from '../../../content/assets/solar-birth-disc/asset.json';
import form from '../../../content/forms/dust-disc/dust-disc.ts';
import { chip } from '../../chip/chip.ts';
import { type Look, makeRun } from './run.ts';

const file = async (name: string) => {
  const b = await readFile(new URL(`../../../content/assets/solar-birth-disc/${name}`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

/** Makes ready to draw pictures of one size. `finer` cuts lines of sight into so many times shorter stretches. */
export const drawer = async (w: number, h: number, finer = 1) => {
  const { device } = await chip();
  const faults: string[] = [];
  device.addEventListener('uncapturederror', (e) =>
    faults.push((e as GPUUncapturedErrorEvent).error.message),
  );
  const run = await makeRun(device, form, record as never, file, 'rgba8unorm', finer);
  const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
  const page = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage });

  /** The bytes of a texture, row by row. */
  const read = async (t: GPUTexture, wide: number) => {
    const row = Math.ceil((t.width * wide) / 256) * 256;
    const size = row * t.height;
    const back = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const e = device.createCommandEncoder();
    e.copyTextureToBuffer({ texture: t }, { buffer: back, bytesPerRow: row }, [t.width, t.height]);
    device.queue.submit([e.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const from = new Uint8Array(back.getMappedRange());
    const out = new Uint8Array(t.width * wide * t.height);
    for (let y = 0; y < t.height; y++)
      out.set(from.subarray(y * row, y * row + t.width * wide), y * t.width * wide);
    back.destroy();
    return out;
  };
  /** Draws a view, and gives the page and the light that was seen along each line of sight. */
  return async (look: Look) => {
    run.draw(page.createView(), w, h, look);
    const pixels = await read(page, 4);
    const light = halvesOf(new Uint16Array((await read(run.painter.gas.pictures![0], 8)).buffer));
    if (faults.length) throw new Error(faults.join('\n'));
    return { pixels, light };
  };
};

const halvesOf = (a: Uint16Array) =>
  Float64Array.from(a, (h) => {
    const [e, f] = [(h >> 10) & 31, h & 1023];
    return (h & 0x8000 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * (f / 1024));
  });
