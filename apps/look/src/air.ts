import { state as airState, gives, pictures, steps } from '../../../content/forms/air/form.ts';
import { buffer, type Sheet, shader, sheet } from './gpu.ts';

/** Numbers of the air as the shader reads them. */
const NUMBERS = `struct State { ${Object.entries(gives)
  .map(([k, t]) => `${k}: ${t}`)
  .join(', ')} }\n`;
export const airNumbers = (at: number) => `${NUMBERS}@group(0) @binding(${at}) var<uniform> state: State;\n`;

export interface Air {
  numbers: GPUBuffer;
  tables: Record<keyof typeof pictures, Sheet>;
}

/** Works out the three tables of the air once. They stay good until the air itself changes. */
export async function air(device: GPUDevice, radius: number): Promise<Air> {
  const n = airState({ air: 1, haze: 1, ozone: 1 }, radius);
  const raw = new Float32Array(24);
  raw.set([n.radius, n.high, n.gas_high, n.haze_high, n.haze_white, n.haze_forward]);
  raw.set(n.gas, 8);
  raw.set(n.haze, 12);
  raw.set(n.ozone, 16);
  raw.set(n.ground, 20);
  const numbers = buffer(device, 'air', raw.byteLength, GPUBufferUsage.UNIFORM);
  device.queue.writeBuffer(numbers, 0, raw);
  const smooth = device.createSampler({ minFilter: 'linear', magFilter: 'linear' });
  const tables = {} as Air['tables'];
  const encoder = device.createCommandEncoder();
  for (const step of steps) {
    const p = pictures[step.fills];
    const stack = 'shape' in p;
    const [w, h, d = 1] = p.size as readonly [number, number, number?];
    const made = sheet(device, step.fills, [w, h, d], 'rgba16float', { stack, store: true });
    const known = (Object.keys(tables) as (keyof typeof pictures)[]).filter((k) =>
      step.shader.includes(`${k}(vec2f`),
    );
    const reads = known
      .map(
        (k, i) => `@group(0) @binding(${i + 3}) var ${k}_map: texture_2d<f32>;
fn ${k}(uv: vec2f) -> vec4f { return textureSampleLevel(${k}_map, smooth_stop, uv, 0.0); }`,
      )
      .join('\n');
    const module = await shader(
      device,
      step.fills,
      `${airNumbers(0)}@group(0) @binding(1) var made: texture_storage_2d${stack ? '_array' : ''}<rgba16float, write>;
${known.length ? '@group(0) @binding(2) var smooth_stop: sampler;' : ''}
${reads}
${step.shader}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) at: vec3u) {
  if (at.x < ${w}u && at.y < ${h}u) { textureStore(made, at.xy, ${stack ? 'at.z, ' : ''}fill(at)); }
}`,
    );
    const line = device.createComputePipeline({ label: step.fills, layout: 'auto', compute: { module } });
    const pass = encoder.beginComputePass();
    pass.setPipeline(line);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: line.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: { buffer: numbers } },
          { binding: 1, resource: made.view },
          ...(known.length ? [{ binding: 2, resource: smooth }] : []),
          ...known.map((k, i) => ({ binding: i + 3, resource: tables[k].view })),
        ],
      }),
    );
    pass.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8), d);
    pass.end();
    tables[step.fills] = made;
  }
  device.queue.submit([encoder.finish()]);
  return { numbers, tables };
}
