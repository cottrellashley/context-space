/** Shows the great impact in a browser, and measures what it costs on a real graphics chip. */

import record from '../../../content/assets/great-impact/asset.json';
import bits from '../../../content/assets/great-impact/bits.bin?url';
import middles from '../../../content/assets/great-impact/middles.bin?url';
import skin from '../../../content/assets/great-impact/skin.bin?url';
import form from '../../../content/forms/great-impact/great-impact.ts';
import { makeRun } from './run.ts';

const find = <T extends Element>(name: string): T => document.querySelector<T>(name)!;
const canvas = find<HTMLCanvasElement>('canvas');
const says = find<HTMLOutputElement>('output');
const slide = find<HTMLInputElement>('input');
const button = find<HTMLButtonElement>('button');
const asked = new URLSearchParams(location.search);
const number = (name: string, usual: number) => Number(asked.get(name) ?? usual);

/** The hours that can be seen, and where each lies on the line: the first ones take up more of it. */
const [FIRST, LAST] = [-0.6, 15];
const onLine = (hour: number) => Math.sqrt((hour - FIRST) / (LAST - FIRST));
const hourAt = (x: number) => FIRST + (LAST - FIRST) * x * x;
const eased = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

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
  const where: { [name: string]: string } = { 'skin.bin': skin, 'bits.bin': bits, 'middles.bin': middles };
  const run = await makeRun(
    device,
    form,
    record as never,
    async (name) => {
      const answer = await fetch(where[name]!);
      if (!answer.ok) throw new Error(`${name} did not come: ${answer.status}.`);
      return answer.arrayBuffer();
    },
    format,
  );

  const view = {
    ...{ hour: number('hour', FIRST), turn: number('turn', 0), lift: number('lift', 32) },
    ...{ zoom: number('zoom', 1), pace: number('pace', 0.35) },
  };
  const draw = (seconds: number) => {
    const [w, h] = [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    view.hour += view.pace * seconds;
    if (view.hour > LAST) view.hour = FIRST;
    // the view widens as the rock flies apart
    const across = (3.6 + 3 * eased(view.hour / 1.2) + 5.4 * eased(view.hour / 6)) * view.zoom;
    // and the eye goes a little way round, so that the arm lies across it
    const turn = view.turn + 20 + 58 * eased((view.hour - 0.3) / 1.4);
    run.draw(context.getCurrentTexture().createView(), w, h, { ...view, turn, across });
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
      await new Promise((done) => setTimeout(done, 0));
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
    view.turn += e.movementX * 0.25;
    view.lift = Math.max(-89, Math.min(89, view.lift + e.movementY * 0.25));
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      view.zoom = Math.max(0.15, Math.min(8, view.zoom * Math.exp(e.deltaY * 0.0015)));
    },
    { passive: false },
  );
  let going = view.pace;
  const hold = (held: boolean) => {
    if (view.pace) going = view.pace;
    view.pace = held ? 0 : going || 0.35;
    button.textContent = held ? 'Go on' : 'Hold';
  };
  hold(!view.pace);
  button.onclick = () => hold(view.pace !== 0);
  slide.oninput = () => {
    hold(true);
    view.hour = hourAt(Number(slide.value));
  };
  const say = () => {
    const minutes = Math.round(Math.abs(view.hour) * 60);
    const [h, m] = [Math.floor(minutes / 60), minutes % 60];
    const long = h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m} min`;
    says.textContent = `${long} ${view.hour < 0 ? 'before' : 'after'} they touched`;
    if (view.pace) slide.value = String(onLine(view.hour));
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
