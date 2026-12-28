/** The bench page: one place, drawn in each way that the build knows, with how long each takes. */
import type { Build, Frame } from '@hkp/contract';
import { Budget, Dates, type Left, openChip, Painter, Trouble } from '@hkp/engine';
import build from '../../../build.json' with { type: 'json' };
import { dayOf, filmed, measured, type Way } from './measure.ts';
import { sounion } from './sounion.ts';
import './bench.css';

const frames = Object.values(
  import.meta.glob<Frame>('../../../content/frames/*.json', { eager: true, import: 'default' }),
);
const { angle, finest } = build as Build;

const find = <T extends Element>(name: string): T => document.querySelector<T>(name)!;
const canvas = find<HTMLCanvasElement>('canvas');
const say = find<HTMLElement>('.say');

const start = async (): Promise<void> => {
  const chip = await openChip();
  const { device, format } = chip;
  device.addEventListener('uncapturederror', (e) => {
    say.textContent = e.error.message;
    console.error(e.error.message);
  });
  const context = canvas.getContext('webgpu')!;
  const { RENDER_ATTACHMENT, COPY_DST } = GPUTextureUsage;
  context.configure({ device, format, usage: RENDER_ATTACHMENT | COPY_DST });
  const grain = Number.parseFloat(finest as string) / 100;
  const [live, keeping] = await Promise.all([
    Painter.make(device, format, { finest: grain }),
    Painter.make(device, format, { finest: grain }),
  ]);
  const open = async (near: 'whole' | 'sides') => {
    let loaded = 0;
    const scene = await sounion(live.tray, frames, angle, async (name) => {
      const answer = await fetch(`./${near}/temple/${name}`);
      if (!answer.ok) throw new Error(`${name} did not come: ${answer.status}.`);
      const bytes = await answer.arrayBuffer();
      loaded += bytes.byteLength;
      return bytes;
    });
    return { ...scene, loaded };
  };
  const [whole, sides] = await Promise.all([open('whole'), open('sides')]);
  await keeping.keep({ page: sides.page, plates: 128 });
  const anew = (name: string, scene: typeof whole): Way => ({
    ...{ name, painter: live },
    paint: (look, size, view) => live.paint(view, ...size, scene.picture(look, size)),
  });
  const [budget, dates] = [new Budget(), new Dates(sides.ground)];
  let made = 0;
  const kept: Way = {
    ...{ name: 'plates', painter: keeping },
    paint: (look, size, view, pace, clock) => {
      budget.took(keeping.timer.whole, made);
      const shown = dates.at(sides.momentOf(look), pace, clock);
      const left = keeping.paint(view, ...size, sides.picture(look, size, shown), budget.pace);
      made = left.made;
      dates.told(left, clock);
      return left;
    },
  };
  const ways = [anew('whole', whole), anew('sides', sides), kept];

  const look = { when: dayOf(-437.5), hour: 9, across: 44, east: 0, north: 0 };
  let way = ways[2]!;
  let size: [number, number] = [0, 0];
  let dirty = true;

  const resize = (): void => {
    const by = Math.min(devicePixelRatio, 2);
    size = [Math.round(canvas.clientWidth * by), Math.round(canvas.clientHeight * by)];
    [canvas.width, canvas.height] = size;
    dirty = true;
  };
  new ResizeObserver(resize).observe(canvas);
  resize();

  const [year, hour] = [find<HTMLInputElement>('[name=year]'), find<HTMLInputElement>('[name=hour]')];
  const play = find<HTMLInputElement>('[name=play]');
  /** How many years go by in a second: few while it is built, and many while it stands. */
  const paceAt = (y: number): number => (y < -439 ? 1 : y < -420 ? 6 : 90);
  play.addEventListener('change', () => {
    if (play.checked && Number(year.value) > Number(year.max) - 1) year.value = year.min;
    dirty = true;
  });
  const told = find<HTMLElement>('.when');
  const read = (): void => {
    const y = Math.floor(Number(year.value));
    look.when = dayOf(Number(year.value));
    look.hour = Number(hour.value);
    const h = Math.floor(look.hour);
    const minutes = String(Math.round((look.hour - h) * 60)).padStart(2, '0');
    told.textContent = `${y > 0 ? y : `${1 - y} BC`}, ${h}:${minutes}`;
    dirty = true;
  };
  for (const input of [year, hour]) input.addEventListener('input', read);
  for (const input of document.querySelectorAll<HTMLInputElement>('[name=near]')) {
    input.addEventListener('change', () => {
      way = ways.find((w) => w.name === input.value) ?? way;
      dirty = true;
    });
  }
  read();

  // metres on the ground for each pixel of the page, to the right and up
  const per = (): readonly [number, number] => {
    const one = look.across / Math.min(canvas.clientWidth, canvas.clientHeight);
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

  const mb = (bytes: number): string => `${(bytes / 1e6).toFixed(0)} MB`;
  const report = ({ missing, rough }: Left): void => {
    const { painter } = way;
    const passes = [...painter.timer.last].map(([name, ms]) => `${name} ${ms.toFixed(2)} ms`);
    const plates = painter.plates ? `, and the plates ${mb(painter.plates.bytes)}` : '';
    say.textContent = [
      `${chip.name}, ${size[0]} by ${size[1]} dots.`,
      `The things take ${mb((way.name === 'whole' ? whole : sides).bytes)}, the picture ${mb(painter.bytes)}${plates}.`,
      ...(passes.length ? [`${passes.join(', ')}, all in ${painter.timer.whole.toFixed(2)} ms.`] : []),
      ...(missing ? [`${missing} plates are missing.`] : []),
      ...(rough ? [`${rough} are getting cleaner.`] : []),
    ].join(' ');
  };

  let [busy, rest, last] = [false, 0, 0];
  const loop = (now: number): void => {
    requestAnimationFrame(loop);
    if (busy) return;
    const passed = Math.min(now - last, 100) / 1000;
    last = now;
    const pace = play.checked ? paceAt(Number(year.value)) : 0;
    if (pace) {
      year.value = String(Number(year.value) + pace * passed);
      if (Number(year.value) >= Number(year.max)) play.checked = false;
      read();
    }
    // for a while after the last change it goes on, and makes what may be seen next
    rest = dirty ? 0 : rest + 1;
    if (rest > 120) return;
    dirty = false;
    const left = way.paint(look, size, context.getCurrentTexture().createView(), pace, now / 1000);
    if (left.missing + left.soon + left.rough || dates.busy) dirty = true;
    report(left);
  };
  requestAnimationFrame(loop);

  /** Makes the same runs in every way, and tells how long each picture took, in thousandths of a second. */
  const measure = async (sizes: readonly (readonly [number, number])[], names = ['sides', 'plates']) => {
    busy = true;
    const out: object[] = [];
    const chosen = ways.filter((w) => names.includes(w.name));
    const from = { ...look, when: dayOf(-437.5), hour: 9, across: 44, east: 0, north: 0 };
    for (const s of sizes) out.push(...(await measured(device, format, chosen, from, s)));
    busy = false;
    dirty = true;
    return { chip: chip.name, loaded: { whole: whole.loaded, sides: sides.loaded }, out };
  };
  /** Shows a run as a sheet of small pictures instead of the view. */
  const film = async (what: Parameters<typeof filmed>[4], across = 44) => {
    busy = true;
    const from = { ...look, when: dayOf(-437.5), hour: 9, across, east: 0, north: 0 };
    await filmed(device, context.getCurrentTexture(), way, from, what);
  };
  Object.assign(window, { measure, film });
};

start().catch((error: Error) => {
  say.textContent = error instanceof Trouble ? error.message : `Something went wrong. ${error.message}`;
  console.error(error);
});
