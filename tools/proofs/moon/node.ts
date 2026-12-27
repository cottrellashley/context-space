/** Draws the young Moon in Node, for the tests and to look at from the command line. */
import { open, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Fields, type Get } from '@hkp/data';
import record from '../../../content/assets/moon-blows/asset.json';
import form from '../../../content/forms/moon-blows/moon-blows.ts';
import { chip } from '../../chip/chip.ts';
import { type Look, makeRun } from './run.ts';

const file = async (name: string) => {
  const b = await readFile(new URL(`../../../content/assets/moon-blows/${name}`, import.meta.url));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

/** Reads files, or parts of them, from a folder. */
const from =
  (folder: string): Get =>
  async (name, spot) => {
    if (!spot) return new Uint8Array(await readFile(join(folder, name)));
    const f = await open(join(folder, name));
    const bytes = new Uint8Array(spot[1]);
    await f.read(bytes, 0, spot[1], spot[0]);
    await f.close();
    return bytes;
  };

/** The maps in a folder that `npm run fields -- build` has written. */
export const fieldsIn = async (block: string) => {
  const get = from(block);
  return new Fields(JSON.parse(new TextDecoder().decode(await get('fields.json'))), get);
};

export const drawer = async (w: number, h: number, block: string) => {
  const { device } = await chip();
  const faults: string[] = [];
  device.addEventListener('uncapturederror', (e) =>
    faults.push((e as GPUUncapturedErrorEvent).error.message),
  );
  const fields = await fieldsIn(block);
  const run = await makeRun(device, form, record as never, file, fields, 'rgba8unorm');
  const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
  const page = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage });
  const row = Math.ceil((w * 4) / 256) * 256;
  return async (look: Look) => {
    // the first time round it asks for the tiles of the maps, and it is drawn again until all of them are there
    do {
      run.draw(page.createView(), w, h, look);
      await device.queue.onSubmittedWorkDone();
      await new Promise((go) => setTimeout(go, 50));
    } while (run.painter.tray.atlas.coming);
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
