import { type Form, type Frame, form, moment, type Vec3 } from '@hkp/contract';
import { Brush, deepOf, heldNow, Painter, roomOf, STRAIGHT } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { chip } from '../../chip/chip.ts';

const { device, draws } = await chip();
const [W, H] = [160, 100];
const WHEN = moment('440 BC');
const FRAME = { id: 'here', kind: 'space' } as unknown as Frame;

/** A ball of even gas. After a way of 1 it lets exp(-takes) through, and it glows by `gives`. */
const ball = (takes: string, gives: string, more = ''): Form =>
  form({
    id: 'gas',
    about: 'An even ball',
    draws: [],
    asks: {},
    parts: [
      {
        ...{ draw: 'volume', within: { ball: 1 } },
        shader: `fn one(p: vec3f, takes: f32, gives: vec3f) -> Medium { return Medium(vec3f(takes), gives * takes); }
fn medium(s: Stretch) -> Medium {
  if (length(s.at) > 1.0) { return nothing(); }
  let a = one(s.at, ${takes}, ${gives});
  ${more || 'return a;'}
}
fn stride(at: vec3f, toward: vec3f) -> f32 { return 0.02; }`,
      },
    ],
  });
const [red, blue] = ['vec3f(0.8, 0.1, 0.0)', 'vec3f(0.0, 0.1, 0.8)'];

const looks = { in: 'here', at: [0, 0, 0], across: 4, when: WHEN, turn: 90, lift: 60 } as const;
/** What is seen along the middle row: red, green, blue, and how much comes through. */
const row = async (balls: readonly [Form, Vec3][], near = true) => {
  const painter = await Painter.make(device, 'rgba8unorm');
  const seen = roomOf(looks, FRAME, { turn: 0, lift: 45 }, [W, H]);
  const things = await Promise.all(
    balls.map(async ([f, at]) => ({
      ...{ brush: await Brush.make(painter.tray, f), state: {} },
      pose: () => ({ at, axes: STRAIGHT, by: 0.25 }),
    })),
  );
  const usage = GPUTextureUsage.RENDER_ATTACHMENT;
  const page = device.createTexture({ size: [W, H], format: 'rgba8unorm', usage });
  painter.paint(page.createView(), W, H, {
    room: near ? seen : { ...seen, near: 0, deep: deepOf(0, 2) },
    now: heldNow(WHEN, 4, [0, 0, 0], 'here'),
    light: { sun: [0, 0, 1], sunlight: [1, 1, 1], sky: [0, 0, 0], exposure: 1, night: 1 },
    ...{ things, shaded: { half: [1, 1], low: -1, high: 1 }, hollow: 0.01 },
  });
  const from = painter.gas.pictures![0];
  const back = device.createBuffer({
    ...{ size: 512 * from.height, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ },
  });
  const e = device.createCommandEncoder();
  e.copyTextureToBuffer({ texture: from }, { buffer: back, bytesPerRow: 512 }, [from.width, from.height]);
  device.queue.submit([e.finish()]);
  await back.mapAsync(GPUMapMode.READ);
  const all = new Uint16Array(back.getMappedRange());
  const at = Math.floor(from.height / 2) * 256;
  return Array.from({ length: from.width }, (_, x) =>
    Array.from(all.subarray(at + x * 4, at + x * 4 + 4), (h) => {
      const [e2, f] = [(h >> 10) & 31, h & 1023];
      return e2 ? 2 ** (e2 - 15) * (1 + f / 1024) : (2 ** -14 * f) / 1024;
    }),
  );
};

describe.skipIf(!draws)('gas', () => {
  it('lets through what its thickness says, wherever the eye is', async () => {
    for (const near of [true, false]) {
      const seen = await row([[ball('0.8', red), [0, 0, 0]]], near);
      const middle = seen[20]!;
      // the lines on both sides of the middle miss it by next to nothing
      expect(middle[3]).toBeCloseTo(Math.exp(-0.8 * 2), 1);
      expect(middle[0]).toBeCloseTo(0.8 * (1 - middle[3]!), 2);
      expect(seen[0]![3]).toBe(1);
    }
  });

  it('is joined where two clouds lie inside each other, whichever is drawn first', async () => {
    const [a, b] = [ball('0.8', red), ball('0.5', blue)];
    const both = ball('0.8', red, `return Medium(a.takes + 0.5, a.gives + ${blue} * 0.5);`);
    const [one, two, other] = [
      await row([[both, [0, 0, 0]]]),
      await row([
        [a, [0, 0, 0]],
        [b, [0, 0, 0]],
      ]),
      await row([
        [b, [0, 0, 0]],
        [a, [0, 0, 0]],
      ]),
    ];
    for (const [i, seen] of one.entries())
      for (const [k, v] of seen.entries()) {
        expect(Math.abs(two[i]![k]! - v)).toBeLessThan(0.03);
        expect(Math.abs(two[i]![k]! - other[i]![k]!)).toBeLessThan(0.005);
      }
  });

  it('hides what lies behind it', async () => {
    const [far, near]: Vec3[] = [
      [0, 0.3, -0.52],
      [0, -0.3, 0.52],
    ] as unknown as Vec3[];
    const [a, b] = [ball('3.0', red), ball('3.0', blue)];
    const seen = await row([
      [a, far!],
      [b, near!],
    ]);
    expect(seen[20]![2]).toBeGreaterThan(10 * seen[20]![0]!);
  });
});
