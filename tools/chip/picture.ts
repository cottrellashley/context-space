/** Draws a picture without a screen, and keeps it as a file. */
import sharp, { type Sharp } from 'sharp';

/** `draw` puts something on a view of the format `rgba8unorm`. What comes back is a picture file. */
export async function pictureOf(
  device: GPUDevice,
  [width, height]: readonly [number, number],
  draw: (view: GPUTextureView) => void,
): Promise<Sharp> {
  const texture = device.createTexture({
    ...{ size: [width, height], format: 'rgba8unorm' },
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
  });
  draw(texture.createView());
  // a row in a buffer is a whole number of 256 bytes
  const row = Math.ceil((width * 4) / 256) * 256;
  const back = device.createBuffer({
    ...{ size: row * height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ },
  });
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({ texture }, { buffer: back, bytesPerRow: row }, [width, height]);
  device.queue.submit([encoder.finish()]);
  await back.mapAsync(GPUMapMode.READ);
  const from = new Uint8Array(back.getMappedRange());
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) out.set(from.subarray(y * row, y * row + width * 4), y * width * 4);
  back.destroy();
  texture.destroy();
  return sharp(out, { raw: { width, height, channels: 4 } }).removeAlpha();
}
