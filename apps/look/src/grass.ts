import { tuft } from '../../../content/forms/grass/grass.ts';
import { filled } from './gpu.ts';
import type { Land } from './land.ts';
import { dot, type V3 } from './view.ts';

const PATCH = 8;
/** How many blades, how wide each is, in how many pieces, how many tufts to a patch, and up to how far away. */
const GRADES = [
  [22, 0.035, 3, 900, 14],
  [9, 0.075, 2, 900, 36],
  [6, 0.14, 1, 420, 150],
] as const;

export interface Grass {
  buffers: GPUVertexBufferLayout[];
  draw(pass: GPURenderPassEncoder, eye: V3, planes: readonly V3[], reach?: number, coarser?: number): void;
}

export function grass(device: GPUDevice, land: Land): Grass {
  const grades = GRADES.map(([blades, wide, bends]) => {
    const t = tuft(blades, wide, bends);
    return {
      corners: filled(device, 'tuft', t.corners, GPUBufferUsage.VERTEX),
      threes: filled(device, 'tuft threes', t.threes, GPUBufferUsage.INDEX),
      count: t.threes.length,
    };
  });
  const heights = new Map<number, number>();
  return {
    buffers: [
      {
        arrayStride: 32,
        attributes: [
          { shaderLocation: 0, offset: 0, format: 'float32x4' },
          { shaderLocation: 1, offset: 16, format: 'float32x4' },
        ],
      },
    ],
    draw(pass, eye, planes, reach = 150, coarser = 0) {
      const seen: number[][] = GRADES.map(() => []);
      const [cx, cy] = [Math.floor((eye[0] + 1024) / PATCH), Math.floor((eye[1] + 1024) / PATCH)];
      const n = Math.ceil(reach / PATCH);
      for (let j = Math.max(0, cy - n); j <= Math.min(255, cy + n); j++)
        for (let i = Math.max(0, cx - n); i <= Math.min(255, cx + n); i++) {
          const which = j * 256 + i;
          const [x, y] = [(i + 0.5) * PATCH - 1024, (j + 0.5) * PATCH - 1024];
          let h = heights.get(which);
          if (h === undefined) {
            h = land.height(x, y);
            heights.set(which, h);
          }
          if (h < 2) continue;
          const e: V3 = [x - eye[0], y - eye[1], h - eye[2]];
          const far = Math.max(0, Math.hypot(...e) - 6);
          if (far > reach || planes.some((q) => dot(q, e) < -10)) continue;
          const grade = GRADES.findIndex((g) => far < g[4]);
          if (grade >= 0) seen[Math.min(grade + coarser, GRADES.length - 1)]!.push(which);
        }
      for (const [i, g] of grades.entries()) {
        if (seen[i]!.length === 0) continue;
        pass.setVertexBuffer(0, g.corners);
        pass.setIndexBuffer(g.threes, 'uint32');
        for (const which of seen[i]!) pass.drawIndexed(g.count, GRADES[i]![3], 0, 0, which * 1024);
      }
    },
  };
}
