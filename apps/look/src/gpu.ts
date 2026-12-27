/** A thin layer over WebGPU, for this bench only. The engine has its own. */

export interface Gpu {
  device: GPUDevice;
  /** The picture to draw into, for a window of this size. */
  target(w: number, h: number): GPUTexture;
  format: GPUTextureFormat;
  /** Put a still on the canvas. A computer without a graphics chip can draw stills too. */
  show(): Promise<void>;
}

export async function open(canvas: HTMLCanvasElement, still: boolean): Promise<Gpu> {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('This page needs a browser with WebGPU, such as Chrome, Edge or Safari 26.');
  if (!adapter.features.has('float32-filterable'))
    throw new Error('This graphics chip cannot smooth fine heights.');
  const device = await adapter.requestDevice({
    requiredFeatures: [
      'float32-filterable',
      ...(adapter.features.has('timestamp-query') ? (['timestamp-query'] as const) : []),
    ],
    requiredLimits: {
      maxColorAttachmentBytesPerSample: Math.min(adapter.limits.maxColorAttachmentBytesPerSample, 64),
    },
  });
  let told = 0;
  device.addEventListener('uncapturederror', (e) => {
    if (told++ < 3) console.error(e.error.message);
  });
  void device.lost.then((l) => console.error(`lost: ${l.message}`));
  if (!still) {
    const context = canvas.getContext('webgpu')!;
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format, alphaMode: 'opaque' });
    return { device, format, target: () => context.getCurrentTexture(), show: async () => {} };
  }
  let texture: GPUTexture | undefined;
  const target = (w: number, h: number) => {
    if (texture?.width !== w || texture.height !== h)
      texture = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: 0x11 });
    return texture;
  };
  const show = async () => {
    const [w, h] = [texture!.width, texture!.height];
    const row = Math.ceil((w * 4) / 256) * 256;
    const out = device.createBuffer({
      size: row * h,
      usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    });
    const encoder = device.createCommandEncoder();
    encoder.copyTextureToBuffer({ texture: texture! }, { buffer: out, bytesPerRow: row }, [w, h]);
    device.queue.submit([encoder.finish()]);
    await out.mapAsync(GPUMapMode.READ);
    const raw = new Uint8Array(out.getMappedRange());
    const flat = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) flat.set(raw.subarray(y * row, y * row + w * 4), y * w * 4);
    canvas.getContext('2d')!.putImageData(new ImageData(flat, w, h), 0, 0);
  };
  return { device, format: 'rgba8unorm', target, show };
}

export async function shader(device: GPUDevice, name: string, code: string): Promise<GPUShaderModule> {
  const module = device.createShaderModule({ label: name, code });
  const wrong = (await module.getCompilationInfo()).messages.filter((m) => m.type === 'error');
  if (wrong.length === 0) return module;
  const lines = code.split('\n');
  const told = wrong.map(
    (m) => `${name}:${m.lineNum}:${m.linePos} ${m.message}\n    ${lines[m.lineNum - 1]?.slice(0, 300)}`,
  );
  throw new Error(told.join('\n'));
}

const T = { read: 0x04, write: 0x08, draw: 0x10, from: 0x01, to: 0x02 };

export interface Sheet {
  texture: GPUTexture;
  view: GPUTextureView;
}

export function sheet(
  device: GPUDevice,
  label: string,
  size: readonly [number, number, number?],
  format: GPUTextureFormat,
  more: { stack?: boolean; mips?: number; store?: boolean; draw?: boolean } = {},
): Sheet {
  const texture = device.createTexture({
    label,
    size: [size[0], size[1], size[2] ?? 1],
    format,
    mipLevelCount: more.mips ?? 1,
    usage:
      T.read |
      T.from |
      T.to |
      (more.store ? T.write : 0) |
      (format === 'r32float' && !more.draw ? 0 : T.draw),
  });
  return { texture, view: texture.createView({ dimension: more.stack ? '2d-array' : '2d' }) };
}

export function buffer(device: GPUDevice, label: string, bytes: number, usage: number): GPUBuffer {
  return device.createBuffer({
    label,
    size: Math.ceil(bytes / 16) * 16,
    usage: usage | GPUBufferUsage.COPY_DST,
  });
}

export function filled(
  device: GPUDevice,
  label: string,
  data: ArrayBufferView<ArrayBuffer>,
  usage: number,
): GPUBuffer {
  const b = buffer(device, label, data.byteLength, usage);
  device.queue.writeBuffer(b, 0, data);
  return b;
}

/** Makes the smaller copies of a picture, each half as wide as the one before. */
export async function shrinker(device: GPUDevice) {
  const module = await shader(
    device,
    'shrink',
    `@group(0) @binding(0) var source: texture_2d<f32>; @group(0) @binding(1) var smooth_stop: sampler;
    @vertex fn v(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0); }
    @fragment fn f(@builtin(position) at: vec4f) -> @location(0) vec4f { return textureSampleLevel(source, smooth_stop, at.xy * 2.0 / vec2f(textureDimensions(source)), 0.0); }`,
  );
  const sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' });
  const lines = new Map<string, GPURenderPipeline>();
  return (texture: GPUTexture, encoder: GPUCommandEncoder) => {
    let line = lines.get(texture.format);
    if (!line) {
      line = device.createRenderPipeline({
        layout: 'auto',
        vertex: { module },
        fragment: { module, targets: [{ format: texture.format }] },
      });
      lines.set(texture.format, line);
    }
    for (let layer = 0; layer < texture.depthOrArrayLayers; layer++) {
      for (let mip = 1; mip < texture.mipLevelCount; mip++) {
        const view = (m: number) =>
          texture.createView({
            dimension: '2d',
            baseArrayLayer: layer,
            arrayLayerCount: 1,
            baseMipLevel: m,
            mipLevelCount: 1,
          });
        const pass = encoder.beginRenderPass({
          colorAttachments: [{ view: view(mip), loadOp: 'clear', storeOp: 'store' }],
        });
        pass.setPipeline(line);
        pass.setBindGroup(
          0,
          device.createBindGroup({
            layout: line.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: view(mip - 1) },
              { binding: 1, resource: sampler },
            ],
          }),
        );
        pass.draw(3);
        pass.end();
      }
    }
  };
}
