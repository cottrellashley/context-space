/**
 * The cape and the temple as a flat page. There is no model here and no shadow is worked out: plates that were baked
 * beforehand say what each dot is and when the Sun reaches it. One pass over the screen gives it the light of the hour and
 * draws it by hand.
 */

import windCode from '../../../content/forms/wind/wind.wgsl?raw';
import noiseCode from '../../../packages/contract/wgsl/noise.wgsl?raw';
import sharedCode from '../../../packages/contract/wgsl/shared.wgsl?raw';
import { type Gpu, shader } from '../../look/src/gpu.ts';
import toneCode from '../../look/wgsl/tone.wgsl?raw';
import pageCode from '../wgsl/page.wgsl?raw';
import settleCode from '../wgsl/settle.wgsl?raw';
import strokeCode from '../wgsl/stroke.wgsl?raw';
import { hourOf } from './light.ts';
import { corner, dot, EDGE, FULL, SLANT, side, TALL, WIDE, words } from './page.ts';
import { panel } from './panel.ts';
import { boxOf, type Index, type Plate, Store, stateOf } from './store.ts';

/** How many plates fit on the graphics chip at once, and how many of them with more light and change in them. */
const LAYERS = 96;
const RICH = 48;
/** How many quads fit in one picture. */
const QUADS = 400;
const STATS = new URLSearchParams(location.search).has('stats');

async function open(canvas: HTMLCanvasElement, still: boolean): Promise<Gpu & { timed: boolean }> {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('This page needs a browser with WebGPU, such as Chrome, Edge or Safari 26.');
  const timed = adapter.features.has('timestamp-query');
  const device = await adapter.requestDevice({ requiredFeatures: timed ? ['timestamp-query'] : [] });
  let told = 0;
  device.addEventListener('uncapturederror', (e) => {
    if (told++ < 3) console.error(e.error.message);
  });
  if (!still) {
    const context = canvas.getContext('webgpu')!;
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format, alphaMode: 'opaque' });
    return { device, timed, format, target: () => context.getCurrentTexture(), show: async () => {} };
  }
  // a computer without a graphics chip can draw stills too
  let texture: GPUTexture | undefined;
  const target = (w: number, h: number) => {
    if (texture?.width !== w || texture.height !== h)
      texture = device.createTexture({ size: [w, h], format: 'rgba8unorm', usage: 0x11 });
    return texture;
  };
  const show = async () => {
    const t = texture!;
    const row = Math.ceil((t.width * 4) / 256) * 256;
    const out = device.createBuffer({ size: row * t.height, usage: 0x09 });
    const encoder = device.createCommandEncoder();
    encoder.copyTextureToBuffer({ texture: t }, { buffer: out, bytesPerRow: row }, [t.width, t.height]);
    device.queue.submit([encoder.finish()]);
    await out.mapAsync(1);
    const from = new Uint8Array(out.getMappedRange());
    const image = new ImageData(t.width, t.height);
    for (let y = 0; y < t.height; y++)
      image.data.set(from.subarray(y * row, y * row + t.width * 4), y * t.width * 4);
    canvas.getContext('2d')!.putImageData(image, 0, 0);
    out.destroy();
  };
  return { device, timed, format: 'rgba8unorm', target, show };
}

/** Soft bumps that repeat after 32, eight dots to each, four kinds at once. */
function bumps(): Uint8Array<ArrayBuffer> {
  const [many, fine] = [32, 8];
  const wide = many * fine;
  const out = new Uint8Array(wide * wide * 4);
  const turn = (x: number, y: number, k: number) => {
    const s = Math.sin(((x + many) % many) * 127.1 + ((y + many) % many) * 311.7 + k * 74.7) * 43758.5453;
    return (s - Math.floor(s)) * 2 * Math.PI;
  };
  const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let k = 0; k < 4; k++)
    for (let y = 0; y < wide; y++)
      for (let x = 0; x < wide; x++) {
        const [px, py] = [(x + 0.5) / fine, (y + 0.5) / fine];
        const [i, j] = [Math.floor(px), Math.floor(py)];
        const at = (a: number, b: number) => {
          const g = turn(i + a, j + b, k);
          return Math.cos(g) * (px - i - a) + Math.sin(g) * (py - j - b);
        };
        const [u, v] = [ease(px - i), ease(py - j)];
        const n = (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
        out[(y * wide + x) * 4 + k] = Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, n * 1.5)));
      }
  return out;
}

async function main() {
  const asked = new URLSearchParams(location.search);
  const number = (k: string, usual: number) => (asked.has(k) ? Number(asked.get(k)) : usual);
  const canvas = document.querySelector('canvas')!;
  const still = asked.has('still');
  const { device, target, show, format, timed } = await open(canvas, still);
  const index: Index = await (await fetch('./plates/plates.json')).json();
  const { place } = index;
  const day = { ...index, ...place };
  const levels = Object.keys(index.levels)
    .map(Number)
    .sort((a, b) => a - b);
  const [coarsest, finest] = [levels[0]!, levels.at(-1)!];
  const store = new Store('./plates', LAYERS, RICH);

  const TEXTURE = GPUTextureUsage;
  const stack = (label: string, layers: number, format: GPUTextureFormat, srgb = false) => {
    const texture = device.createTexture({
      label,
      size: [...FULL, layers],
      format,
      viewFormats: srgb ? [`${format}-srgb` as GPUTextureFormat] : [],
      usage: TEXTURE.TEXTURE_BINDING | TEXTURE.RENDER_ATTACHMENT,
    });
    return {
      all: texture.createView({
        dimension: '2d-array',
        format: srgb ? (`${format}-srgb` as GPUTextureFormat) : format,
      }),
      each: Array.from({ length: layers }, (_, i) =>
        texture.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }),
      ),
    };
  };
  const [colours, reliefs, times] = [
    stack('colours', LAYERS, 'rgba8unorm', true),
    stack('reliefs', LAYERS, 'rgba8unorm'),
    stack('times', LAYERS, 'rgba8unorm'),
  ];
  const [more, changes] = [stack('more times', RICH, 'rgba8unorm'), stack('changes', RICH, 'r8unorm')];
  const rough = device.createTexture({ size: [256, 256], format: 'rgba8unorm', usage: 0x06 });
  device.queue.writeTexture({ texture: rough }, bumps(), { bytesPerRow: 1024 }, [256, 256]);

  // a plate comes as four pictures, and is laid into the stacks once. Those of buildings are larger
  const [half, all] = [[FULL[0] / 2, FULL[1] / 2] as const, FULL];
  const comes = (
    [
      [all, 1],
      [half, 3],
      [all, 2],
      [all, 2],
      [all, 3],
      [all, 4],
    ] as const
  ).map(([size, wide]) =>
    device.createTexture({
      size: [size[0] * wide, size[1]],
      format: 'rgba8unorm',
      usage: TEXTURE.TEXTURE_BINDING | TEXTURE.COPY_DST | TEXTURE.RENDER_ATTACHMENT,
    }),
  );
  const [forLand, forRich] = [[0, 1, 2, 3].map((i) => comes[i]!), [0, 4, 2, 5].map((i) => comes[i]!)];
  const settleM = await shader(device, 'settle', `const WIDTH = ${FULL[0]};\n${settleCode}`);
  const settleL = device.createBindGroupLayout({
    entries: [
      ...[0, 1, 2, 3].map((binding) => ({
        binding,
        visibility: GPUShaderStage.FRAGMENT,
        texture: {},
      })),
      { binding: 4, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
    ],
  });
  const settles = (entryPoint: string, formats: GPUTextureFormat[]) =>
    device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [settleL] }),
      vertex: { module: settleM },
      fragment: { module: settleM, entryPoint, targets: formats.map((format) => ({ format })) },
    });
  const land = settles('land', ['rgba8unorm', 'rgba8unorm', 'rgba8unorm']);
  const rich = settles('rich', ['rgba8unorm', 'r8unorm']);
  const settleS = device.createSampler({ minFilter: 'linear', magFilter: 'linear' });
  const [landG, richG] = [forLand, forRich].map((textures) =>
    device.createBindGroup({
      layout: settleL,
      entries: [
        ...textures.map((t, binding) => ({ binding, resource: t.createView() })),
        { binding: 4, resource: settleS },
      ],
    }),
  ) as [GPUBindGroup, GPUBindGroup];
  const settle = (p: Plate) => {
    const to = p.rich ? forRich : forLand;
    for (const [i, source] of p.pictures!.entries())
      device.queue.copyExternalImageToTexture({ source }, { texture: to[i]! }, [source.width, source.height]);
    const encoder = device.createCommandEncoder();
    const lay = (line: GPURenderPipeline, views: GPUTextureView[]) => {
      const pass = encoder.beginRenderPass({
        colorAttachments: views.map((view) => ({ view, loadOp: 'clear', storeOp: 'store' })),
      });
      pass.setPipeline(line);
      pass.setBindGroup(0, p.rich ? richG : landG);
      pass.draw(3);
      pass.end();
    };
    lay(land, [colours.each[p.layer]!, reliefs.each[p.layer]!, times.each[p.layer]!]);
    if (p.rich) lay(rich, [more.each[p.other]!, changes.each[p.other]!]);
    device.queue.submit([encoder.finish()]);
  };

  // the page itself
  const common = [sharedCode, noiseCode, words(place), `const FULL = vec2f(${FULL.join('.0, ')}.0);`].join(
    '\n',
  );
  const pageM = await shader(device, 'page', [common, toneCode, pageCode].join('\n'));
  const strokeM = await shader(
    device,
    'stroke',
    [
      common,
      pageCode.match(/struct View \{[\s\S]*?\n\}/)![0],
      '@group(0) @binding(0) var<uniform> V: View;',
      windCode,
      strokeCode,
    ].join('\n'),
  );
  const bothStages = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: bothStages, buffer: {} },
      { binding: 1, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ...[3, 4, 5, 6, 7].map((binding) => ({
        binding,
        visibility: GPUShaderStage.FRAGMENT,
        texture: { viewDimension: '2d-array' as const },
      })),
      { binding: 8, visibility: GPUShaderStage.FRAGMENT, texture: {} },
    ],
  });
  const over: GPUBlendState = {
    color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
    alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
  };
  const layouts = device.createPipelineLayout({ bindGroupLayouts: [layout] });
  const page = device.createRenderPipeline({
    layout: layouts,
    vertex: {
      module: pageM,
      entryPoint: 'square',
      buffers: [
        {
          arrayStride: 64,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x4' },
            { shaderLocation: 1, offset: 16, format: 'float32x4' },
            { shaderLocation: 2, offset: 32, format: 'uint32x4' },
            { shaderLocation: 3, offset: 48, format: 'float32x4' },
          ],
        },
      ],
    },
    primitive: { topology: 'triangle-strip' },
    fragment: { module: pageM, entryPoint: 'draw', targets: [{ format, blend: over }] },
  });
  const stroke = device.createRenderPipeline({
    layout: layouts,
    vertex: { module: strokeM, entryPoint: 'wind' },
    primitive: { topology: 'triangle-strip' },
    fragment: { module: strokeM, entryPoint: 'wind_paint', targets: [{ format, blend: over }] },
  });
  const uniform = device.createBuffer({ size: 160, usage: 0x48 });
  const quads = device.createBuffer({ size: QUADS * 64, usage: 0x28 });
  const smooth = { minFilter: 'linear', magFilter: 'linear' } as const;
  const group = device.createBindGroup({
    layout,
    entries: [
      { binding: 0, resource: { buffer: uniform } },
      { binding: 1, resource: device.createSampler(smooth) },
      {
        binding: 2,
        resource: device.createSampler({ ...smooth, addressModeU: 'repeat', addressModeV: 'repeat' }),
      },
      ...[colours, reliefs, times, more, changes].map((s, i) => ({ binding: 3 + i, resource: s.all })),
      { binding: 8, resource: rough.createView() },
    ],
  });
  const clock = timed
    ? {
        set: device.createQuerySet({ type: 'timestamp', count: 2 }),
        made: device.createBuffer({ size: 16, usage: 0x204 }),
        out: device.createBuffer({ size: 16, usage: 0x09 }),
        busy: false,
      }
    : undefined;

  // where the view is: metres of the page beside the temple, and metres to a pixel of the window
  const temple = [number('x', 0), number('y', 57)] as const;
  const now = { x: temple[0], y: temple[1], step: number('step', 0.05), year: number('year', -430) };
  const goal = { ...now };
  const time = { hour: number('hour', 6.4), goal: number('hour', 6.4), runs: false };
  const [halfX, halfY] = [WIDE * 3, TALL * 3];
  const middleY = temple[1];
  const tell = panel(goal, time);

  /** Away from the temple the plates are coarser, so the view rises. Beyond the last of them there is nothing. */
  const keep = () => {
    const all = index.levels[coarsest]!;
    const d = dot(place, coarsest);
    const [w, h] = [innerWidth, innerHeight];
    goal.step = Math.min(goal.step, (all.wide * WIDE * d) / w / 1.02, (all.tall * TALL * d) / h / 1.02);
    const [west, north] = corner(place, coarsest, all.x, all.y);
    const [wide, tall] = [all.wide * side(place, coarsest), all.tall * side(place, coarsest) * SLANT];
    const [mx, my] = [(goal.step * w) / 2, (goal.step * h) / 2];
    goal.x = Math.min(west + wide - mx, Math.max(west + mx, goal.x));
    goal.y = Math.min(north * SLANT - my, Math.max(north * SLANT - tall + my, goal.y));
    const away = Math.max(Math.abs(goal.x) / halfX, Math.abs(goal.y - middleY) / halfY);
    goal.step = Math.max(goal.step, Math.max(dot(place, finest) * 0.45, 0.62 * away));
  };

  const scale = () => Math.min(devicePixelRatio, 2);
  let held: { x: number; y: number } | undefined;
  canvas.addEventListener('pointerdown', (e) => {
    held = { x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!held) return;
    goal.x -= (e.clientX - held.x) * now.step;
    goal.y += (e.clientY - held.y) * now.step;
    held = { x: e.clientX, y: e.clientY };
    keep();
  });
  for (const end of ['pointerup', 'pointercancel']) canvas.addEventListener(end, () => (held = undefined));
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const by = Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.012 : 0.0035));
      const [dx, dy] = [e.clientX - innerWidth / 2, innerHeight / 2 - e.clientY];
      const was = goal.step;
      goal.step *= by;
      keep();
      // the spot under the pointer stays where it is
      goal.x += dx * (was - goal.step);
      goal.y += dy * (was - goal.step);
      keep();
    },
    { passive: false },
  );
  const down = new Set<string>();
  addEventListener('keydown', (e: KeyboardEvent) => {
    down.add(e.key.toLowerCase());
    if (e.key === ' ') {
      e.preventDefault();
      time.runs = !time.runs;
    }
  });
  addEventListener('keyup', (e: KeyboardEvent) => down.delete(e.key.toLowerCase()));
  addEventListener('blur', () => down.clear());

  /** What each square shows, and how much of it has come: so nothing ever jumps. */
  const squares = new Map<string, { key: string; year: number; shown: number; used: number }>();
  const raw = new Float32Array(40);
  const list = new ArrayBuffer(QUADS * 64);
  const [floats, whole] = [new Float32Array(list), new Uint32Array(list)];
  const stats = { gpu: 0, cpu: 0, frames: 0, quads: 0 };
  let before = performance.now();
  const start = before;

  const frame = (at: number) => {
    const began = performance.now();
    const passed = Math.min(100, at - before);
    before = at;
    // move
    const go = 0.9 * passed * goal.step;
    const pressed = (...k: string[]) => (k.some((x) => down.has(x)) ? 1 : 0);
    goal.x += go * (pressed('d', 'arrowright') - pressed('a', 'arrowleft'));
    goal.y += go * (pressed('w', 'arrowup') - pressed('s', 'arrowdown'));
    goal.step *= Math.exp(0.002 * passed * (pressed('q', '-') - pressed('e', '+', '=')));
    if (down.size) keep();
    if (time.runs) goal.year = tell.runs(goal.year, passed);
    const near = still ? 1 : 1 - Math.exp(-passed / 90);
    now.x += (goal.x - now.x) * near;
    now.y += (goal.y - now.y) * near;
    now.step *= (goal.step / now.step) ** near;
    now.year += (goal.year - now.year) * (still ? 1 : 1 - Math.exp(-passed / 60));
    time.hour += (time.goal - time.hour) * near;

    const ratio = still ? number('scale', 1) : scale();
    const [w, h] = still
      ? [number('w', 1600), number('h', 1000)]
      : [Math.round(innerWidth * ratio), Math.round(innerHeight * ratio)];
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    const step = now.step / ratio;
    const [mx, my] = [(w * step) / 2, (h * step) / 2];

    // which level is fine enough: a dot is at most twice as wide as this many pixels
    const least = 0.75 * Math.sqrt(ratio);
    const wants = Math.floor(Math.log2(dot(place, 0) / (2 * least * step))) + 1;
    const level = Math.min(finest, Math.max(coarsest, wants));
    const seen = (l: number, more = 0) => {
      const known = index.levels[l]!;
      const s = side(place, l);
      const [west, north] = corner(place, l, known.x, known.y);
      const clamp = (x: number, most: number) => Math.min(most, Math.max(0, x));
      const x0 = clamp(Math.floor((now.x - mx - west) / s) - more, known.wide);
      const x1 = clamp(Math.ceil((now.x + mx - west) / s) + more, known.wide);
      const y0 = clamp(Math.floor((north - (now.y + my) / SLANT) / s) - more, known.tall);
      const y1 = clamp(Math.ceil((north - (now.y - my) / SLANT) / s) + more, known.tall);
      const out: { x: number; y: number; far: number }[] = [];
      for (let y = y0; y < y1; y++)
        for (let x = x0; x < x1; x++) {
          const cx = west + (x + 0.5) * s - now.x;
          const cy = north - (y + 0.5) * s - now.y / SLANT;
          out.push({ x: known.x + x, y: known.y + y, far: Math.hypot(cx, cy) });
        }
      return out.sort((a, b) => a.far - b.far);
    };

    // what is wanted: first something coarse everywhere, then what is seen, then what may be seen next
    const wanted = new Set<string>();
    let rich = 0;
    const ask = (l: number, more = 0, near = false) => {
      const known = index.levels[l];
      if (!known) return;
      for (const q of seen(l, more)) {
        const s = stateOf(l, known, `${q.x}-${q.y}`, now.year);
        if (!s) continue;
        for (const k of [s.key, ...(s.before ? [s.before] : []), ...(near ? s.near : [])]) {
          // no more than there is room for, or what is seen would wait for what may be seen later
          const isRich = k.includes('@');
          if (wanted.has(k) || wanted.size > LAYERS - 8 || (isRich && rich > RICH - 6)) continue;
          wanted.add(k);
          if (isRich) rich++;
        }
      }
    };
    ask(Math.max(coarsest, level - 3));
    ask(level);
    if (store.waiting < 12 || still) {
      ask(level, 0, true);
      ask(level, 1);
      if (level > coarsest) ask(level - 1, 1);
      if (level < finest) ask(level + 1, -1);
    }
    for (const k of wanted) {
      const p = store.plates.get(k);
      if (p) p.used = at;
    }
    if (stats.frames % 4 === 0) store.want([...wanted]);
    for (const p of store.settle(still ? 1000 : 2, at)) settle(p);

    // from coarse to fine. What lies under something finer that has come in full is left out
    let count = 0;
    const put = (l: number, x: number, y: number, fades: boolean): boolean => {
      const known = index.levels[l]!;
      const name = `${x}-${y}`;
      const s = stateOf(l, known, name, now.year);
      const square = `${l}/${name}`;
      let q = squares.get(square);
      let use = s && store.here(s.key) ? s : undefined;
      if (!use && q && store.here(q.key)) {
        // the plate of this year is not here yet, so the one that was shown before stays
        use = stateOf(l, known, name, q.year);
      }
      if (!use) {
        if (q) squares.delete(square);
        return false;
      }
      if (!q) {
        q = { key: use.key, year: now.year, shown: 0, used: at };
        squares.set(square, q);
      }
      if (at - q.used > 400) q.shown = 0;
      Object.assign(q, { key: use.key, used: at, ...(use === s && { year: now.year }) });
      q.shown = still ? 1 : Math.min(1, Math.max(0, q.shown + (fades ? -1 : 1) * (passed / 260)));
      if (q.shown <= 0 || count >= QUADS) return false;
      const p = store.here(use.key)!;
      const b = use.before ? store.here(use.before) : undefined;
      p.used = at;
      if (b) b.used = at;
      floats.set(boxOf(place, SLANT, l, x, y), count * 16);
      floats.set([EDGE, EDGE, EDGE + WIDE, EDGE + TALL], count * 16 + 4);
      whole.set([p.layer, Math.max(p.other, 0), b?.layer ?? 0, b?.other ?? 0], count * 16 + 8);
      floats.set([q.shown, use.from, use.until, b ? 2 : p.rich ? 1 : 0], count * 16 + 12);
      count++;
      return q.shown >= 1;
    };
    const visible = new Set(seen(level).map((q) => `${level}/${q.x}-${q.y}`));
    const covered = new Map<string, boolean>();
    for (let l = level; l >= coarsest; l--)
      for (const q of seen(l)) {
        const key = `${l}/${q.x}-${q.y}`;
        const s = squares.get(key);
        let full = Boolean(s && s.shown >= 1 && at - s.used < 400 && store.here(s.key));
        if (!full && l < level) {
          full = true;
          for (let k = 0; k < 4 && full; k++) {
            const child = `${l + 1}/${q.x * 2 + (k & 1)}-${q.y * 2 + (k >> 1)}`;
            // a child that is not in the view does not matter
            full = covered.get(child) ?? !inView(l + 1, q.x * 2 + (k & 1), q.y * 2 + (k >> 1));
          }
        }
        covered.set(key, full);
      }
    function inView(l: number, x: number, y: number) {
      const [west, north, wide, tall] = boxOf(place, SLANT, l, x, y);
      return west < now.x + mx && west + wide > now.x - mx && north > now.y - my && north - tall < now.y + my;
    }
    for (let l = coarsest; l < level; l++)
      for (const q of seen(l)) {
        let hidden = true;
        for (let k = 0; k < 4 && hidden; k++) {
          const [cx, cy] = [q.x * 2 + (k & 1), q.y * 2 + (k >> 1)];
          hidden = !inView(l + 1, cx, cy) || (covered.get(`${l + 1}/${cx}-${cy}`) ?? false);
        }
        if (!hidden) put(l, q.x, q.y, false);
      }
    for (const q of seen(level)) put(level, q.x, q.y, false);
    // finer ones that are still there after the view has risen fade away
    for (let l = level + 1; l <= finest; l++)
      for (const [key, q] of squares) {
        if (!key.startsWith(`${l}/`) || at - q.used > 400 || !store.here(q.key)) continue;
        const [x, y] = key
          .slice(key.indexOf('/') + 1)
          .split('-')
          .map(Number) as [number, number];
        if (!inView(l, x, y)) continue;
        const parent = `${level}/${x >> (l - level)}-${y >> (l - level)}`;
        if (visible.has(parent)) put(l, x, y, covered.get(parent) ?? false);
      }

    // the light of the hour, and the wind
    const light = hourOf(day, time.hour);
    const beat = still ? number('beat', 3) : ((at - start) / 1000) % 16;
    const fine = Math.max(h / 1050, 1);
    const size = Math.log2((step * h) / 2.6 / 58);
    const [low, part] = [Math.floor(size), size - Math.floor(size)];
    const strokes = [2 ** low, 2 ** (low + 1)] as const;
    const inside = (g: number) => (g < 0.4 || g > 20 ? 0 : 1);
    raw.set([now.x, now.y, step, beat, w, h, fine, light.page]);
    raw.set([...light.lamp, light.way], 8);
    raw.set([...light.sent, light.open], 12);
    raw.set([...light.above, 0, ...light.front, 0, ...light.back, 0], 16);
    raw.set([...light.sun, now.year], 28);
    raw.set([...strokes, (1 - part) * inside(strokes[0]), part * inside(strokes[1])], 32);
    device.queue.writeBuffer(uniform, 0, raw);
    if (count) device.queue.writeBuffer(quads, 0, list, 0, count * 64);

    const encoder = device.createCommandEncoder();
    const paper = light.page > 0.5 ? [0.032, 0.038, 0.07, 1] : [0.972, 0.948, 0.892, 1];
    const asksTime = clock && !clock.busy;
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        { view: target(w, h).createView(), clearValue: paper, loadOp: 'clear', storeOp: 'store' },
      ],
      ...(asksTime && {
        timestampWrites: { querySet: clock.set, beginningOfPassWriteIndex: 0, endOfPassWriteIndex: 1 },
      }),
    });
    pass.setBindGroup(0, group);
    if (count) {
      pass.setPipeline(page);
      pass.setVertexBuffer(0, quads);
      pass.draw(4, count);
    }
    pass.setPipeline(stroke);
    pass.draw(128, 126);
    pass.end();
    if (asksTime) {
      encoder.resolveQuerySet(clock.set, 0, 2, clock.made, 0);
      encoder.copyBufferToBuffer(clock.made, 0, clock.out, 0, 16);
    }
    device.queue.submit([encoder.finish()]);
    if (asksTime) {
      clock.busy = true;
      void clock.out.mapAsync(1).then(() => {
        const t = new BigInt64Array(clock.out.getMappedRange());
        const ms = Number(t[1]! - t[0]!) / 1e6;
        if (ms > 0 && ms < 1000) stats.gpu += (ms - stats.gpu) * (stats.gpu ? 0.05 : 1);
        clock.out.unmap();
        clock.busy = false;
      });
    }
    stats.frames++;
    stats.quads = count;
    stats.cpu += (performance.now() - began - stats.cpu) * 0.05;
    const told = STATS
      ? ` ${stats.gpu.toFixed(2)} ms on the chip, ${stats.cpu.toFixed(2)} ms before it, ${(store.bytes / 1e6).toFixed(1)} MB, level ${level}, ${count} squares`
      : '';
    tell.show(now.year, time.hour, told, light.page > 0.5);
  };

  keep();
  Object.assign(now, goal);
  Object.assign(globalThis, { cape: { now, goal, time, store, stats, keep } });
  if (still) {
    // what is asked for comes in turns, so it is drawn until nothing more is on its way
    for (let i = 0; i < 400; i++) {
      frame(performance.now());
      const waits = [...store.plates.values()].some((p) => p.state !== 'here');
      if (i > 8 && !store.waiting && !waits) break;
      await new Promise((r) => setTimeout(r, 40));
    }
    frame(performance.now());
    await show();
    document.title = 'ready';
    return;
  }
  const loop = (at: number) => {
    frame(at);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

main().catch((e) => {
  document.title = 'failed';
  console.error((e as Error).stack ?? e);
  const p = document.createElement('p');
  p.textContent = (e as Error).message;
  p.style.cssText =
    'position: fixed; inset: 0; margin: auto; width: 30em; height: 5em; font: 17px/1.5 Georgia, serif';
  document.body.append(p);
});
