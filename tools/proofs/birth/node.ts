/** Draws the birth of the Solar System in Node, for the tests and to look at from the command line. */
import { readFile } from 'node:fs/promises';
import { chip } from '../../chip/chip.ts';
import { fieldsIn } from '../moon/node.ts';
import { lookAt } from './line.ts';
import { type Look, makeScene } from './scene.ts';
import { assets, FRAMES, SHINES } from './things.ts';

export const BLOCK =
  process.env.BLOCK ?? new URL('../../../public/birth/moon-maps', import.meta.url).pathname;

export const drawer = async (w: number, h: number) => {
  const { device } = await chip();
  const faults: string[] = [];
  device.addEventListener('uncapturederror', (e) =>
    faults.push((e as GPUUncapturedErrorEvent).error.message),
  );
  const file = async (folder: string, name: string) => {
    const b = await readFile(new URL(`../../../content/assets/${folder}/${name}`, import.meta.url));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  };
  const scene = await makeScene(device, 'rgba8unorm', assets(file), FRAMES, await fieldsIn(BLOCK), SHINES);
  await Promise.all(scene.coming);
  const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
  const page = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage });
  const row = Math.ceil((w * 4) / 256) * 256;
  const draw = async (look: Look) => {
    // the first time round it asks for the tiles of the maps, and it is drawn again until all of them are there
    do {
      scene.draw(page.createView(), w, h, look);
      await device.queue.onSubmittedWorkDone();
      await new Promise((go) => setTimeout(go, scene.painter.tray.atlas.coming ? 30 : 0));
    } while (scene.painter.tray.atlas.coming);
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
    return pixels;
  };
  return { scene, draw, at: (x: number, speed: number) => draw(lookAt(scene.where, x, speed)) };
};
