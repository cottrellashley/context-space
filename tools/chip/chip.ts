/**
 * A graphics chip without a browser, for tests and for looking at a form from the command line.
 *
 * It takes the real chip of the computer if there is one. If not, it looks for a driver that does the same work on the
 * processor, which is slow and exact enough. If there is none of those either, shaders can still be compiled, and
 * `draws` is false.
 */
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { create, globals } from 'webgpu';

export interface Chip {
  readonly device: GPUDevice;
  readonly name: string;
  /** Whether it can work and draw, and not only compile. */
  readonly draws: boolean;
}

Object.assign(globalThis, globals);

// The gpu has to stay in reach for as long as anything made with it is in use.
let held: { gpu: GPU; chip: Chip } | undefined;

/** The one chip that everything in this process shares. */
export async function chip(): Promise<Chip> {
  if (held) return held.chip;
  // on Linux, a computer with a graphics chip shows it here
  const real = process.platform !== 'linux' || existsSync('/dev/dri');
  const driver = process.env.VK_ICD_FILENAMES ?? softwareDriver();
  if (!real && driver) process.env.VK_ICD_FILENAMES = driver;
  for (const backend of real ? ['', 'null'] : driver ? ['vulkan', 'null'] : ['null']) {
    const gpu = create(backend ? [`backend=${backend}`] : []);
    const adapter = await gpu.requestAdapter().catch(() => null);
    if (!adapter) continue;
    const { limits } = adapter;
    const device = await adapter.requestDevice({
      requiredFeatures: (['timestamp-query', 'float32-filterable', 'texture-compression-bc'] as const).filter(
        (f) => adapter.features.has(f),
      ),
      requiredLimits: {
        maxBufferSize: limits.maxBufferSize,
        maxStorageBufferBindingSize: limits.maxStorageBufferBindingSize,
      },
    });
    const draws = backend !== 'null';
    held = {
      gpu,
      chip: { device, draws, name: draws ? adapter.info.description || adapter.info.vendor : 'none' },
    };
    return held.chip;
  }
  throw new Error('No graphics chip, and none could be stood in for.');
}

/** What is wrong with a shader, one line for each fault. Empty when it compiles. */
export async function faultsIn(code: string): Promise<string[]> {
  const { device } = await chip();
  device.pushErrorScope('validation');
  const module = device.createShaderModule({ code });
  const said = await module.getCompilationInfo();
  await device.popErrorScope();
  const lines = code.split('\n');
  return said.messages
    .filter((m) => m.type === 'error')
    .map((m) => `${m.lineNum}:${m.linePos} ${m.message}\n    ${lines[m.lineNum - 1]?.trim() ?? ''}`);
}

/**
 * Runs `fn answer(i: u32) -> vec4f` for each i up to `count`, and gives back the numbers.
 * The code may be as long as it likes in front of it.
 */
export async function ask(code: string, count: number): Promise<Float32Array> {
  const { device } = await chip();
  device.pushErrorScope('validation');
  const size = count * 16;
  const out = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
  const back = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const module = device.createShaderModule({
    code: `${code}
@group(0) @binding(0) var<storage, read_write> asked: array<vec4f>;
@compute @workgroup_size(1) fn asking(@builtin(global_invocation_id) id: vec3u) { asked[id.x] = answer(id.x); }`,
  });
  const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module } });
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginComputePass();
  pass.setPipeline(pipeline);
  pass.setBindGroup(
    0,
    device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [{ binding: 0, resource: { buffer: out } }],
    }),
  );
  pass.dispatchWorkgroups(count);
  pass.end();
  encoder.copyBufferToBuffer(out, 0, back, 0, size);
  device.queue.submit([encoder.finish()]);
  const fault = await device.popErrorScope();
  if (fault) throw new Error(fault.message);
  await back.mapAsync(GPUMapMode.READ);
  const numbers = new Float32Array(back.getMappedRange().slice(0));
  back.destroy();
  out.destroy();
  return numbers;
}

/** A driver that needs no graphics chip: the one that comes with Chromium, or Mesa's. */
function softwareDriver(): string | undefined {
  const mesa = ['x86_64', 'aarch64'].map((m) => `/usr/share/vulkan/icd.d/lvp_icd.${m}.json`);
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '/opt/pw-browsers';
  const browsers = existsSync(root) ? readdirSync(root).map((d) => join(root, d)) : [];
  const inside = browsers.flatMap((d) =>
    ['chrome-linux64', 'chrome-linux', 'chrome-headless-shell-linux64'].map((c) =>
      join(d, c, 'vk_swiftshader_icd.json'),
    ),
  );
  return [...mesa, '/usr/share/vulkan/icd.d/lvp_icd.json', ...inside].find((f) => existsSync(f));
}
