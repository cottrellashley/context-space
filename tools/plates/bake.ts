/**
 * The page of the baker. It draws the solid models and the ground with their own forms, seen from the one angle, and
 * turns them into flat plates. `run.mjs` opens it, tells it what to make, and keeps what it sends back.
 */
import {
  dot,
  EDGE,
  corner as edgeOf,
  type Place,
  RISE,
  SLANT,
  side,
  TALL,
  WIDE,
  words,
} from '../../apps/cape/src/page.ts';
import { buffer, filled, open, type Sheet, shader, sheet, shrinker } from '../../apps/look/src/gpu.ts';
import { load } from '../../apps/look/src/land.ts';
import { CELLS, piece, pieces } from '../../apps/look/src/net.ts';
import { sun, turned, type V3 } from '../../apps/look/src/view.ts';
import { make as temple } from '../../content/assets/temple-of-poseidon/make.ts';
import marbleCode from '../../content/assets/temple-of-poseidon/marble.wgsl?raw';
import builtCode from '../../content/forms/built/built.wgsl?raw';
import earthOwn from '../../content/forms/earth/earth.wgsl?raw';
import grainCode from '../../content/forms/earth/grain.wgsl?raw';
import squaresCode from '../../content/forms/earth/squares.wgsl?raw';
import seaCode from '../../content/forms/sea/sea.wgsl?raw';
import { leaves, shrub } from '../../content/forms/shrub/shrub.ts';
import shrubCode from '../../content/forms/shrub/shrub.wgsl?raw';
import noiseCode from '../../packages/contract/wgsl/noise.wgsl?raw';
import sharedCode from '../../packages/contract/wgsl/shared.wgsl?raw';
import { light, ROWS } from './light.ts';
import bedCode from './wgsl/bed.wgsl?raw';
import groundCode from './wgsl/ground.wgsl?raw';
import partsCode from './wgsl/parts.wgsl?raw';
import pressCode from './wgsl/press.wgsl?raw';
import reachCode from './wgsl/reach.wgsl?raw';
import shrubsCode from './wgsl/shrubs.wgsl?raw';
import throwCode from './wgsl/throw.wgsl?raw';

const earthCode = `${grainCode}\n${earthOwn}`;

/** What to make: some squares of one level, and the years to show them in. */
export interface Job {
  level: number;
  x: number;
  y: number;
  wide: number;
  tall: number;
  /** If the temple stands here, the first year has to be one in which it is not there yet. */
  years: number[];
  /** For a year in which every part stands where it did in an earlier one: which one. It has the same shadows. */
  same?: (number | undefined)[];
  /** Whether the thing made of parts stands on these squares or throws its shadow there. */
  parts: boolean;
  /** In how many steps the Sun goes over, and from how many sides the sky is looked at. */
  steps: number;
  ways: number;
  /** The day whose Sun it is. */
  day: string;
  /** Where the pictures are sent. */
  to: string;
}

const MOST = 6000;
interface State {
  year: number;
  dots: GPUBuffer;
  made: GPUBuffer;
  days: GPUBuffer;
  told: GPUBuffer;
  parts: GPUBuffer;
  reach?: GPUBindGroup;
}

/** How high the temple stands, and how far it and what falls from it reach from its middle, in metres. */
const STANDS = 71.28;
const NEAR = 24;
/** Never, in years. */
const LONG_AGO = -1e6;

async function main() {
  const { device } = await open(document.createElement('canvas'), true);
  const shrink = await shrinker(device);
  const land = await load(device, shrink);
  const place: Place = { lon: land.lon, lat: land.lat };
  const [V, F, C] = [GPUShaderStage.VERTEX, GPUShaderStage.FRAGMENT, GPUShaderStage.COMPUTE];
  const all = V | F | C;
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: all, buffer: {} },
      { binding: 1, visibility: all, sampler: {} },
      { binding: 2, visibility: all, sampler: {} },
      ...[4, 5, 6, 12].map((binding) => ({
        binding,
        visibility: all,
        texture: { viewDimension: '2d-array' as const },
      })),
    ],
  });
  const bed = buffer(device, 'bed', 224, GPUBufferUsage.UNIFORM);
  const stop = { minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear' } as const;
  const shared = device.createBindGroup({
    layout,
    entries: [
      { binding: 0, resource: { buffer: bed } },
      { binding: 1, resource: device.createSampler(stop) },
      { binding: 2, resource: device.createSampler({ ...stop, maxAnisotropy: 8 }) },
      { binding: 4, resource: land.heights.view },
      { binding: 5, resource: land.colours.view },
      { binding: 6, resource: land.shapes.view },
      { binding: 12, resource: land.globe.view },
    ],
  });
  // of the sea only its colours are needed here, and none of its waves
  const seaColours = seaCode.match(/^const SEA_\w+ = .*$/gm)!.join('\n');
  const common = [sharedCode, noiseCode, words(place), bedCode, squaresCode, seaColours].join('\n');
  const make = (name: string, ...more: string[]) => shader(device, name, [common, ...more].join('\n'));
  const [groundM, partsM, shrubsM, throwM, pressM, reachM] = await Promise.all([
    make('ground', `const CELLS = ${CELLS}.0;`, earthCode, groundCode),
    make('parts', earthCode, builtCode, marbleCode, partsCode),
    make('shrubs', shrubCode, shrubsCode),
    make('throw', `const CELLS = ${CELLS}.0;`, earthCode, builtCode, throwCode),
    make('press', pressCode),
    make('reach', reachCode),
  ]);

  const PAINT: GPUTextureFormat[] = ['rgba8unorm-srgb', 'rgba16float', 'rgba32float', 'rg32float'];
  const net: GPUVertexBufferLayout[] = [
    { arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }] },
    {
      arrayStride: 16,
      stepMode: 'instance',
      attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x4' }],
    },
  ];
  const line = (
    module: GPUShaderModule,
    name: string,
    layouts: GPUBindGroupLayout[],
    buffers: GPUVertexBufferLayout[],
  ) =>
    device.createRenderPipeline({
      label: name,
      layout: device.createPipelineLayout({ bindGroupLayouts: layouts }),
      vertex: { module, entryPoint: `${name}_net`, buffers },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: { format: 'depth32float', depthCompare: 'greater-equal', depthWriteEnabled: true },
      fragment: { module, entryPoint: `${name}_paint`, targets: PAINT.map((format) => ({ format })) },
    });
  const throws = (entryPoint: string, buffers: GPUVertexBufferLayout[]) =>
    device.createRenderPipeline({
      label: entryPoint,
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
      vertex: { module: throwM, entryPoint, buffers },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: {
        format: 'depth32float',
        depthCompare: 'greater',
        depthWriteEnabled: true,
        depthBias: -2,
        depthBiasSlopeScale: -2,
      },
    });
  const thrown = throws('thrown', [
    { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] },
  ]);
  const thrownNear = throws('thrown_near', [
    { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] },
  ]);
  const domes = throws('dome', [
    { arrayStride: 12, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x3' }] },
    {
      arrayStride: 16,
      stepMode: 'instance',
      attributes: [
        { shaderLocation: 1, offset: 0, format: 'float32x3' },
        { shaderLocation: 2, offset: 12, format: 'unorm16x2' },
      ],
    },
  ]);
  const ground = line(groundM, 'ground', [layout], net);

  // the temple
  const partL = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: V, buffer: { type: 'read-only-storage' } },
      { binding: 1, visibility: V | F, buffer: {} },
    ],
  });
  const built = [temple(0), temple(1), temple(2)];
  const stand = filled(
    device,
    'stand',
    new Float32Array([0, 0, STANDS, ((90 - 104.7) * Math.PI) / 180]),
    GPUBufferUsage.UNIFORM,
  );
  const partRows = filled(device, 'parts', built[0]!.rows, GPUBufferUsage.STORAGE);
  const house = {
    rows: partRows,
    group: device.createBindGroup({
      layout: partL,
      entries: [
        { binding: 0, resource: { buffer: partRows } },
        { binding: 1, resource: { buffer: stand } },
      ],
    }),
    grades: built.map((t) => ({
      corners: filled(device, 'corners', t.corners, GPUBufferUsage.VERTEX | GPUBufferUsage.STORAGE),
      threes: filled(device, 'threes', t.threes, GPUBufferUsage.INDEX),
      count: t.threes.length,
      many: t.corners.length / 8,
    })),
  };
  const hewn: GPUVertexBufferLayout[] = [
    {
      arrayStride: 32,
      attributes: [
        { shaderLocation: 0, offset: 0, format: 'float32x3' },
        { shaderLocation: 1, offset: 12, format: 'float32x3' },
        { shaderLocation: 2, offset: 24, format: 'float32x2' },
      ],
    },
  ];
  const parts = line(partsM, 'part', [layout, partL], hewn);

  /** Where the parts are, before they are painted, so that only what is seen is painted. */
  const partsFirst = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout, partL] }),
    vertex: { module: partsM, entryPoint: 'part_net', buffers: hewn },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth32float', depthCompare: 'greater', depthWriteEnabled: true },
  });

  // the shrubs
  const raw = new Uint16Array(await (await fetch('./plants.bin')).arrayBuffer());
  const many = raw.length / 4;
  const rows = new ArrayBuffer(many * 16);
  const [f, u] = [new Float32Array(rows), new Uint16Array(rows)];
  for (let i = 0; i < many; i++) {
    const [x, y] = [raw[i * 4]! / 32 - 1024, raw[i * 4 + 1]! / 32 - 1024];
    f.set([x, y, land.height(x, y) - 0.05], i * 4);
    u.set([raw[i * 4 + 2]!, raw[i * 4 + 3]!], i * 8 + 6);
  }
  const leafL = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: F, texture: {} }] });
  const leaf = sheet(device, 'leaves', [1024, 512], 'rgba8unorm', { mips: 6 });
  device.queue.copyExternalImageToTexture(
    { source: leaves() },
    { texture: leaf.texture, premultipliedAlpha: true },
    [1024, 512],
  );
  const first = device.createCommandEncoder();
  shrink(leaf.texture, first);
  device.queue.submit([first.finish()]);
  const bush = {
    domes: [dome(9, [0.8, 0.42, 0]), dome(5, [0.5])].map((plain) => ({
      corners: filled(device, 'dome', plain.corners, GPUBufferUsage.VERTEX),
      threes: filled(device, 'dome threes', plain.threes, GPUBufferUsage.INDEX),
      count: plain.threes.length,
    })),
    group: device.createBindGroup({ layout: leafL, entries: [{ binding: 0, resource: leaf.view }] }),
    grades: (
      [
        [560, 0.4],
        [150, 0.68],
        [46, 0.95],
        [14, 1.4],
      ] as const
    ).map(([sprays, wide], i) => {
      const g = shrub(sprays, wide, i < 1);
      return {
        corners: filled(device, 'shrub', g.corners, GPUBufferUsage.VERTEX),
        threes: filled(device, 'shrub threes', g.threes, GPUBufferUsage.INDEX),
        count: g.threes.length,
      };
    }),
  };
  const shrubs = line(
    shrubsM,
    'shrub',
    [layout, leafL],
    [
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
  );

  const tile = piece();
  const corners = filled(device, 'corners', tile.at, GPUBufferUsage.VERTEX);
  const nets = [1, 2].map((skip) => {
    const { three } = piece(skip);
    return { count: three.length, threes: filled(device, 'threes', three, GPUBufferUsage.INDEX) };
  });
  const shadeNear = device.createSampler({ compare: 'greater', minFilter: 'linear', magFilter: 'linear' });
  const store = (binding: number, write = true) => ({
    binding,
    visibility: C,
    buffer: { type: write ? ('storage' as const) : ('read-only-storage' as const) },
  });
  const pressL = device.createBindGroupLayout({
    entries: [
      ...[0, 1, 2, 3].map((binding) => ({
        binding,
        visibility: C,
        texture: { sampleType: 'unfilterable-float' as const },
      })),
      store(4),
      store(5),
      store(6),
    ],
  });
  const reachL = device.createBindGroupLayout({
    entries: [
      store(0, false),
      store(1),
      { binding: 2, visibility: C, texture: { sampleType: 'depth' } },
      { binding: 3, visibility: C, sampler: { type: 'comparison' } },
      { binding: 4, visibility: C, texture: { sampleType: 'depth' } },
      store(5),
      store(6),
    ],
  });
  const compute = (module: GPUShaderModule, entryPoint: string, l: GPUBindGroupLayout) =>
    device.createComputePipeline({
      label: entryPoint,
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout, l] }),
      compute: { module, entryPoint },
    });
  const pressLine = compute(pressM, 'press', pressL);
  const beginLine = compute(reachM, 'begin', reachL);
  const stillLine = compute(reachM, 'reach_still', reachL);
  const reachLine = compute(reachM, 'reach', reachL);
  const tellLine = compute(reachM, 'tell', reachL);
  const throwL = device.createBindGroupLayout({
    entries: [store(0, false), store(1), store(2, false), { binding: 3, visibility: C, buffer: {} }],
  });
  const putGround = compute(throwM, 'put_ground', throwL);
  const putParts = compute(throwM, 'put_parts', throwL);

  /** Which shrubs stand near a spot, as runs in the list. */
  const near = (x: number, y: number, reach: number) => {
    const runs: [number, number][] = [];
    for (let i = 0; i < many; i++) {
      if (Math.hypot(f[i * 4]! - x, f[i * 4 + 1]! - y) > reach) continue;
      const last = runs.at(-1);
      if (last && last[0] + last[1] === i) last[1]++;
      else runs.push([i, 1]);
    }
    return runs;
  };
  const group = (l: GPUBindGroupLayout, ...r: GPUBindingResource[]) =>
    device.createBindGroup({ layout: l, entries: r.map((resource, binding) => ({ binding, resource })) });
  const VERTEX = GPUBufferUsage.VERTEX;
  const STORE = GPUBufferUsage.STORAGE;

  const bake = async (job: Job) => {
    const began = performance.now();
    const d = dot(place, job.level);
    const [w, h] = [job.wide * WIDE + 2 * EDGE, job.tall * TALL + 2 * EDGE];
    const [west, north] = edgeOf(place, job.level, job.x, job.y);
    // a dot is a little taller than it is wide, because a plate has whole dots
    const tallDot = (side(place, job.level) * SLANT) / TALL;
    const foot = north * SLANT - (job.tall * TALL + EDGE) * tallDot;
    const [mx, my] = [
      west + (job.wide * side(place, job.level)) / 2,
      north - (job.tall * side(place, job.level)) / 2,
    ];
    const high = Math.max(land.height(mx, my), 0);
    const middle: V3 = [mx, my - high, high];
    const reach = Math.hypot(w * d, (h * d) / SLANT) / 2 + Math.min(30 + w * d * 0.12, 700);
    const shade = Math.min(4096, 1024 * Math.ceil((2 * reach) / d / 1024));
    const hasHouse = job.parts;
    const years = hasHouse ? job.years : job.years.slice(0, 1);
    const [W, H] = [w * 2, h * 2];
    const sheets = () => [
      ...PAINT.map((format, i) => sheet(device, `paint ${i}`, [W, H], format)),
      sheet(device, 'depth', [W, H], 'depth32float'),
    ];
    const base = sheets();
    const paint = hasHouse ? sheets() : base;
    const map = (label: string, wide: number) => sheet(device, label, [wide, wide], 'depth32float');
    const still = map('still', shade);
    const close = map('close', hasHouse ? (d < 0.1 ? 2048 : 1024) : 1);
    const [old, stillLit] = [
      buffer(device, 'old', w * h * 16, STORE),
      buffer(device, 'still lit', w * h * 4, STORE),
    ];

    // the ground, in an even net for the picture, and in one that grows coarser with the distance for its shadows
    const even: number[] = [];
    const n = Math.max(2 * d, 0.12) * CELLS;
    const [bx, up] = [(w * d) / 2 + n, (h * d) / SLANT / 2 + n];
    for (let y = -up - Math.min(700, up * 2 + 90); y < up + 60; y += n)
      for (let x = -bx; x < bx; x += n) even.push(middle[0] + x, middle[1] + y, n, 1e9);
    const evenly = filled(device, 'net', new Float32Array(even), VERTEX);
    const eye: V3 = [middle[0], middle[1], middle[2] + reach * 0.3];
    const list = new Float32Array(MOST * 4);
    const count = pieces(eye, [], list);
    let kept = 0;
    for (let i = 0; i < count; i++) {
      const [x, y, wide] = [list[i * 4]!, list[i * 4 + 1]!, list[i * 4 + 2]!];
      const far = Math.hypot(x + wide / 2 - middle[0], y + wide / 2 - middle[1]) - wide * 0.71;
      if (far < Math.max(4 * reach, 1500)) list.copyWithin(kept++ * 4, i * 4, i * 4 + 4);
    }
    const farNet = filled(device, 'far net', list.slice(0, kept * 4), STORE);
    const farAt = buffer(device, 'far corners', kept * (CELLS + 1) ** 2 * 12, STORE | VERTEX);
    const hasBushes = d < 3;
    const grade = d < 0.05 ? 0 : d < 0.15 ? 1 : d < 0.6 ? 2 : 3;
    const seen = hasBushes ? near(middle[0], middle[1], reach + 20) : [];
    const casting = d < 0.7 ? near(middle[0], middle[1], reach * 1.1 + 25) : [];

    const raw = new Float32Array(56);
    const seenFrom = (t: ArrayLike<number>, wide: number, about: V3, to: number) => {
      const deep = 1 / (2 * reach + 6000);
      for (let c = 0; c < 4; c++)
        raw.set([t[c * 4]! / wide, t[c * 4 + 1]! / wide, t[c * 4 + 2]! * deep, 0], to + c * 4);
      const off = [0, 1, 2].map((k) => -about.reduce((sum, a, c) => sum + a * raw[to + c * 4 + k]!, 0));
      raw.set([off[0]!, off[1]!, 0.5 + off[2]!, 1], to + 12);
    };
    const set = (year: number, step: readonly number[], light?: V3) => {
      raw.set([west - EDGE * d, foot, d, year]);
      raw.set([w, h, 0, 0], 4);
      raw.set([...eye, 4 * reach + 4000], 8);
      raw.set([...middle, tallDot], 12);
      if (light) {
        const t = turned(
          [-light[0], -light[1], -light[2]],
          Math.abs(light[2]) > 0.95 ? [0, 1, 0] : [0, 0, 1],
        );
        seenFrom(t, reach, [0, 0, 0], 16);
        seenFrom(t, NEAR, [-middle[0], -middle[1], STANDS + 5 - middle[2]], 40);
        raw.set([...light, (2 * reach) / shade], 32);
      }
      raw.set(step, 36);
      device.queue.writeBuffer(bed, 0, raw);
    };
    const count_ = (
      encoder: GPUCommandEncoder,
      line: GPUComputePipeline,
      g: GPUBindGroup,
      lots: readonly number[],
    ) => {
      const p = encoder.beginComputePass();
      p.setPipeline(line);
      p.setBindGroup(0, shared);
      p.setBindGroup(1, g);
      p.dispatchWorkgroups(lots[0]!, lots[1] ?? 1);
      p.end();
    };
    const wide = Math.ceil((w * h) / 64 / 60000);
    const lots = [Math.ceil((w * h) / 64 / wide), wide];
    const told: Record<string, number> = {};
    let since = performance.now();
    const took = async (name: string) => {
      await device.queue.onSubmittedWorkDone();
      told[name] = (told[name] ?? 0) + (performance.now() - since) / 1000;
      since = performance.now();
    };
    const work = (f: (encoder: GPUCommandEncoder) => void) => {
      const encoder = device.createCommandEncoder();
      f(encoder);
      device.queue.submit([encoder.finish()]);
      return device.queue.onSubmittedWorkDone();
    };
    const picture = (encoder: GPUCommandEncoder, to: Sheet[], again: boolean) =>
      encoder.beginRenderPass({
        colorAttachments: to.slice(0, 4).map((q) => ({
          view: q.view,
          loadOp: again ? 'load' : 'clear',
          storeOp: 'store',
          clearValue: [0, 0, 0, 0],
        })),
        depthStencilAttachment: {
          view: to[4]!.view,
          depthClearValue: 0,
          depthLoadOp: again ? 'load' : 'clear',
          depthStoreOp: 'store',
        },
      });

    const onto = (encoder: GPUCommandEncoder, to: Sheet, again: boolean) => {
      const r = encoder.beginRenderPass({
        colorAttachments: [],
        depthStencilAttachment: {
          view: to.view,
          depthClearValue: 0,
          depthLoadOp: again ? 'load' : 'clear',
          depthStoreOp: 'store',
        },
      });
      r.setBindGroup(0, shared);
      return r;
    };

    // first the ground and what grows on it, which are the same in every year
    set(years[0]!, [0, LONG_AGO, 0, 0]);
    await work((encoder) => {
      const r = picture(encoder, base, false);
      r.setBindGroup(0, shared);
      if (seen.length) {
        const b = bush.grades[grade]!;
        r.setPipeline(shrubs);
        r.setBindGroup(1, bush.group);
        r.setVertexBuffer(0, b.corners);
        r.setVertexBuffer(1, stands);
        r.setIndexBuffer(b.threes, 'uint32');
        for (const [from, long] of seen) r.drawIndexed(b.count, long, 0, 0, from);
      }
      // last, because most of it lies under the shrubs
      r.setPipeline(ground);
      r.setVertexBuffer(0, corners);
      r.setVertexBuffer(1, evenly);
      r.setIndexBuffer(nets[0]!.threes, 'uint32');
      r.drawIndexed(nets[0]!.count, even.length / 4);
      r.end();
      const g = group(
        throwL,
        { buffer: farNet },
        { buffer: farAt },
        { buffer: house.rows },
        { buffer: stand },
      );
      const all = Math.ceil((kept * (CELLS + 1) ** 2) / 64);
      count_(encoder, putGround, g, [Math.min(65535, all), Math.ceil(all / 65535)]);
    });
    await took('ground');

    // then each year: the parts that stand in it are laid over that
    const known = house.grades[d < 0.2 ? 0 : 1]!;
    const casts = house.grades[d < 0.1 ? 1 : 2]!;
    const states: State[] = [];
    /** Where on the picture the thing can stand, in dots. */
    const within = (x: number, most: number) => Math.min(most, Math.max(0, Math.round(x)));
    const top = foot + h * tallDot;
    const box = [
      within((-NEAR - west) / d + EDGE, w),
      within((top - NEAR * SLANT - (STANDS + 16) * RISE) / tallDot, h),
      within((NEAR - west) / d + EDGE, w),
      within((top + NEAR * SLANT - (STANDS - 4) * RISE) / tallDot, h),
    ] as const;
    for (const [k, year] of years.entries()) {
      const mine = {
        year,
        dots: buffer(device, 'dots', w * h * 32, STORE | GPUBufferUsage.COPY_SRC),
        made: buffer(device, 'made', w * h * 16, STORE | GPUBufferUsage.COPY_SRC),
        days: buffer(device, 'days', w * h * 68, STORE),
        told: buffer(device, 'told', w * h * 12, STORE | GPUBufferUsage.COPY_SRC),
        parts: buffer(device, 'parts', hasHouse ? casts.many * 12 : 16, STORE | VERTEX),
      };
      set(year, [0, k === 0 ? LONG_AGO : years[k - 1]!, 0, 0]);
      // after the first year only the thing itself has to be pressed anew
      const [x0, y0, x1, y1] = k === 0 ? [0, 0, w, h] : box;
      device.queue.writeBuffer(bed, 24, new Float32Array([x0, y0]));
      const s: State = {
        ...mine,
        ...(job.same?.[k] === undefined && {
          reach: group(
            reachL,
            { buffer: mine.dots },
            { buffer: mine.days },
            still.view,
            shadeNear,
            close.view,
            { buffer: stillLit },
            { buffer: mine.told },
          ),
        }),
      };
      states.push(s);
      await work((encoder) => {
        if (hasHouse) {
          for (const [i, q] of base.entries())
            encoder.copyTextureToTexture({ texture: q.texture }, { texture: paint[i]!.texture }, [W, H]);
          for (const line of [partsFirst, parts]) {
            const r = line === parts ? picture(encoder, paint, true) : onto(encoder, paint[4]!, true);
            r.setBindGroup(0, shared);
            r.setPipeline(line);
            r.setBindGroup(1, house.group);
            r.setVertexBuffer(0, known.corners);
            r.setIndexBuffer(known.threes, 'uint32');
            r.drawIndexed(known.count);
            r.end();
          }
          const g = group(
            throwL,
            { buffer: casts.corners },
            { buffer: s.parts },
            { buffer: house.rows },
            { buffer: stand },
          );
          count_(encoder, putParts, g, [Math.ceil(casts.many / 64)]);
        }
        const g = group(
          pressL,
          ...paint.slice(0, 4).map((p) => p.view),
          { buffer: s.dots },
          { buffer: old },
          { buffer: s.made },
        );
        if (k > 0)
          for (const which of ['dots', 'made'] as const)
            encoder.copyBufferToBuffer(states[0]![which], 0, s[which], 0, s[which].size);
        if (x1 > x0 && y1 > y0)
          count_(encoder, pressLine, g, [Math.ceil((x1 - x0) / 8), Math.ceil((y1 - y0) / 8)]);
        if (s.reach) count_(encoder, beginLine, s.reach, lots);
      });
    }
    await took('years');

    // from when to when the Sun is up on that day
    const at = (hour: number) => sun(new Date(`${job.day}T${clockOf(hour)}Z`), place.lon, place.lat);
    const [rise, fall] = [edgeOfDay(at, 0, 12), edgeOfDay(at, 23, 12)];
    const look = async (light: V3, step: readonly number[]) => {
      set(years[0]!, step, light);
      await work((encoder) => {
        const r = onto(encoder, still, false);
        r.setPipeline(thrown);
        r.setVertexBuffer(0, farAt);
        r.setIndexBuffer(nets[1]!.threes, 'uint32');
        for (let i = 0; i < kept; i++) r.drawIndexed(nets[1]!.count, 1, 0, i * (CELLS + 1) ** 2);
        if (casting.length) {
          r.setPipeline(domes);
          const b = bush.domes[d < 0.2 ? 0 : 1]!;
          r.setVertexBuffer(0, b.corners);
          r.setVertexBuffer(1, stands);
          r.setIndexBuffer(b.threes, 'uint32');
          for (const [from, long] of casting) r.drawIndexed(b.count, long, 0, 0, from);
        }
        r.end();
        for (const [k, s] of states.entries()) {
          if (!s.reach) continue;
          if (k === 0) {
            count_(encoder, stillLine, s.reach, lots);
            continue;
          }
          const r = onto(encoder, close, false);
          r.setPipeline(thrownNear);
          r.setVertexBuffer(0, s.parts);
          r.setIndexBuffer(casts.threes, 'uint32');
          r.drawIndexed(casts.count);
          r.end();
          count_(encoder, reachLine, s.reach, lots);
        }
      });
    };
    for (let i = 0; i < job.steps; i++)
      await look(at(rise + ((fall - rise) * (i + 0.5)) / job.steps), [i, job.steps, 0, 0]);
    await took('sun');
    for (let i = 0; i < job.ways; i++) {
      // evenly over the sky, but none quite level
      const z = 0.06 + 0.94 * ((i + 0.5) / job.ways);
      const s = Math.sqrt(1 - z * z);
      await look([Math.cos(i * 2.39996) * s, Math.sin(i * 2.39996) * s, z], [i, job.ways, 1, 0]);
    }
    await work((encoder) => {
      for (const s of states) if (s.reach) count_(encoder, tellLine, s.reach, lots);
    });
    await took('sky');
    for (const [k, s] of states.entries())
      await send(`${job.to}&year=${s.year}&k=${k}&w=${w}&h=${h}&rise=${rise}&fall=${fall}`, [
        s.made,
        states[job.same?.[k] ?? k]!.told,
      ]);
    await took('send');
    for (const t of new Set([...base, ...paint, still, close])) t.texture.destroy();
    for (const b of [old, stillLit, evenly, farNet, farAt]) b.destroy();
    for (const s of states) for (const b of [s.dots, s.made, s.days, s.told, s.parts]) b.destroy();
    return { seconds: (performance.now() - began) / 1000, told, dot: d, far: kept, reach };
  };
  const stands = filled(device, 'shrubs', f, GPUBufferUsage.VERTEX);

  const send = async (to: string, from: GPUBuffer[]) => {
    for (const [i, b] of from.entries()) {
      const out = device.createBuffer({
        size: b.size,
        usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
      });
      const encoder = device.createCommandEncoder();
      encoder.copyBufferToBuffer(b, 0, out, 0, b.size);
      device.queue.submit([encoder.finish()]);
      await out.mapAsync(GPUMapMode.READ);
      await fetch(`${to}&part=${i}`, { method: 'POST', body: out.getMappedRange().slice(0) });
      out.destroy();
    }
  };
  Object.assign(globalThis, { bake, light: async () => ({ ...ROWS, rows: await light(device) }) });
  document.title = 'ready';
}

/** The plain shape of a shrub, for its shadow. */
function dome(round: number, rings: number[]) {
  const [corners, threes]: [number[], number[]] = [[0, 0, 0.72], []];
  for (const up of rings)
    for (let i = 0; i < round; i++) {
      const turn = (i / round) * 2 * Math.PI;
      const lump = 0.9 * (1 + 0.16 * Math.sin(turn * 3 + 1.3) + 0.1 * Math.sin(turn * 5 + up * 7));
      const level = Math.sqrt(1 - up * up) * lump;
      corners.push(Math.cos(turn) * level, Math.sin(turn) * level, 0.06 + up * 0.78 * lump);
    }
  for (let i = 0; i < round; i++) {
    const j = (i + 1) % round;
    threes.push(0, 1 + i, 1 + j);
    for (let k = 1; k < 1 + round * (rings.length - 1); k += round)
      threes.push(k + i, k + round + i, k + round + j, k + i, k + round + j, k + j);
  }
  return { corners: new Float32Array(corners), threes: new Uint32Array(threes) };
}

const clockOf = (hour: number) => {
  const s = Math.round(hour * 3600);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
};

/** The hour in which the Sun crosses the edge of the sea, between an hour of night and an hour of day. */
function edgeOfDay(at: (hour: number) => V3, night: number, day: number): number {
  let [a, b] = [night, day];
  for (let i = 0; i < 30; i++) {
    const m = (a + b) / 2;
    if (at(m)[2] > -0.0145) b = m;
    else a = m;
  }
  return b;
}

main().catch((e) => {
  document.title = 'failed';
  console.error((e as Error).stack ?? e);
});
