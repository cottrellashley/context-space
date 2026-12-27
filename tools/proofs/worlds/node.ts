/** Draws the small worlds in Node, for the tests and to look at from the command line. */
import { readFile } from 'node:fs/promises';
import record from '../../../content/assets/small-worlds/asset.json';
import form from '../../../content/forms/small-worlds/small-worlds.ts';
import { chip } from '../../chip/chip.ts';
import { type Look, makeRun } from './run.ts';

const file = async (name: string) => {
  const b = await readFile(new URL(`../../../content/assets/small-worlds/${name}`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

export const drawer = async (w: number, h: number) => {
  const { device } = await chip();
  const faults: string[] = [];
  device.addEventListener('uncapturederror', (e) =>
    faults.push((e as GPUUncapturedErrorEvent).error.message),
  );
  const run = await makeRun(device, form, record as never, file, 'rgba8unorm');
  const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
  const page = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage });
  const row = Math.ceil((w * 4) / 256) * 256;
  return async (look: Look) => {
    run.draw(page.createView(), w, h, look);
    const back = device.createBuffer({
      size: row * h,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const e = device.createCommandEncoder();
    e.copyTextureToBuffer({ texture: page }, { buffer: back, bytesPerRow: row }, [w, h]);
    device.queue.submit([e.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const from = new Uint8Array(back.getMappedRange());
    const pixels = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) pixels.set(from.subarray(y * row, y * row + w * 4), y * w * 4);
    back.destroy();
    if (faults.length) throw new Error(faults.join('\n'));
    return { pixels };
  };
};
