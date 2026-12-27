/** Draws single pictures of the disc in Node, to look at. Run by hand: `STILL=1 npx vitest run tools/proofs/disc`. */
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import record from '../../../content/assets/solar-birth-disc/record.json';
import form from '../../../content/forms/dust-disc/dust-disc.ts';
import { chip } from '../../chip/chip.ts';
import { after, makeRun, starAt } from './run.ts';

const asked = process.env.STILL;
describe.skipIf(!asked)('the disc', () => {
  it('draws', { timeout: 600_000 }, async () => {
    const { device, name } = await chip();
    device.addEventListener('uncapturederror', (e) => console.error(e.error.message.slice(0, 1500)));
    const file = async (n: string) => {
      const b = await readFile(new URL(`../../../content/assets/solar-birth-disc/${n}`, import.meta.url));
      return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    };
    const run = await makeRun(device, form, record as never, file, 'rgba8unorm');
    const shots = JSON.parse(asked!) as {
      m: number;
      az: number;
      el: number;
      d: number;
      pace?: number;
      w?: number;
      h?: number;
    }[];
    for (const [i, s] of shots.entries()) {
      const [w, h] = [s.w ?? 960, s.h ?? 540];
      run.resize(w, h);
      const [a, b] = [(s.az * Math.PI) / 180, (s.el * Math.PI) / 180];
      const eye = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)].map((x) => x * s.d);
      const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
      const into = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage });
      const when = after(s.m);
      const t0 = performance.now();
      const e = run.frame(into, when, { eye, target: [0, 0, 0], fov: 48 }, starAt(when), s.pace ?? 0);
      const row = Math.ceil((w * 4) / 256) * 256;
      const back = device.createBuffer({
        size: row * h,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });
      e.copyTextureToBuffer({ texture: into }, { buffer: back, bytesPerRow: row }, [w, h]);
      device.queue.submit([e.finish()]);
      await back.mapAsync(GPUMapMode.READ);
      const bytes = Buffer.from(back.getMappedRange().slice(0));
      await sharp(bytes, { raw: { width: row / 4, height: h, channels: 4 } })
        .extract({ left: 0, top: 0, width: w, height: h })
        .removeAlpha()
        .png()
        .toFile(`/tmp/still-${i}.png`);
      console.log(name, i, Math.round(performance.now() - t0), 'ms', await run.counts(), await run.spent());
    }
    expect(true).toBe(true);
  });
});
