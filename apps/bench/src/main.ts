/** The bench page: one place, drawn in each way that the build knows, with how long each takes. */
import type { Build, Frame } from '@hkp/contract';
import { type Lays, openChip, Painter, type Picture, Trouble } from '@hkp/engine';
import build from '../../../build.json' with { type: 'json' };
import { kept, onlyShade } from './kept.ts';
import { type Look, sounion } from './sounion.ts';
import './bench.css';

const frames = Object.values(
  import.meta.glob<Frame>('../../../content/frames/*.json', { eager: true, import: 'default' }),
);
const { angle, finest } = build as Build;

type Near = 'whole' | 'sides' | 'pictures';
const find = <T extends Element>(name: string): T => document.querySelector<T>(name)!;
const canvas = find<HTMLCanvasElement>('canvas');
const say = find<HTMLElement>('.say');

const mean = (all: readonly number[]): number => all.reduce((sum, v) => sum + v, 0) / Math.max(all.length, 1);
const middle = (all: readonly number[]): number => all.toSorted((a, b) => a - b)[all.length >> 1] ?? 0;
/** Lets the page breathe. It does not wait for the screen, because a browser holds that back while nobody looks. */
const next = (): Promise<void> => {
  const { port1, port2 } = new MessageChannel();
  return new Promise((done) => {
    port1.onmessage = () => done();
    port2.postMessage(0);
  });
};

const start = async (): Promise<void> => {
  const chip = await openChip();
  const { device, format } = chip;
  device.addEventListener('uncapturederror', (e) => {
    say.textContent = e.error.message;
    console.error(e.error.message);
  });
  const context = canvas.getContext('webgpu')!;
  context.configure({ device, format });
  const painter = await Painter.make(device, format, Number.parseFloat(finest as string) / 100);

  const open = async (near: 'whole' | 'sides') => {
    let loaded = 0;
    const began = performance.now();
    const scene = await sounion(painter.tray, frames, angle, async (name) => {
      const answer = await fetch(`./${near}/temple/${name}`);
      if (!answer.ok) throw new Error(`${name} did not come: ${answer.status}.`);
      const bytes = await answer.arrayBuffer();
      loaded += bytes.byteLength;
      return bytes;
    });
    return { ...scene, loaded, took: performance.now() - began };
  };
  const [whole, sides] = [await open('whole'), await open('sides')];

  const look = { when: '-438-06-21', hour: 9, across: 44, east: 0, north: 0 };
  let near: Near = 'sides';
  let size: [number, number] = [0, 0];
  let dirty = true;

  /** The picture as it was last laid down, for drawing from pictures. */
  let held: { readonly key: string; readonly from: Lays & { readonly bytes: number } } | undefined;
  const paint = (l: Look, how: Near, [w, h]: readonly [number, number], view: GPUTextureView): void => {
    const picture = (how === 'whole' ? whole : sides).picture(l, [w, h]);
    if (how !== 'pictures') {
      painter.paint(view, w, h, picture);
      return;
    }
    // the hour is left out, because light and shadow come after
    const { hour: _, ...rest } = l;
    const key = JSON.stringify([rest, w, h]);
    if (held?.key !== key) {
      painter.paint(view, w, h, picture);
      held = { key, from: kept(painter.tray, painter.laid, picture.things[0]!.brush) };
    }
    const things: Picture['things'] = [
      ...picture.things.map((t) => ({ ...t, brush: onlyShade(t.brush) })),
      { ...picture.things[0]!, brush: held.from },
    ];
    painter.paint(view, w, h, { ...picture, things });
  };

  const resize = (): void => {
    const by = Math.min(devicePixelRatio, 2);
    size = [Math.round(canvas.clientWidth * by), Math.round(canvas.clientHeight * by)];
    [canvas.width, canvas.height] = size;
    dirty = true;
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const [year, hour] = [find<HTMLInputElement>('[name=year]'), find<HTMLInputElement>('[name=hour]')];
  const told = find<HTMLElement>('.when');
  const read = (): void => {
    const y = Number(year.value);
    const whole = Math.floor(y);
    const month = Math.floor((y - whole) * 12) + 1;
    look.when = `${whole}-${String(month).padStart(2, '0')}-21`;
    look.hour = Number(hour.value);
    const h = Math.floor(look.hour);
    told.textContent = `${whole > 0 ? whole : `${1 - whole} BC`}, ${h}:${String(Math.round((look.hour - h) * 60)).padStart(2, '0')}`;
    dirty = true;
  };
  for (const input of [year, hour]) input.addEventListener('input', read);
  for (const input of document.querySelectorAll<HTMLInputElement>('[name=near]')) {
    input.addEventListener('change', () => {
      near = input.value as Near;
      dirty = true;
    });
  }
  read();

  // metres on the ground for each pixel of the page, to the right and up
  const per = (): readonly [number, number] => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const one = look.across / Math.min(w, h);
    return [one, one / Math.sin((angle.lift * Math.PI) / 180)];
  };
  canvas.addEventListener('pointerdown', (e) => canvas.setPointerCapture(e.pointerId));
  canvas.addEventListener('pointermove', (e) => {
    if (!e.buttons) return;
    const [x, y] = per();
    look.east -= e.movementX * x;
    look.north += e.movementY * y;
    dirty = true;
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const [x, y] = [e.offsetX - canvas.clientWidth / 2, e.offsetY - canvas.clientHeight / 2];
      const [a, b] = per();
      look.across = Math.min(400, Math.max(3, look.across * Math.exp(e.deltaY * 0.0015)));
      const [c, d] = per();
      look.east += x * (a - c);
      look.north -= y * (b - d);
      dirty = true;
    },
    { passive: false },
  );

  const mb = (bytes: number): string => (bytes / 1e6).toFixed(1);
  const report = (): void => {
    const passes = [...painter.timer.last].map(([name, ms]) => `${name} ${ms.toFixed(2)} ms`);
    const from = near === 'whole' ? whole : sides;
    const extra = near === 'pictures' ? (held?.from.bytes ?? 0) : 0;
    say.textContent = [
      `${chip.name}, ${size[0]} by ${size[1]} dots.`,
      `The things take ${mb(from.bytes + extra)} MB, and the picture ${mb(painter.bytes)} MB.`,
      ...(passes.length ? [`${passes.join(', ')}.`] : []),
    ].join(' ');
  };

  let busy = false;
  const loop = (): void => {
    requestAnimationFrame(loop);
    if (busy) return;
    if (dirty) {
      dirty = false;
      paint(look, near, size, context.getCurrentTexture().createView());
    }
    report();
  };
  loop();

  /** Draws the same run of pictures in every way and tells how long each took, in thousandths of a second. */
  const measure = async (sizes: readonly (readonly [number, number])[], pictures = 60) => {
    busy = true;
    const out: object[] = [];
    for (const [w, h] of sizes) {
      const target = device.createTexture({
        ...{ size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT },
      });
      for (const across of [12, 44, 150]) {
        for (const how of ['whole', 'sides', 'pictures'] as const) {
          const passes = new Map<string, number[]>();
          const cpu: number[] = [];
          for (let i = 0; i < pictures; i++) {
            const began = performance.now();
            paint({ ...look, across, hour: 8 + i / 20 }, how, [w, h], target.createView());
            cpu.push(performance.now() - began);
            await device.queue.onSubmittedWorkDone();
            await next();
            if (i < 10) continue;
            for (const [name, ms] of painter.timer.last) passes.set(name, [...(passes.get(name) ?? []), ms]);
          }
          const each = Object.fromEntries(
            [...passes].map(([name, all]) => [name, Number(middle(all).toFixed(3))]),
          );
          const all = Object.values(each).reduce((sum, v) => sum + v, 0);
          out.push({
            size: `${w}x${h}`,
            across,
            how,
            all: Number(all.toFixed(2)),
            ...each,
            cpu: Number(mean(cpu).toFixed(2)),
          });
        }
      }
      target.destroy();
    }
    busy = false;
    dirty = true;
    return { chip: chip.name, loaded: { whole: whole.loaded, sides: sides.loaded }, out };
  };
  Object.assign(window, { measure });
};

start().catch((error: Error) => {
  say.textContent = error instanceof Trouble ? error.message : `Something went wrong. ${error.message}`;
  console.error(error);
});
