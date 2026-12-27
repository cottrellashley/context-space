import { filled } from './gpu.ts';
import { overhead, type V3 } from './view.ts';

export interface Stars {
  rows: GPUBuffer;
  count: number;
  layout: GPUVertexBufferLayout[];
}

export async function stars(device: GPUDevice): Promise<Stars> {
  const raw = new Uint8Array(await (await fetch('./stars.bin')).arrayBuffer());
  return {
    rows: filled(device, 'stars', raw, GPUBufferUsage.VERTEX),
    count: raw.length / 8,
    layout: [
      {
        arrayStride: 8,
        stepMode: 'instance',
        attributes: [
          { shaderLocation: 0, offset: 0, format: 'snorm16x4' },
          { shaderLocation: 1, offset: 0, format: 'uint16x4' },
        ],
      },
    ],
  };
}

/**
 * Where the three axes of the star list point, for a moment and a year. The axis of the Earth swings round once in some
 * 25,800 years, so another star stood over the pole when the temple was built.
 */
export function heavens(when: Date, year: number, lon: number, lat: number): Float32Array {
  const rad = Math.PI / 180;
  const swing = ((year - 2000) / 25_772) * 2 * Math.PI;
  const e = 23.439 * rad;
  const out = new Float32Array(12);
  for (let i = 0; i < 3; i++) {
    const v: V3 = [i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0];
    // to the path of the Sun, along which the swing is an even turn
    const y = v[1] * Math.cos(e) + v[2] * Math.sin(e);
    const z = v[2] * Math.cos(e) - v[1] * Math.sin(e);
    out.set(
      overhead(when.getTime() / 86_400_000 - 10957.5, Math.atan2(y, v[0]) + swing, Math.asin(z), lon, lat),
      i * 4,
    );
  }
  return out;
}
