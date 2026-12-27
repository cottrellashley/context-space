import { STANDS, make as temple } from '../../../content/assets/temple-of-poseidon/make.ts';
import marbleCode from '../../../content/assets/temple-of-poseidon/marble.wgsl?raw';
import { shader as airCode } from '../../../content/forms/air/form.ts';
import builtCode from '../../../content/forms/built/built.wgsl?raw';
import type { Built } from '../../../content/forms/built/yard.ts';
import cloudCode from '../../../content/forms/clouds/clouds.wgsl?raw';
import rollCode from '../../../content/forms/clouds/roll.wgsl?raw';
import earthOwn from '../../../content/forms/earth/earth.wgsl?raw';
import grainCode from '../../../content/forms/earth/grain.wgsl?raw';
import squaresCode from '../../../content/forms/earth/squares.wgsl?raw';
import grassCode from '../../../content/forms/grass/grass.wgsl?raw';
import seaCode from '../../../content/forms/sea/sea.wgsl?raw';
import shrubCode from '../../../content/forms/shrub/shrub.wgsl?raw';
import starCode from '../../../content/forms/stars/stars.wgsl?raw';
import windCode from '../../../content/forms/wind/wind.wgsl?raw';
import noiseCode from '../../../packages/contract/wgsl/noise.wgsl?raw';
import sharedCode from '../../../packages/contract/wgsl/shared.wgsl?raw';
import airPass from '../wgsl/air.wgsl?raw';
import bloomCode from '../wgsl/bloom.wgsl?raw';
import cloudPass from '../wgsl/clouds.wgsl?raw';
import cornerCode from '../wgsl/corner.wgsl?raw';
import drawnCode from '../wgsl/drawn.wgsl?raw';
import frameCode from '../wgsl/frame.wgsl?raw';
import grassPass from '../wgsl/grass.wgsl?raw';
import groundCode from '../wgsl/ground.wgsl?raw';
import lightCode from '../wgsl/light.wgsl?raw';
import openCode from '../wgsl/open.wgsl?raw';
import paintedCode from '../wgsl/painted.wgsl?raw';
import realCode from '../wgsl/real.wgsl?raw';
import screenCode from '../wgsl/screen.wgsl?raw';
import settleCode from '../wgsl/settle.wgsl?raw';
import shadowCode from '../wgsl/shadow.wgsl?raw';
import shrubPass from '../wgsl/shrub.wgsl?raw';
import starPass from '../wgsl/stars.wgsl?raw';
import stonePass from '../wgsl/stone.wgsl?raw';
import toneCode from '../wgsl/tone.wgsl?raw';
import waterCode from '../wgsl/water.wgsl?raw';
import windPass from '../wgsl/wind.wgsl?raw';
import { air, airNumbers } from './air.ts';
import { clock } from './clock.ts';
import { rolled } from './clouds.ts';
import { buffer, filled, open, type Sheet, shader, sheet, shrinker } from './gpu.ts';
import { grass } from './grass.ts';
import { guests } from './guests.ts';
import { load } from './land.ts';
import { CELLS, piece, pieces } from './net.ts';
import { panel } from './panel.ts';
import { plants } from './plants.ts';
import { heavens, stars } from './stars.ts';
import { steer } from './steer.ts';
import {
  add,
  along,
  brightest,
  dot,
  EARTH,
  flipped,
  lay,
  lens,
  type M4,
  sun,
  times,
  turned,
  unit,
  unlay,
  unlens,
  type V3,
} from './view.ts';
import { asked, VIEWS } from './views.ts';
import { sea } from './waves.ts';

const earthCode = `${grainCode}\n${earthOwn}`;

const SHADE = 2048;
const REACH = [24, 110, 520] as const;
const DEEP = 3000;
const MOST = 6000;

/**
 * How far the eye has opened, in stops, for the height of the Sun where it is. It follows only a part of the way, so
 * that evening still looks like evening.
 */
function opened(eye: V3, light: V3): number {
  const up = unit([eye[0], eye[1], eye[2] + EARTH]);
  const high = (Math.asin(Math.min(1, Math.max(-1, dot(up, light)))) * 180) / Math.PI;
  const known = [
    [-18, -27],
    [-12, -23.6],
    [-6, -14.8],
    [0, -7.5],
    [5, -4.4],
    [10, -3.2],
    [30, -0.9],
    [60, 0],
    [90, 0.1],
  ] as const;
  let i = 1;
  while (i < known.length - 1 && known[i]![0] < high) i++;
  const [a, b] = [known[i - 1]!, known[i]!];
  const t = Math.min(1, Math.max(0, (high - a[0]) / (b[0] - a[0])));
  return -(a[1] + (b[1] - a[1]) * t) * 0.62;
}

async function main() {
  const canvas = document.querySelector('canvas')!;
  const want = asked(new URLSearchParams(location.search));
  const { device, target, show, format } = await open(canvas, Boolean(want.stills));
  const shrink = await shrinker(device);
  const [land, sky, water] = await Promise.all([
    load(device, shrink),
    air(device, EARTH),
    // the wind of a summer morning, from a little east of north
    sea(device, 6.5, (-105 * Math.PI) / 180),
  ]);

  const V = GPUShaderStage.VERTEX;
  const F = GPUShaderStage.FRAGMENT;
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: V | F, buffer: {} },
      ...[1, 2, 3].map((binding) => ({ binding, visibility: V | F, sampler: {} })),
      ...[4, 5, 6, 9, 10, 12].map((binding) => ({
        binding,
        visibility: V | F,
        texture: { viewDimension: '2d-array' as const },
      })),
      ...[7, 8, 14].map((binding) => ({ binding, visibility: V | F, texture: {} })),
      { binding: 13, visibility: V | F, buffer: {} },
      { binding: 15, visibility: V | F, texture: { viewDimension: '3d' } },
    ],
  });
  const frame = buffer(device, 'frame', 608, GPUBufferUsage.UNIFORM);
  const stop = { minFilter: 'linear', magFilter: 'linear', mipmapFilter: 'linear' } as const;
  const round = { ...stop, addressModeU: 'repeat', addressModeV: 'repeat', maxAnisotropy: 8 } as const;
  const skyMap = sheet(device, 'sky', [256, 144], 'rgba16float');
  const nothing = sheet(device, 'nothing', [1, 1], 'rgba16float');
  const rolls = await rolled(device, [sharedCode, noiseCode, rollCode].join('\n'));
  // the picture of the sky cannot be read while it is being drawn
  const [shared, before] = [skyMap, nothing].map((above) =>
    device.createBindGroup({
      layout,
      entries: [
        { binding: 0, resource: { buffer: frame } },
        { binding: 1, resource: device.createSampler(stop) },
        { binding: 2, resource: device.createSampler({ ...stop, maxAnisotropy: 16 }) },
        { binding: 3, resource: device.createSampler(round) },
        { binding: 4, resource: land.heights.view },
        { binding: 5, resource: land.colours.view },
        { binding: 6, resource: land.shapes.view },
        { binding: 7, resource: sky.tables.thin.view },
        { binding: 8, resource: sky.tables.many.view },
        { binding: 9, resource: sky.tables.round_sky.view },
        { binding: 12, resource: land.globe.view },
        { binding: 10, resource: water.waves.view },
        { binding: 13, resource: { buffer: sky.numbers } },
        { binding: 14, resource: above.view },
        { binding: 15, resource: rolls },
      ],
    }),
  ) as [GPUBindGroup, GPUBindGroup];
  const common = [
    sharedCode,
    noiseCode,
    frameCode,
    airNumbers(13),
    airCode,
    squaresCode,
    cloudCode,
    seaCode,
  ].join('\n');
  const make = (name: string, ...more: string[]) => shader(device, name, [common, ...more].join('\n'));
  const [
    groundM,
    stoneM,
    shrubM,
    grassM,
    cloudM,
    starM,
    waterM,
    airM,
    openM,
    lightM,
    settleM,
    realM,
    drawnM,
    windM,
    bloomM,
  ] = await Promise.all([
    make(
      'ground',
      `const CELLS = ${CELLS}.0; override CASCADE = 0; `,
      earthCode,
      cornerCode,
      paintedCode,
      groundCode.replace('SHADE *', 'F.shade[CASCADE] *'),
    ),
    make(
      'stone',
      'override CASCADE = 0; ',
      earthCode,
      builtCode,
      marbleCode,
      paintedCode,
      stonePass.replace('SHADE *', 'F.shade[CASCADE] *'),
    ),
    make(
      'shrub',
      'override CASCADE = 0; ',
      shrubCode,
      paintedCode,
      shrubPass.replace('SHADE *', 'F.shade[CASCADE] *'),
    ),
    make('grass', grassCode, paintedCode, grassPass),
    make('clouds', screenCode, cloudPass),
    make('stars', starCode, starPass),
    make('water', `const CELLS = ${CELLS}.0; `, screenCode, shadowCode, cornerCode, waterCode),
    make('air', screenCode, airPass),
    make('open', screenCode, openCode),
    make('light', screenCode, shadowCode, lightCode),
    make('settle', screenCode, settleCode),
    make('real', screenCode, toneCode, realCode),
    make('drawn', screenCode, toneCode, windCode, drawnCode),
    make('wind', windCode, windPass),
    shader(device, 'bloom', bloomCode),
  ]);

  const PAINT: GPUTextureFormat[] = ['rgba8unorm-srgb', 'rgba16float', 'rgba8unorm', 'rg16float'];
  const own = (...entries: Omit<GPUBindGroupLayoutEntry, 'visibility'>[]) =>
    device.createBindGroupLayout({ entries: entries.map((e) => ({ ...e, visibility: F })) });
  const plain = (binding: number) => ({ binding, texture: { sampleType: 'unfilterable-float' as const } });
  const deep = (binding: number) => ({ binding, texture: { sampleType: 'depth' as const } });
  const solid: GPUPrimitiveState = { topology: 'triangle-list', cullMode: 'back' };
  const bare = device.createPipelineLayout({ bindGroupLayouts: [layout] });
  const net: GPUVertexBufferLayout[] = [
    { arrayStride: 8, attributes: [{ shaderLocation: 0, offset: 0, format: 'float32x2' }] },
    {
      arrayStride: 16,
      stepMode: 'instance',
      attributes: [{ shaderLocation: 1, offset: 0, format: 'float32x4' }],
    },
  ];
  const groundLine = device.createRenderPipeline({
    label: 'ground',
    layout: bare,
    vertex: { module: groundM, entryPoint: 'ground_net', buffers: net },
    primitive: solid,
    depthStencil: { format: 'depth32float', depthCompare: 'greater', depthWriteEnabled: true },
    fragment: { module: groundM, entryPoint: 'ground_paint', targets: PAINT.map((f) => ({ format: f })) },
  });
  const groundShade = REACH.map((_, i) =>
    device.createRenderPipeline({
      label: `ground shade ${i}`,
      layout: bare,
      vertex: { module: groundM, entryPoint: 'ground_shade', buffers: net, constants: { CASCADE: i } },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: {
        format: 'depth32float',
        depthCompare: 'greater',
        depthWriteEnabled: true,
        depthBias: -2,
        depthBiasSlopeScale: -2,
      },
    }),
  );
  const stoneL = device.createBindGroupLayout({
    entries: [{ binding: 0, visibility: V, buffer: { type: 'read-only-storage' } }],
  });
  /** A thing made of parts, in three grades of fineness. */
  const settle = (made: readonly Built[], middle: V3) => ({
    middle,
    group: device.createBindGroup({
      layout: stoneL,
      entries: [
        { binding: 0, resource: { buffer: filled(device, 'parts', made[0]!.rows, GPUBufferUsage.STORAGE) } },
      ],
    }),
    grades: made.map((t) => ({
      corners: filled(device, 'part corners', t.corners, GPUBufferUsage.VERTEX),
      threes: filled(device, 'part threes', t.threes, GPUBufferUsage.INDEX),
      count: t.threes.length,
    })),
  });
  const houses = [settle([temple(0), temple(1), temple(2)], [0, 0, 70])];
  const stoneLayout = device.createPipelineLayout({ bindGroupLayouts: [layout, stoneL] });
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
  const stoneLine = device.createRenderPipeline({
    label: 'stone',
    layout: stoneLayout,
    vertex: { module: stoneM, entryPoint: 'stone_net', buffers: hewn },
    primitive: solid,
    depthStencil: { format: 'depth32float', depthCompare: 'greater', depthWriteEnabled: true },
    fragment: { module: stoneM, entryPoint: 'stone_paint', targets: PAINT.map((f) => ({ format: f })) },
  });
  const stoneShade = REACH.map((_, i) =>
    device.createRenderPipeline({
      label: `stone shade ${i}`,
      layout: stoneLayout,
      vertex: { module: stoneM, entryPoint: 'stone_shade', buffers: hewn, constants: { CASCADE: i } },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: {
        format: 'depth32float',
        depthCompare: 'greater',
        depthWriteEnabled: true,
        depthBias: -2,
        depthBiasSlopeScale: -2,
      },
    }),
  );
  const stones = (r: GPURenderPassEncoder, line: GPURenderPipeline, grade?: number) => {
    r.setPipeline(line);
    r.setBindGroup(0, shared);
    for (const h of houses) {
      const away = Math.hypot(...add(eye.at, h.middle, -1)) - (h === houses[0] ? 20 : 5);
      const b = h.grades[grade ?? (away < 50 ? 0 : away < 400 ? 1 : 2)]!;
      r.setBindGroup(1, h.group);
      r.setVertexBuffer(0, b.corners);
      r.setIndexBuffer(b.threes, 'uint32');
      r.drawIndexed(b.count);
    }
  };
  const grown = await plants(device, land, shrink);
  const shrubLayout = device.createPipelineLayout({ bindGroupLayouts: [layout, grown.layout] });
  const shrubLine = device.createRenderPipeline({
    label: 'shrub',
    layout: shrubLayout,
    vertex: { module: shrubM, entryPoint: 'shrub_net', buffers: grown.buffers },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth32float', depthCompare: 'greater', depthWriteEnabled: true },
    fragment: { module: shrubM, entryPoint: 'shrub_paint', targets: PAINT.map((f) => ({ format: f })) },
  });
  const shrubShade = REACH.map((_, i) =>
    device.createRenderPipeline({
      label: `shrub shade ${i}`,
      layout: shrubLayout,
      vertex: {
        module: shrubM,
        entryPoint: 'shrub_shade',
        buffers: grown.buffers,
        constants: { CASCADE: i },
      },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
      depthStencil: {
        format: 'depth32float',
        depthCompare: 'greater',
        depthWriteEnabled: true,
        depthBias: -2,
        depthBiasSlopeScale: -2,
      },
      fragment: { module: shrubM, entryPoint: 'shrub_dark', targets: [] },
    }),
  );
  const meadow = grass(device, land);
  const grassLayout = device.createPipelineLayout({ bindGroupLayouts: [layout] });
  // no grass grows on the terrace of the temple
  const clear = {
    CLEAR_LONG: STANDS.long,
    CLEAR_WIDE: STANDS.wide,
    CLEAR_TURN: (STANDS.turn * Math.PI) / 180,
  };
  const grassLine = device.createRenderPipeline({
    label: 'grass',
    layout: grassLayout,
    vertex: { module: grassM, entryPoint: 'grass_net', buffers: meadow.buffers, constants: clear },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: { format: 'depth32float', depthCompare: 'greater', depthWriteEnabled: true },
    fragment: { module: grassM, entryPoint: 'grass_paint', targets: PAINT.map((f) => ({ format: f })) },
  });
  const grassShade = device.createRenderPipeline({
    label: 'grass shade',
    layout: grassLayout,
    vertex: { module: grassM, entryPoint: 'grass_shade', buffers: meadow.buffers, constants: clear },
    primitive: { topology: 'triangle-list', cullMode: 'none' },
    depthStencil: {
      format: 'depth32float',
      depthCompare: 'greater',
      depthWriteEnabled: true,
      depthBias: -2,
      depthBiasSlopeScale: -2,
    },
  });
  const pass = (module: GPUShaderModule, entryPoint: string, to: GPUTextureFormat, l: GPUBindGroupLayout) =>
    device.createRenderPipeline({
      label: entryPoint,
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout, l] }),
      vertex: { module, entryPoint: 'whole' },
      fragment: { module, entryPoint, targets: [{ format: to }] },
    });
  const HDR = 'rgba16float' as const;
  const waterL = own(
    { binding: 0, texture: {} },
    deep(1),
    { binding: 4, texture: { sampleType: 'depth', viewDimension: '2d-array' } },
    { binding: 5, sampler: { type: 'comparison' } },
  );
  const airL = own(plain(0), deep(1), { binding: 2, texture: {} }, plain(3));
  const cloudL = own(deep(0));
  const waterLine = device.createRenderPipeline({
    label: 'water',
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout, waterL] }),
    vertex: { module: waterM, entryPoint: 'sea_net', buffers: net },
    primitive: solid,
    depthStencil: { format: 'depth32float', depthCompare: 'greater', depthWriteEnabled: true },
    fragment: {
      module: waterM,
      entryPoint: 'sea_paint',
      targets: [{ format: HDR }, { format: 'rg16float' }],
    },
  });
  const openL = own(plain(0), deep(1));
  const lightL = own(
    plain(0),
    plain(1),
    plain(2),
    deep(3),
    { binding: 4, texture: { sampleType: 'depth', viewDimension: '2d-array' } },
    { binding: 5, sampler: { type: 'comparison' } },
    plain(6),
  );
  const settleL = own(plain(0), { binding: 1, texture: {} }, plain(2), deep(3));
  const lookL = own(plain(0), { binding: 1, texture: {} });
  const openLine = pass(openM, 'openness', 'rg8unorm', openL);
  const lightLine = pass(lightM, 'light', HDR, lightL);
  const cloudLine = device.createRenderPipeline({
    label: 'clouds',
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout, cloudL] }),
    vertex: { module: cloudM, entryPoint: 'whole' },
    fragment: { module: cloudM, entryPoint: 'drift', targets: [{ format: HDR }, { format: HDR }] },
  });
  const airLine = pass(airM, 'through_air', HDR, airL);
  const skyLine = device.createRenderPipeline({
    label: 'sky',
    layout: bare,
    vertex: { module: airM, entryPoint: 'whole' },
    fragment: { module: airM, entryPoint: 'sky_round', targets: [{ format: HDR }] },
  });
  const drawnL = own({ binding: 0, texture: {} }, plain(1), plain(2), deep(3), deep(4), {
    binding: 5,
    texture: {},
  });
  let drawnLine = pass(drawnM, 'drawn', HDR, drawnL);
  const shining = await stars(device);
  const skyTurn = buffer(device, 'sky turn', 48, GPUBufferUsage.UNIFORM);
  const starL = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: F, texture: {} },
      { binding: 1, visibility: F, texture: { sampleType: 'depth' } },
      { binding: 2, visibility: F, texture: {} },
      { binding: 3, visibility: V, buffer: {} },
    ],
  });
  const starLine = device.createRenderPipeline({
    label: 'stars',
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout, starL] }),
    vertex: { module: starM, entryPoint: 'star', buffers: shining.layout },
    primitive: { topology: 'triangle-strip' },
    fragment: {
      module: starM,
      entryPoint: 'star_paint',
      targets: [
        {
          format: HDR,
          blend: {
            color: { srcFactor: 'one', dstFactor: 'one' },
            alpha: { srcFactor: 'zero', dstFactor: 'one' },
          },
        },
      ],
    },
  });
  const windL = own(deep(0));
  const windLine = device.createRenderPipeline({
    label: 'wind',
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout, windL] }),
    vertex: { module: windM, entryPoint: 'wind' },
    primitive: { topology: 'triangle-strip' },
    fragment: {
      module: windM,
      entryPoint: 'wind_paint',
      targets: [
        {
          format: HDR,
          blend: {
            color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
            alpha: { srcFactor: 'zero', dstFactor: 'one' },
          },
        },
      ],
    },
  });
  /** Try another way of drawing while the page runs. */
  const ink = async (code: string) => {
    drawnLine = pass(await make('drawn', screenCode, toneCode, windCode, code), 'drawn', HDR, drawnL);
    return 'ok';
  };
  const settleLine = pass(settleM, 'settle', HDR, settleL);
  const realLine = pass(realM, 'real', format, lookL);
  const bloomLine = (entryPoint: string) =>
    device.createRenderPipeline({
      layout: 'auto',
      vertex: { module: bloomM, entryPoint: 'whole' },
      fragment: {
        module: bloomM,
        entryPoint,
        targets: [
          entryPoint === 'down'
            ? { format: HDR }
            : {
                format: HDR,
                blend: {
                  color: { srcFactor: 'constant', dstFactor: 'one-minus-constant' },
                  alpha: { srcFactor: 'one', dstFactor: 'zero' },
                },
              },
        ],
      },
    });
  const downLine = bloomLine('down');
  const upLine = bloomLine('up');

  const p = piece();
  const corners = filled(device, 'corners', p.at, GPUBufferUsage.VERTEX);
  const threes = filled(device, 'threes', p.three, GPUBufferUsage.INDEX);
  // shadows are cast by a coarser net
  const shadeNet = [2, 4, 4].map((skip) => {
    const { three } = piece(skip);
    return { count: three.length, threes: filled(device, 'shade threes', three, GPUBufferUsage.INDEX) };
  });
  const nodes = buffer(device, 'nodes', MOST * 16, GPUBufferUsage.VERTEX);
  const nodeRows = new Float32Array(MOST * 4);
  const near = REACH.map((_, i) => buffer(device, `near ${i}`, MOST * 16, GPUBufferUsage.VERTEX));
  const shadeMap = device.createTexture({
    size: [SHADE, SHADE, REACH.length],
    format: 'depth32float',
    usage: 0x14,
  });
  const shadeNear = device.createSampler({ compare: 'greater', minFilter: 'linear', magFilter: 'linear' });
  const smooth = device.createSampler(stop);

  /** Everything that is as large as the window. */
  const sized = (w: number, h: number) => {
    const s = (label: string, f: GPUTextureFormat): Sheet => sheet(device, label, [w, h], f);
    const paint = PAINT.map((f, i) => s(`paint ${i}`, f));
    const depth = s('depth', 'depth32float');
    const above = s('depth with the sea', 'depth32float');
    const wet = s('lit with the sea', HDR);
    const fresh = s('through air', HDR);
    const page = s('page', HDR);
    const [hidden, lit, a, b] = [
      sheet(device, 'open', [Math.ceil(w / 2), Math.ceil(h / 2)], 'rg8unorm'),
      s('lit', HDR),
      s('settled a', HDR),
      s('settled b', HDR),
    ] as const;
    const [hw, hh] = [Math.ceil(w / 2), Math.ceil(h / 2)];
    const cloudLight = sheet(device, 'cloud light', [hw, hh], HDR);
    const cloudFar = sheet(device, 'cloud far', [hw, hh], HDR);
    const glow: Sheet[] = [];
    for (let i = 1; i <= 7 && h >> i > 4; i++) glow.push(sheet(device, `glow ${i}`, [w >> i, h >> i], HDR));
    const group = (l: GPUBindGroupLayout, ...r: GPUBindingResource[]) =>
      device.createBindGroup({ layout: l, entries: r.map((resource, binding) => ({ binding, resource })) });
    const turn = [a, b].map((now, i) => {
      const before = i === 0 ? b : a;
      return {
        now,
        settle: group(settleL, fresh.view, before.view, paint[3]!.view, above.view),
        settlePage: group(settleL, page.view, before.view, paint[3]!.view, above.view),
        look: group(lookL, now.view, glow[0]!.view),
        down: glow.map((_, k) =>
          group(downLine.getBindGroupLayout(0), k === 0 ? now.view : glow[k - 1]!.view, smooth),
        ),
      };
    });
    return {
      w,
      h,
      paint,
      depth,
      above,
      wet,
      fresh,
      hidden,
      lit,
      glow,
      turn,
      open: group(openL, paint[1]!.view, depth.view),
      light: group(
        lightL,
        paint[0]!.view,
        paint[1]!.view,
        paint[2]!.view,
        depth.view,
        shadeMap.createView({ dimension: '2d-array' }),
        shadeNear,
        hidden.view,
      ),
      water: device.createBindGroup({
        layout: waterL,
        entries: [
          { binding: 0, resource: lit.view },
          { binding: 1, resource: depth.view },
          { binding: 4, resource: shadeMap.createView({ dimension: '2d-array' }) },
          { binding: 5, resource: shadeNear },
        ],
      }),
      page,
      drawn: group(drawnL, fresh.view, paint[1]!.view, paint[2]!.view, above.view, depth.view, cloudFar.view),
      stars: device.createBindGroup({
        layout: starL,
        entries: [
          { binding: 0, resource: fresh.view },
          { binding: 1, resource: above.view },
          { binding: 2, resource: cloudFar.view },
          { binding: 3, resource: { buffer: skyTurn } },
        ],
      }),
      wind: group(windL, above.view),
      clouds: [cloudLight, cloudFar],
      drift: group(cloudL, above.view),
      air: group(airL, wet.view, above.view, cloudLight.view, cloudFar.view),
      up: glow.map((g) => group(upLine.getBindGroupLayout(0), g.view, smooth)),
    };
  };
  const timer = want.speed ? clock(device) : undefined;
  let all: ReturnType<typeof sized> | undefined;

  const eye = { at: [0, 0, 100] as V3, turn: 0, lean: 0 };
  const now = { tall: 0.7, when: new Date(), year: 2026, exposure: 0, look: 'real', fair: 0.24 };
  /** Go and stand somewhere, at some moment. */
  const stand = (name: string, more: Partial<typeof now> = {}) => {
    const v = VIEWS[name]!;
    eye.at = lay(...v.at);
    const t = lay(...v.to);
    const d = unit([t[0] - eye.at[0], t[1] - eye.at[1], t[2] - eye.at[2]]);
    eye.turn = Math.atan2(d[0], d[1]);
    eye.lean = Math.asin(d[2]);
    const when = more.when ?? new Date(v.when);
    Object.assign(
      now,
      { tall: (v.tall * Math.PI) / 180, when, year: when.getUTCFullYear() + 0.7, exposure: v.exposure ?? 0 },
      more,
    );
    count = 0;
  };
  const raw = new Float32Array(152);
  const thrown: { m: M4; middle: V3; year: number; light: V3; again: boolean }[] = [];
  let last: { m: M4; eye: V3 } | undefined;
  let count = 0;
  stand(want.view, {
    ...(want.when && { when: want.when }),
    ...(want.year !== undefined && { year: want.year }),
    ...(want.exposure !== undefined && { exposure: want.exposure }),
    ...(want.fair !== undefined && { fair: want.fair }),
    ...(want.tall && { tall: (want.tall * Math.PI) / 180 }),
    look: want.look,
  });

  const draw = (w: number, h: number, still: number) => {
    if (!all || all.w !== w || all.h !== h) {
      canvas.width = w;
      canvas.height = h;
      all = sized(w, h);
      count = 0;
    }
    const s = all;
    const { tall } = now;
    const light = sun(now.when, land.lon, land.lat);
    const lamp = brightest(
      now.when,
      land.lon,
      land.lat,
      unit(add([0, 0, EARTH], eye.at)),
      Math.hypot(eye.at[0], eye.at[1], eye.at[2] + EARTH) - EARTH,
    );
    const toward: V3 = [
      Math.sin(eye.turn) * Math.cos(eye.lean),
      Math.cos(eye.turn) * Math.cos(eye.lean),
      Math.sin(eye.lean),
    ];
    const up: V3 = Math.abs(toward[2]) > 0.999 ? [Math.sin(eye.turn), Math.cos(eye.turn), 0] : [0, 0, 1];
    const frac = (i: number, b: number) => {
      let r = 0;
      for (let f = 1 / b, n = i; n > 0; n = Math.floor(n / b), f /= b) r += f * (n % b);
      return r - 0.5;
    };
    const i = (count % 32) + 1;
    const shake: [number, number] = [(2 * frac(i, 2)) / w, (2 * frac(i, 3)) / h];
    const t = turned(toward, up);
    const near_ = 0.1;
    const held = lens(tall, w / h, near_, [0, 0]);
    const shaken = lens(tall, w / h, near_, shake);
    const stillM = times(held, t);
    if (!last) last = { m: stillM, eye: eye.at };
    raw.set(times(shaken, t), 0);
    raw.set(times(flipped(t), unlens(shaken)), 16);
    raw.set(stillM, 32);
    raw.set(last.m, 48);
    const beat = want.beat ?? performance.now() / 1000;
    const pixel = (2 * Math.tan(tall / 2)) / h;
    raw.set([...eye.at, pixel], 64);
    raw.set([...last.eye, beat], 68);
    raw.set([...light, now.year], 72);
    raw.set([w, h, ...shake], 76);
    raw.set([now.exposure + opened(eye.at, light), count + 1, now.look === 'real' ? 0 : 1, EARTH], 80);
    raw.set([...toward, 6], 84);
    // the shadows of far things stand still, so they are drawn again only when the eye, the light or the year has moved
    const turn_ = [0, 1 + (count % 2)];
    REACH.forEach((r, k) => {
      const middle = add(eye.at, toward, r * 0.75);
      const old = thrown[k];
      const moved = old
        ? Math.max(
            Math.hypot(...add(middle, old.middle, -1)) / (r * 0.05),
            Math.abs(now.year - old.year) * 1e5,
            (1 - dot([lamp[0], lamp[1], lamp[2]], old.light)) * 1e6,
          )
        : 1e9;
      const again = k === 0 || !old || moved > 6 || (moved > 1 && turn_.includes(k)) || still > 0;
      if (again)
        thrown[k] = {
          m: along([lamp[0], lamp[1], lamp[2]], middle, r, DEEP, SHADE),
          middle,
          year: now.year,
          light: [lamp[0], lamp[1], lamp[2]],
          again: true,
        };
      else old!.again = false;
    });
    for (const [k, one] of thrown.entries()) raw.set(one.m, 88 + k * 16);
    raw.set([...REACH, 0], 136);
    raw.set([still > 0 ? count + 1 : 0, now.fair, 0, 0], 140);
    raw.set(lamp, 144);
    raw.set(water.steep, 148);
    device.queue.writeBuffer(frame, 0, raw);
    last = { m: stillM, eye: [...eye.at] };

    const row = (r: number): V3 => [stillM[r]!, stillM[4 + r]!, stillM[8 + r]!];
    const [x, y, z] = [row(0), row(1), row(3)];
    const planes = [add(z, x), add(z, x, -1), add(z, y), add(z, y, -1)].map(unit);
    const n = pieces(eye.at, planes, nodeRows);
    device.queue.writeBuffer(nodes, 0, nodeRows, 0, n * 4);
    const encoder = device.createCommandEncoder();
    timer?.wrap(encoder);
    // from high above no wave can be seen
    if ((!still && eye.at[2] < 40_000) || count === 0) water.stir(encoder, beat);
    const net_ = (
      r: GPURenderPassEncoder,
      b: GPUBuffer,
      many: number,
      net = { threes, count: p.three.length },
    ) => {
      r.setBindGroup(0, shared);
      r.setVertexBuffer(0, corners);
      r.setVertexBuffer(1, b);
      r.setIndexBuffer(net.threes, 'uint32');
      r.drawIndexed(net.count, many);
    };
    const over = land.height(unlay(eye.at).x, unlay(eye.at).y);
    const nearTemple = Math.hypot(...eye.at) < 30_000;
    const lowEnough = unlay(eye.at).h - over < 2000;
    REACH.forEach((reach, k) => {
      if (!thrown[k]!.again) return;
      const r = encoder.beginRenderPass({
        label: `shade ${k}`,
        colorAttachments: [],
        depthStencilAttachment: {
          view: shadeMap.createView({ dimension: '2d', baseArrayLayer: k, arrayLayerCount: 1 }),
          depthClearValue: 0,
          depthLoadOp: 'clear',
          depthStoreOp: 'store',
        },
      });
      if (lowEnough) {
        const c = add(eye.at, toward, reach * 0.75);
        const rows = new Float32Array(MOST * 4);
        const many = pieces(eye.at, [], rows);
        let kept = 0;
        for (let j = 0; j < many; j++) {
          const [px, py, wide] = [rows[j * 4]!, rows[j * 4 + 1]!, rows[j * 4 + 2]!];
          const far = Math.hypot(px + wide / 2 - c[0], py + wide / 2 - c[1]) - wide * 0.72;
          if (far > reach * 1.5 + 150) continue;
          rows.copyWithin(kept * 4, j * 4, j * 4 + 4);
          kept++;
        }
        device.queue.writeBuffer(near[k]!, 0, rows, 0, kept * 4);
        r.setPipeline(groundShade[k]!);
        net_(r, near[k]!, kept, shadeNet[k]);
        stones(r, stoneShade[k]!, k === 0 ? 1 : 2);
        r.setPipeline(shrubShade[k]!);
        r.setBindGroup(1, grown.group);
        grown.draw(r, eye.at, [], 1, { at: c, reach });
        if (k === 0) {
          r.setPipeline(grassShade);
          meadow.draw(r, eye.at, [], 40, 1);
        }
      }
      r.end();
    });
    {
      const r = encoder.beginRenderPass({
        label: 'things',
        colorAttachments: s.paint.map((q) => ({
          view: q.view,
          loadOp: 'clear',
          storeOp: 'store',
          clearValue: [0, 0, 0, 0],
        })),
        depthStencilAttachment: {
          view: s.depth.view,
          depthClearValue: 0,
          depthLoadOp: 'clear',
          depthStoreOp: 'store',
        },
      });
      r.setPipeline(groundLine);
      net_(r, nodes, n);
      if (nearTemple) {
        stones(r, stoneLine);
        r.setPipeline(shrubLine);
        r.setBindGroup(1, grown.group);
        grown.draw(r, eye.at, planes);
        r.setPipeline(grassLine);
        meadow.draw(r, eye.at, planes);
      }
      r.end();
    }
    const full = (line: GPURenderPipeline, to: GPUTextureView, g: GPUBindGroup | undefined, name: string) => {
      const r = encoder.beginRenderPass({
        label: name,
        colorAttachments: [{ view: to, loadOp: 'clear', storeOp: 'store' }],
      });
      r.setPipeline(line);
      r.setBindGroup(0, g ? shared : before);
      if (g) r.setBindGroup(1, g);
      r.draw(3);
      r.end();
    };
    const u = s.turn[count % 2]!;
    full(openLine, s.hidden.view, s.open, 'open');
    full(lightLine, s.lit.view, s.light, 'light');
    encoder.copyTextureToTexture({ texture: s.lit.texture }, { texture: s.wet.texture }, [w, h]);
    encoder.copyTextureToTexture({ texture: s.depth.texture }, { texture: s.above.texture }, [w, h]);
    full(skyLine, skyMap.view, undefined, 'sky');
    {
      const r = encoder.beginRenderPass({
        label: 'water',
        colorAttachments: [s.wet, s.paint[3]!].map((q) => ({
          view: q.view,
          loadOp: 'load',
          storeOp: 'store',
        })),
        depthStencilAttachment: { view: s.above.view, depthLoadOp: 'load', depthStoreOp: 'store' },
      });
      r.setPipeline(waterLine);
      r.setBindGroup(1, s.water);
      net_(r, nodes, n);
      r.end();
    }
    {
      const r = encoder.beginRenderPass({
        label: 'clouds',
        colorAttachments: s.clouds.map((q) => ({ view: q.view, loadOp: 'clear', storeOp: 'store' })),
      });
      r.setPipeline(cloudLine);
      r.setBindGroup(0, shared);
      r.setBindGroup(1, s.drift);
      r.draw(3);
      r.end();
    }
    full(airLine, s.fresh.view, s.air, 'air');
    const drawing = now.look !== 'real';
    if (drawing) {
      full(drawnLine, s.page.view, s.drawn, 'drawn');
      device.queue.writeBuffer(skyTurn, 0, heavens(now.when, now.year, land.lon, land.lat));
      const r = encoder.beginRenderPass({
        label: 'stars',
        colorAttachments: [{ view: s.page.view, loadOp: 'load', storeOp: 'store' }],
      });
      r.setBindGroup(0, shared);
      // by day no star is seen from the ground
      if (light[2] < 0.05 || !lowEnough) {
        r.setPipeline(starLine);
        r.setBindGroup(1, s.stars);
        r.setVertexBuffer(0, shining.rows);
        r.draw(4, shining.count);
      }
      if (lowEnough) {
        r.setPipeline(windLine);
        r.setBindGroup(1, s.wind);
        r.draw(128, 49);
      }
      r.end();
    }
    full(settleLine, u.now.view, drawing ? u.settlePage : u.settle, 'settle');
    if (!still || count + 1 >= still) {
      const soft = (line: GPURenderPipeline, to: GPUTextureView, g: GPUBindGroup, keep: boolean) => {
        const r = encoder.beginRenderPass({
          label: 'glow',
          colorAttachments: [{ view: to, loadOp: keep ? 'load' : 'clear', storeOp: 'store' }],
        });
        r.setPipeline(line);
        r.setBindGroup(0, g);
        if (keep) r.setBlendConstant([0.6, 0.6, 0.6, 1]);
        r.draw(3);
        r.end();
      };
      for (const [k, g] of s.glow.entries()) soft(downLine, g.view, u.down[k]!, false);
      for (let k = s.glow.length - 1; k > 0; k--) soft(upLine, s.glow[k - 1]!.view, s.up[k]!, true);
      full(realLine, target(w, h).createView(), u.look, 'look');
    }
    const timed = timer?.end(encoder);
    device.queue.submit([encoder.finish()]);
    timed?.();
    count++;
    return n;
  };

  if (want.stills) {
    document.querySelector('form')!.hidden = true;
    // for pictures: draw it so many times over, then say so
    const [w, h] = [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)];
    for (let i = 0; i < want.stills; i++) {
      draw(w, h, want.stills);
      await device.queue.onSubmittedWorkDone();
    }
    await show();
    document.title = 'ready';
    return;
  }
  const move = steer(canvas, eye, land);
  const tell = panel(now, stand);
  guests((made, told) => {
    document.querySelector('#how')!.textContent = told;
    if (made.length === 0) return;
    // it stands where the eye meets the ground, but not closer than it is large
    const c = made[0]!;
    let wide = 2;
    let low = 1e9;
    for (let i = 0; i < c.corners.length; i += 8) {
      const row = c.corners[i + 7]! * 16;
      const p = [0, 1, 2].map((k) => c.corners[i + k]! + c.rows[row + k]!) as unknown as V3;
      wide = Math.max(wide, Math.hypot(p[0], p[1]));
      low = Math.min(low, p[2]);
    }
    const spot = (far: number): [number, number] => [
      eye.at[0] + Math.sin(eye.turn) * Math.cos(eye.lean) * far,
      eye.at[1] + Math.cos(eye.turn) * Math.cos(eye.lean) * far,
    ];
    let far = wide * 2.2;
    while (far < 300 && eye.at[2] + Math.sin(eye.lean) * far > land.height(...spot(far))) far += 0.5;
    const [x, y] = spot(far < 300 ? far : wide * 2.2);
    const high = land.height(x, y);
    // the places of parts are told along the temple, whose front looks a little south of east
    const [fx, fy] = [0.96726, -0.25376];
    const [ox, oy, oz] = [x * fx + y * fy, -x * fy + y * fx, high - 71.28 - low];
    for (const g of made)
      for (let i = 0; i < g.rows.length; i += 16) {
        g.rows[i] = g.rows[i]! + ox;
        g.rows[i + 1] = g.rows[i + 1]! + oy;
        g.rows[i + 2] = g.rows[i + 2]! + oz;
      }
    houses.push(settle(made, [x, y, high]));
    thrown.length = 0;
  });
  let then = performance.now();
  let slow = 0;
  let fewer = 1;
  const go = () => {
    const at = performance.now();
    const dt = Math.min((at - then) / 1000, 0.1);
    then = at;
    slow += (dt - slow) * 0.05;
    move(dt);
    // smoothness comes first. When the pictures come too slowly, they are made with fewer pixels
    if (want.scale === undefined && count % 60 === 59) {
      if (slow > 0.019 && fewer > 0.6) fewer -= 0.12;
      else if (slow < 0.0125 && fewer < 1) fewer += 0.12;
    }
    const scale = want.scale ?? Math.min(devicePixelRatio, 1.5) * fewer;
    draw(Math.round(innerWidth * scale), Math.round(innerHeight * scale), 0);
    (globalThis as any).look = {
      eye,
      houses,
      now,
      stand,
      ink,
      frames: count,
      seconds: slow,
      cost: timer?.told,
    };
    const low = sun(now.when, land.lon, land.lat)[2] < -0.09;
    tell(
      want.speed ? `, ${(1 / Math.max(slow, 1e-3)).toFixed(0)} pictures a second` : '',
      low || Math.hypot(...eye.at) > 80_000,
    );
    requestAnimationFrame(go);
  };
  requestAnimationFrame(go);
}

main().catch((e) => {
  const p = document.querySelector('#when')!;
  p.textContent = (e as Error).message;
  p.closest('form')!.hidden = false;
  console.error((e as Error).stack);
});
