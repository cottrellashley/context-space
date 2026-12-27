/**
 * Draws the bench without a browser, to look at a change:
 *
 *     node apps/bench/look.ts out.png [--when=-438-06-21] [--hour 9] [--across 70] [--size 1200x750]
 *       [--near whole|sides] [--times 1] [--next=-430-01-01 --much 0.5]
 *
 * With `--near` it draws what `make.ts` has built. Without it, it draws the source. With `--times` the page is laid down in
 * plates first, each so many times, and drawn from them. With `--next` the ground of another date runs in over it.
 */
import '../../tools/chip/raw.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import type { Build, Frame } from '@hkp/contract';
import { chip } from '../../tools/chip/chip.ts';
import { pictureOf } from '../../tools/chip/picture.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    when: { type: 'string', default: '-438-06-21' },
    hour: { type: 'string', default: '9' },
    across: { type: 'string', default: '70' },
    size: { type: 'string', default: '1200x750' },
    lift: { type: 'string' },
    near: { type: 'string' },
    times: { type: 'string' },
    next: { type: 'string' },
    much: { type: 'string', default: '0.5' },
    turn: { type: 'string' },
  },
});
const root = new URL('../../', import.meta.url);
const json = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, root), 'utf8')) as T;
const frames = readdirSync(new URL('content/frames', root)).map((f) => json<Frame>(`content/frames/${f}`));
const build = json<Build>('build.json');
const angle = {
  turn: Number(values.turn ?? build.angle.turn),
  lift: Number(values.lift ?? build.angle.lift),
};

const { sounion } = await import('./src/sounion.ts');
const { Painter } = await import('@hkp/engine');
const { device, name } = await chip();
device.addEventListener('uncapturederror', (e) => {
  console.error((e as GPUUncapturedErrorEvent).error.message);
  process.exitCode = 1;
});
const painter = await Painter.make(device, 'rgba8unorm');
const t = performance.now();
const files = values.near
  ? async (name: string) => {
      const bytes = readFileSync(new URL(`.cache/bench/${values.near}/temple/${name}`, root));
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    }
  : undefined;
const scene = await sounion(painter.tray, frames, angle, files);
if (values.times) await painter.keep({ page: scene.page, plates: 64, times: Number(values.times) });
console.log(`${name}: made ready in ${Math.round(performance.now() - t)} ms`);
const size = values.size.split('x').map(Number) as [number, number];
const look = { when: values.when, hour: Number(values.hour), across: Number(values.across) };
const later = values.next !== undefined && { ...look, when: values.next };
const picture = scene.picture(look, size, {
  ground: scene.ground(scene.momentOf(look)),
  next: later ? { ground: scene.ground(scene.momentOf(later)), much: Number(values.much) } : undefined,
});
const drawn = await pictureOf(device, size, (view) => {
  for (let i = 0; i < 400; i++) {
    const { missing, rough } = painter.paint(view, ...size, picture, { most: 16, next: 0 });
    if (missing + rough === 0) return;
  }
});
await drawn.png().toFile(positionals[0] ?? 'bench.png');
console.log(`drawn by ${Math.round(performance.now() - t)} ms`, Object.fromEntries(painter.timer.last));
process.exit();
