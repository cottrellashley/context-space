import { type Sheet, sheet } from './gpu.ts';

interface Listed {
  lon: number;
  lat: number;
  side: number;
  squares: { k: number; low: number; high: number }[];
}

export interface Land {
  heights: Sheet;
  colours: Sheet;
  shapes: Sheet;
  globe: Sheet;
  clouds: Sheet;
  lon: number;
  lat: number;
  /** Metres above the sea at a place of the flat map, for keeping the eye out of the ground. */
  height(x: number, y: number): number;
}

const SIDE = 1024;

async function unpack(url: string, low: number, high: number): Promise<Float32Array<ArrayBuffer>> {
  const got = await fetch(url);
  const raw = new Uint8Array(
    await new Response(got.body!.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(),
  );
  const n = SIDE * SIDE;
  const out = new Float32Array(n);
  const scale = (high - low) / 65535;
  for (let y = 0; y < SIDE; y++) {
    let v = 0;
    for (let i = y * SIDE, end = i + SIDE; i < end; i++) {
      v = (v + raw[i]! + raw[n + i]! * 256) & 65535;
      out[i] = low + v * scale;
    }
  }
  return out;
}

const picture = async (url: string) =>
  createImageBitmap(await (await fetch(url)).blob(), {
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  });

export async function load(
  device: GPUDevice,
  shrink: (t: GPUTexture, e: GPUCommandEncoder) => void,
): Promise<Land> {
  const listed = (await (await fetch('./ground.json')).json()) as Listed;
  const count = listed.squares.length;
  const mips = Math.log2(listed.side) - 1;
  const heights = sheet(device, 'heights', [SIDE, SIDE, count], 'r32float', { stack: true });
  const colours = sheet(device, 'colours', [listed.side, listed.side, count], 'rgba8unorm-srgb', {
    stack: true,
    mips,
  });
  const shapes = sheet(device, 'shapes', [listed.side, listed.side, count], 'rgba8unorm', {
    stack: true,
    mips,
  });
  const kept: Float32Array[] = [];
  const paste = (to: GPUTexture, from: ImageBitmap, layer: number) =>
    device.queue.copyExternalImageToTexture(
      { source: from },
      { texture: to, origin: [0, 0, layer], premultipliedAlpha: false },
      [from.width, from.height],
    );
  const whole = async (name: string, format: GPUTextureFormat) => {
    const p = await picture(`./${name}.webp`);
    const s = sheet(device, name, [p.width, p.height], format, { mips: 8 });
    paste(s.texture, p, 0);
    return s;
  };
  const [globe, clouds] = await Promise.all([
    whole('globe', 'rgba8unorm-srgb'),
    whole('clouds', 'rgba8unorm'),
    ...listed.squares.map(async (s, i) => {
      const [h, c, p] = await Promise.all([
        unpack(`./height-${s.k}.bin`, s.low, s.high),
        picture(`./colour-${s.k}.webp`),
        picture(`./shape-${s.k}.webp`),
      ]);
      kept[i] = h;
      device.queue.writeTexture(
        { texture: heights.texture, origin: [0, 0, i] },
        h,
        { bytesPerRow: SIDE * 4 },
        [SIDE, SIDE],
      );
      paste(colours.texture, c, i);
      paste(shapes.texture, p, i);
    }),
  ]);
  const encoder = device.createCommandEncoder();
  for (const t of [colours, shapes, globe!, clouds!]) shrink(t.texture, encoder);
  device.queue.submit([encoder.finish()]);
  const height = (x: number, y: number) => {
    const reach = Math.max(Math.abs(x), Math.abs(y), 1);
    const k = Math.min(Math.max(Math.ceil(Math.log2(reach / 128)), 0), count - 1);
    const half = 128 * 2 ** k;
    const u = Math.min(Math.max((x / (2 * half) + 0.5) * SIDE - 0.5, 0), SIDE - 1.001);
    const v = Math.min(Math.max((-y / (2 * half) + 0.5) * SIDE - 0.5, 0), SIDE - 1.001);
    const i = Math.floor(u);
    const j = Math.floor(v);
    const at = (a: number, b: number) => kept[k]![b * SIDE + a]!;
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * (u - i);
    const low = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * (u - i);
    return top + (low - top) * (v - j);
  };
  return {
    heights,
    colours,
    shapes,
    globe: globe!,
    clouds: clouds!,
    lon: listed.lon,
    lat: listed.lat,
    height,
  };
}
