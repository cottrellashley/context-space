import { readFile, writeFile } from 'node:fs/promises';
import { type Frame, metres, moment, type Now, SECONDS, type State, secondsLater } from '@hkp/contract';
import { Frames } from '@hkp/engine';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import record from '../../../content/assets/small-worlds/asset.json';
import form, { alongRow } from '../../../content/forms/small-worlds/small-worlds.ts';
import { chip } from '../../chip/chip.ts';
import { drawer } from './node.ts';
import type { Look } from './run.ts';

const { device, draws } = await chip();
const row = record.body as unknown as Parameters<typeof alongRow>[1];
const { before, earth } = row;
const WORLDS = record.body.worlds;
const ends = moment(row.ends);
const when = (left: number) => secondsLater(ends, -left * SECONDS);

const numbers = async (name: string) => {
  const b = await readFile(new URL(`../../../content/assets/small-worlds/${name}`, import.meta.url));
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
};
const orbits = await numbers('orbits.bin');
const meets = await numbers('meets.bin');

type Three = readonly [number, number, number];
const TURN = 2 * Math.PI;
const apart = (a: Three, b: Three) => Math.hypot(...a.map((x, i) => x - b[i]!));

/** Where a world is, worked out with twice as many digits as a chip has, in au. */
const placeOf = (j: number, left: number): Three => {
  const { row: r, part } = alongRow({ when: when(left) }, row);
  const [a, b] = [r, r + 1].map((k) => orbits.subarray((k * WORLDS + j) * 12, (k * WORLDS + j + 1) * 12));
  const next = b![3]! > 0 ? b! : a!;
  const mix = (i: number) => a![i]! + (next[i]! - a![i]!) * part;
  const turn = (i: number) => a![i]! + (next[i]! - a![i]! - Math.round(next[i]! - a![i]!)) * part;
  const [half, out, steep, node, near] = [mix(0), mix(1), mix(2), turn(4) * TURN, turn(5) * TURN];
  const mean = (a![6]! + a![7]! * part + (next[6]! - a![6]!) * part) * TURN - near;
  let e = mean;
  for (let i = 0; i < 40; i++) e -= (e - out * Math.sin(e) - mean) / (1 - out * Math.cos(e));
  const [p, q] = [half * (Math.cos(e) - out), half * Math.sqrt(1 - out * out) * Math.sin(e)];
  const w = near - node;
  const [x, y] = [Math.cos(w) * p - Math.sin(w) * q, Math.sin(w) * p + Math.cos(w) * q];
  return [
    Math.cos(node) * x - Math.sin(node) * Math.cos(steep) * y,
    Math.sin(node) * x + Math.cos(node) * Math.cos(steep) * y,
    Math.sin(steep) * y,
  ];
};

describe('the ways of the small worlds', () => {
  it('holds as many as its form says', () => {
    expect(form.lists?.orbits).toMatchObject({ count: before.length * WORLDS * 3 });
    expect(form.lists?.meets).toMatchObject({ count: meets.length / 4 });
    expect(orbits.length).toBe(before.length * WORLDS * 12);
  });

  it('finds the moment before any date, and never one that takes no time', () => {
    for (const left of [before[0]!, 44_430_728, 44_430_727, 44_430_726, 1e7, 1, 0.05, 0]) {
      const { row: r, part, gone, left: more } = alongRow({ when: when(left) }, row);
      expect(gone + more).toBeGreaterThan(0);
      expect(part).toBeGreaterThanOrEqual(0);
      expect(part).toBeLessThanOrEqual(1);
      expect(before[r]! - gone).toBeCloseTo(left, 2);
    }
  });

  it('brings two that meet to the same place at the same time', () => {
    for (let m = 0; m < meets.length / 12; m++) {
      const [x, y, z] = meets.subarray(m * 12);
      const [one, two, about] = meets.subarray(m * 12 + 8);
      const left = before.find((b) => Math.fround(b) === about);
      // a second before they touch
      const [a, b] = [one!, two!].map((j) => placeOf(j, left! + 1 / SECONDS));
      expect(apart(a!, b!), `meeting ${m}`).toBeLessThan(2e-4);
      expect(apart(a!, [x!, y!, z!]), `meeting ${m}`).toBeLessThan(2e-4);
    }
  });

  it('goes on from one moment to the next without a jump, but where a blow pushes a world', () => {
    const blows = new Set(meets.filter((_, i) => i % 12 === 10));
    for (let r = 1; r < before.length - 1; r++) {
      if (blows.has(Math.fround(before[r]!))) continue;
      for (let j = 0; j < WORLDS; j++) {
        if (!(orbits[(r * WORLDS + j) * 12 + 3]! > 0)) continue;
        const hour = 1 / 8766;
        const [a, b] = [placeOf(j, before[r]! + hour), placeOf(j, before[r]! - hour)];
        // two hours on its way take it no farther than this
        expect(apart(a, b), `world ${j} at moment ${r}`).toBeLessThan(0.01);
      }
    }
  });

  it('ends with the Earth where the Earth is', async () => {
    const read = async (id: string) =>
      JSON.parse(await readFile(new URL(`../../../content/frames/${id}.json`, import.meta.url), 'utf8'));
    const list = await Promise.all(['universe', 'milky-way', 'solar-system', 'earth-moon'].map(read));
    const frames = new Frames(list as Frame[]);
    for (const left of [0, 0.02, 0.08]) {
      const at = frames
        .pose('earth-moon', 'solar-system', when(left))
        .at.map((x) => x / metres('1 au')) as unknown as Three;
      expect(apart(placeOf(earth, left), at)).toBeLessThan(2e-4);
    }
  });
});

describe.skipIf(!draws)('the small worlds, drawn from their form', () => {
  it('says on the chip what twice as many digits say', async () => {
    const lefts = [44_401_974, 31_165_480.4, 12_345_678.9, 1_000.25, 0.05];
    const { listsOf, stateOf } = await import('../../../packages/engine/src/draw/words.ts');
    const words = await readFile(
      new URL('../../../content/forms/small-worlds/rounds.wgsl', import.meta.url),
      'utf8',
    );
    const code = `struct Now { pace: f32 }\nvar<private> now: Now;
fn eased(a: f32, b: f32, x: f32) -> f32 { return x; }
fn blackbody(k: f32) -> vec3f { return vec3f(k); }
fn grey(c: vec3f) -> f32 { return c.x; }
${stateOf(form)}\n@group(0) @binding(0) var<uniform> state: State;
@group(0) @binding(1) var<storage, read_write> told: array<vec4f>;
${listsOf({ ...form, lists: { orbits: form.lists!.orbits! } })}
fn meets(i: u32) -> vec4f { return vec4f(0.0); }
${words}
@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let r = round_of(id.x, 0.0);
  told[id.x] = vec4f(place_on(r, 0.0), r.heavy);
}`;
    const module = device.createShaderModule({ code });
    const pipe = device.createComputePipeline({ layout: 'auto', compute: { module, entryPoint: 'main' } });
    const make = (size: number, usage: number) => device.createBuffer({ size, usage });
    const [uniform, told, back, list] = [
      make(64, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST),
      make(WORLDS * 16, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC),
      make(WORLDS * 16, GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ),
      make(orbits.byteLength, GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST),
    ];
    device.queue.writeBuffer(list, 0, orbits);
    const entries = [uniform, told].map((buffer, binding) => ({ binding, resource: { buffer } }));
    const own = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries });
    const its = device.createBindGroup({
      layout: pipe.getBindGroupLayout(2),
      entries: [{ binding: 0, resource: { buffer: list } }],
    });
    for (const left of lefts) {
      const at = { when: when(left) } as Now;
      const state: State = form.state!(at, {
        numbers: {},
        radius: metres('2.6 au'),
        record: record as never,
      });
      const row_ = new DataView(new ArrayBuffer(64));
      for (const [i, [name, kind]] of Object.entries(form.gives!).entries()) {
        if (kind === 'u32') row_.setUint32(i * 4, state[name] as number, true);
        else row_.setFloat32(i * 4, state[name] as number, true);
      }
      device.queue.writeBuffer(uniform, 0, row_.buffer);
      const e = device.createCommandEncoder();
      const pass = e.beginComputePass();
      pass.setPipeline(pipe);
      pass.setBindGroup(0, own);
      pass.setBindGroup(2, its);
      pass.dispatchWorkgroups(WORLDS);
      pass.end();
      e.copyBufferToBuffer(told, back);
      device.queue.submit([e.finish()]);
      await back.mapAsync(GPUMapMode.READ);
      const got = new Float32Array(back.getMappedRange().slice(0));
      back.unmap();
      for (let j = 0; j < WORLDS; j++) {
        if (!(got[j * 4 + 3]! > 0)) continue;
        const [x, y, z] = got.subarray(j * 4);
        expect(apart([x!, y!, z!], placeOf(j, left)), `world ${j}, ${left}`).toBeLessThan(5e-6);
      }
    }
  });

  it('draws the same picture for a date, whichever way that date was reached', {
    timeout: 60_000,
  }, async () => {
    const draw = await drawer(480, 270);
    const here: Look = { before: 31_165_400, turn: 20, lift: 40, across: 4, pace: 1000 };
    const first = await draw(here);
    await draw({ ...here, before: 1e6, pace: 1e6 });
    const again = await draw(here);
    expect(Buffer.compare(Buffer.from(first.pixels), Buffer.from(again.pixels))).toBe(0);
  });

  // `STILL='[{"before":4e7,"turn":20,"lift":40,"across":5}]' npx vitest run tools/proofs/worlds` leaves pictures in /tmp
  it.runIf(process.env.STILL)('can be looked at', { timeout: 600_000 }, async () => {
    const [w, h] = [1280, 720];
    const draw = await drawer(w, h);
    for (const [i, s] of (JSON.parse(process.env.STILL!) as Look[]).entries()) {
      const { pixels } = await draw(s);
      const png = sharp(pixels, { raw: { width: w, height: h, channels: 4 } }).removeAlpha();
      await writeFile(`/tmp/still-${i}.png`, await png.png().toBuffer());
    }
  });
});
