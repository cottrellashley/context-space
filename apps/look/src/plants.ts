import { leaves, shrub } from '../../../content/forms/shrub/shrub.ts';
import { filled, sheet } from './gpu.ts';
import type { Land } from './land.ts';
import { dot, type V3 } from './view.ts';

/** How many sprays, how wide each is, and up to how far away in metres. */
const GRADES = [
  [560, 0.4, 16],
  [150, 0.68, 60],
  [46, 0.95, 220],
  [14, 1.4, 900],
] as const;

interface Patch {
  first: number;
  count: number;
  middle: V3;
}

export interface Plants {
  layout: GPUBindGroupLayout;
  buffers: GPUVertexBufferLayout[];
  group: GPUBindGroup;
  draw(
    pass: GPURenderPassEncoder,
    eye: V3,
    planes: readonly V3[],
    coarser?: number,
    within?: { at: V3; reach: number },
  ): void;
}

export async function plants(
  device: GPUDevice,
  land: Land,
  shrink: (t: GPUTexture, e: GPUCommandEncoder) => void,
): Promise<Plants> {
  const raw = new Uint16Array(await (await fetch('./plants.bin')).arrayBuffer());
  const many = raw.length / 4;
  const rows = new ArrayBuffer(many * 16);
  const [f, u] = [new Float32Array(rows), new Uint16Array(rows)];
  const patches: Patch[] = [];
  let cell = -1;
  for (let i = 0; i < many; i++) {
    const [x, y] = [raw[i * 4]! / 32 - 1024, raw[i * 4 + 1]! / 32 - 1024];
    const z = land.height(x, y) - 0.05;
    f.set([x, y, z], i * 4);
    u.set([raw[i * 4 + 2]!, raw[i * 4 + 3]!], i * 8 + 6);
    const c = Math.floor((y + 1024) / 32) * 64 + Math.floor((x + 1024) / 32);
    if (c !== cell) {
      cell = c;
      patches.push({
        first: i,
        count: 0,
        middle: [Math.floor(x / 32) * 32 + 16, Math.floor(y / 32) * 32 + 16, z],
      });
    }
    patches.at(-1)!.count++;
  }
  const stands = filled(device, 'shrubs', f, GPUBufferUsage.VERTEX);
  const grades = GRADES.map(([sprays, wide], i) => {
    const g = shrub(sprays, wide, i < 1);
    return {
      corners: filled(device, 'shrub', g.corners, GPUBufferUsage.VERTEX),
      threes: filled(device, 'shrub threes', g.threes, GPUBufferUsage.INDEX),
      count: g.threes.length,
    };
  });
  const map = sheet(device, 'leaves', [1024, 512], 'rgba8unorm', { mips: 6 });
  device.queue.copyExternalImageToTexture(
    { source: leaves() },
    { texture: map.texture, premultipliedAlpha: true },
    [1024, 512],
  );
  const encoder = device.createCommandEncoder();
  shrink(map.texture, encoder);
  device.queue.submit([encoder.finish()]);
  const layout = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, texture: {} }],
  });
  return {
    layout,
    group: device.createBindGroup({ layout, entries: [{ binding: 0, resource: map.view }] }),
    buffers: [
      {
        arrayStride: 32,
        attributes: [
          { shaderLocation: 0, offset: 0, format: 'float32x3' },
          { shaderLocation: 1, offset: 12, format: 'float32x3' },
          { shaderLocation: 2, offset: 24, format: 'float32x2' },
        ],
      },
      {
        arrayStride: 16,
        stepMode: 'instance',
        attributes: [
          { shaderLocation: 3, offset: 0, format: 'float32x3' },
          { shaderLocation: 4, offset: 12, format: 'unorm16x2' },
        ],
      },
    ],
    draw(pass, eye, planes, coarser = 0, within) {
      pass.setVertexBuffer(1, stands);
      const seen: Patch[][] = GRADES.map(() => []);
      for (const p of patches) {
        const e: V3 = [p.middle[0] - eye[0], p.middle[1] - eye[1], p.middle[2] - eye[2]];
        const far = Math.max(0, Math.hypot(...e) - 23);
        if (far > 900) continue;
        if (
          within &&
          Math.hypot(p.middle[0] - within.at[0], p.middle[1] - within.at[1]) > within.reach * 1.5 + 23
        )
          continue;
        if (planes.some((q) => dot(q, e) < -34)) continue;
        const grade = GRADES.findIndex((g) => far < g[2]);
        seen[Math.min(grade + coarser, GRADES.length - 1)]!.push(p);
      }
      for (const [i, g] of grades.entries()) {
        if (seen[i]!.length === 0) continue;
        pass.setVertexBuffer(0, g.corners);
        pass.setIndexBuffer(g.threes, 'uint32');
        for (const p of seen[i]!) pass.drawIndexed(g.count, p.count, 0, 0, p.first);
      }
    },
  };
}
