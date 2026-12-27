/** Shows the young Moon in a browser, and measures what it costs on a real graphics chip. */
import { Fields } from '@hkp/data';
import record from '../../../content/assets/moon-blows/asset.json';
import blows from '../../../content/assets/moon-blows/blows.bin?url';
import places from '../../../content/assets/moon-blows/places.bin?url';
import rims from '../../../content/assets/moon-blows/rims.bin?url';
import form from '../../../content/forms/moon-blows/moon-blows.ts';
import { makeRun } from './run.ts';

const find = <T extends Element>(name: string): T => document.querySelector<T>(name)!;
const canvas = find<HTMLCanvasElement>('canvas');
const says = find<HTMLOutputElement>('output');
const slide = find<HTMLInputElement>('input');
const button = find<HTMLButtonElement>('button');
const asked = new URLSearchParams(location.search);
const number = (name: string, usual: number) => Number(asked.get(name) ?? usual);

/** Where on the line each date lies, in million years ago. More room is given to the time in which more happened. */
const LINE = [
  [0, 4500],
  [0.12, 4380],
  [0.48, 4180],
  [0.76, 3800],
  [1, 3050],
] as const;
const SECONDS = 80;
const between = (x: number, a: 0 | 1, b: 0 | 1) => {
  const i = Math.max(
    1,
    LINE.findIndex((p) => (a ? p[a] <= x : p[a] >= x)),
  );
  const [p, q] = [LINE[i - 1]!, LINE[i]!];
  return p[b] + ((q[b] - p[b]) * (x - p[a])) / (q[a] - p[a]);
};
const ageAt = (x: number) => between(Math.min(1, Math.max(0, x)), 0, 1);
const onLine = (age: number) => between(Math.min(4500, Math.max(3050, age)), 1, 0);

const start = async () => {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) throw new Error('This needs a browser with WebGPU, such as Chrome.');
  const device = await adapter.requestDevice({
    requiredFeatures: adapter.features.has('timestamp-query') ? ['timestamp-query'] : [],
  });
  const errors: string[] = [];
  device.addEventListener('uncapturederror', (e) => errors.push(e.error.message));
  const context = canvas.getContext('webgpu')!;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format });
  const where: { [name: string]: string } = { 'blows.bin': blows, 'rims.bin': rims, 'places.bin': places };
  const file = async (name: string) => {
    const answer = await fetch(where[name]!);
    if (!answer.ok) throw new Error(`${name} did not come: ${answer.status}.`);
    return answer.arrayBuffer();
  };
  says.textContent = 'Getting the Moon';
  const fields = await Fields.open(new URL('../moon-maps', location.href).href);
  const run = await makeRun(device, form, record as never, file, fields, format);

  const view = {
    ...{ age: number('age', 4500), turn: number('turn', 180), lift: number('lift', 5) },
    ...{ across: number('across', 2.3), pace: 0, goes: !asked.has('hold') },
  };
  let done = 0;
  const draw = (seconds: number) => {
    const [w, h] = [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const x = onLine(view.age);
    const full = view.goes && x < 1 ? (ageAt(x) - ageAt(x + 1e-3)) / 1e-3 / SECONDS : 0;
    view.pace += (full - view.pace) * (1 - Math.exp(-seconds * 3));
    if (!full && view.pace < 0.02) view.pace = 0;
    view.age = Math.max(3050, view.age - view.pace * seconds);
    if (view.goes && view.age <= 3050) {
      done += seconds;
      if (done > 6) [view.age, view.pace, done] = [4500, 0, 0];
    }
    run.draw(context.getCurrentTexture().createView(), w, h, view);
  };

  const quantile = (a: number[], q: number) => a.toSorted((x, y) => x - y)[Math.floor((a.length - 1) * q)]!;
  /** Draws so many pictures one after another, and says how long each took on the chip, by pass and in all. */
  const measure = async (n: number, change?: (i: number) => void) => {
    const passes: { [name: string]: number[] } = {};
    const all: number[] = [];
    const wholes: number[] = [];
    for (let i = 0; i < n; i++) {
      change?.(i);
      draw(0);
      await device.queue.onSubmittedWorkDone();
      await new Promise((next) => setTimeout(next, 0));
      const t = [...run.painter.timer.last];
      for (const [k, v] of t) passes[k] = [...(passes[k] ?? []), v];
      all.push(t.reduce((sum, [, v]) => sum + v, 0));
      wholes.push(run.painter.timer.whole);
    }
    const say = (a: number[]) => [0.5, 0.95, 1].map((q) => +quantile(a, q).toFixed(2));
    return {
      ...{
        size: [canvas.width, canvas.height],
        all: say(all),
        whole: say(wholes),
        megabytes: run.bytes() / 1e6,
        errors,
      },
      ...Object.fromEntries(Object.entries(passes).map(([k, v]) => [k, say(v)])),
    };
  };
  let still = false;
  Object.assign(window, {
    bench: {
      ...{ view, draw, measure, run, errors },
      hold: () => {
        still = true;
      },
    },
  });

  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => {
    if (!e.buttons) return;
    view.turn += e.movementX * 0.25 * Math.min(1, view.across / 2);
    view.lift = Math.max(-89, Math.min(89, view.lift + e.movementY * 0.25 * Math.min(1, view.across / 2)));
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      view.across = Math.max(1, Math.min(8, view.across * Math.exp(e.deltaY * 0.0015)));
    },
    { passive: false },
  );
  const label = () => {
    button.textContent = view.goes ? 'Hold' : 'Go on';
  };
  label();
  button.onclick = () => {
    view.goes = !view.goes;
    label();
  };
  slide.oninput = () => {
    view.age = ageAt(Number(slide.value));
    view.goes = false;
    label();
  };
  const { basins, plains } = record.body;
  const say = () => {
    const age = Math.round(view.age);
    // the last thing with a name that came about, for as long as one can read it
    const last = [...basins, ...plains.map((p) => ({ ...p, lava: true }))]
      .filter((b) => b.age * 1000 >= view.age && b.age * 1000 - view.age < Math.max(4, view.pace * 1.6))
      .sort((a, b) => a.age - b.age)[0];
    const name = last && ('lava' in last ? `Lava fills ${last.name}` : `${last.name} forms`);
    says.textContent = `${age.toLocaleString('en')} million years ago${name ? `. ${name}` : ''}`;
    if (document.activeElement !== slide || view.goes) slide.value = String(onLine(view.age));
  };
  let last = performance.now();
  const tick = (now: number) => {
    if (!still) draw(Math.min(0.05, (now - last) / 1000));
    say();
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
start().catch((e: Error) => {
  says.textContent = e.message;
});
