import { type Form, type Frame, form, moment } from '@hkp/contract';
import { Brush, deepOf, heldNow, Painter, type Picture, roomOf, STRAIGHT } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { chip } from '../../chip/chip.ts';

const { device, draws } = await chip();
const [W, H] = [320, 200];
const WHEN = moment('440 BC');
const { COPY_SRC, RENDER_ATTACHMENT } = draws ? GPUTextureUsage : { COPY_SRC: 0, RENDER_ATTACHMENT: 0 };

/** A line, a stroke and a point of light, side by side from the left to the right. */
const pens: Form = form({
  id: 'pens',
  about: 'One of each',
  draws: [],
  asks: {},
  parts: [
    {
      ...{ draw: 'lines', count: 1, pieces: 4 },
      shader:
        'fn line(i: u32, along: f32) -> Thread { return Thread(vec3f(-0.3, along * 0.4 - 0.2, 0.0), 3.0, vec3f(1.0), 1.0); }',
    },
    {
      ...{ draw: 'strokes', on: { kept: 1, pieces: 8 } },
      shader: `fn path(bit: Bit, after: f32) -> Way { return Way(vec3f(0.0, after * 0.2, 0.0), 1.0, vec3f(1.0)); }
fn stay(bit: Bit) -> f32 { return 2.0; }`,
    },
    {
      ...{ draw: 'sparks', count: 1 },
      shader: 'fn spark(i: u32) -> Spark { return Spark(vec3f(0.3, 0.0, 0.0), 0.02, vec3f(9.0)); }',
    },
  ],
});
const FRAME = { id: 'here', kind: 'space' } as unknown as Frame;

/** How bright each third of a picture is, looking from `lift` degrees up. `near` is 0 where lines of sight run side by side. */
const thirds = async (near: boolean, night: number) => {
  const painter = await Painter.make(device, 'rgba8unorm');
  const brush = await Brush.make(painter.tray, pens);
  const view = { in: 'here', at: [0, 0, 0], across: 1, when: WHEN, turn: 90, lift: 60 } as const;
  const seen = roomOf(view, FRAME, { turn: 0, lift: 45 }, [W, H]);
  const picture: Picture = {
    room: near ? seen : { ...seen, near: 0, deep: deepOf(0, 2) },
    now: heldNow(WHEN, 1, [0, 0, 0], 'here'),
    light: { sun: [0, 0, 1], sunlight: [1, 1, 1], sky: [0, 0, 0], exposure: 1, night },
    things: [{ brush, pose: () => ({ at: [0, 0, 0], axes: STRAIGHT, by: 1 }), state: {} }],
    shaded: { half: [1, 1], low: -1, high: 1 },
    hollow: 0.01,
  };
  const page = device.createTexture({
    ...{ size: [W, H], format: 'rgba8unorm', usage: COPY_SRC | RENDER_ATTACHMENT },
  });
  painter.paint(page.createView(), W, H, picture);
  const back = device.createBuffer({
    ...{ size: 1280 * H, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ },
  });
  const e = device.createCommandEncoder();
  e.copyTextureToBuffer({ texture: page }, { buffer: back, bytesPerRow: 1280 }, [W, H]);
  device.queue.submit([e.finish()]);
  await back.mapAsync(GPUMapMode.READ);
  const px = new Uint8Array(back.getMappedRange());
  return [0, 1, 2].map((k) => {
    let most = 0;
    for (let y = 0; y < H; y++)
      for (let x = Math.ceil((k * W) / 3); x < ((k + 1) * W) / 3; x++)
        most = Math.max(most, px[y * 1280 + x * 4]!);
    return most;
  });
};

describe.skipIf(!draws)('what is drawn over the page', () => {
  it('is there from an eye that stands somewhere', async () => {
    for (const v of await thirds(true, 1)) expect(v).toBeGreaterThan(150);
  });
  it('is there where lines of sight run side by side, as near the ground', async () => {
    for (const v of await thirds(false, 1)) expect(v).toBeGreaterThan(150);
  });
});
