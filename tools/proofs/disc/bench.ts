/** Shows the disc in a browser, and measures what it costs on a real graphics chip. */
import record from '../../../content/assets/solar-birth-disc/asset.json';
import form from '../../../content/forms/dust-disc/dust-disc.ts';
import { makeRun } from './run.ts';

const canvas = document.querySelector('canvas')!;
const says = document.querySelector('p')!;
const asked = new URLSearchParams(location.search);
const number = (name: string, usual: number) => Number(asked.get(name) ?? usual);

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
  const file = async (name: string) => (await fetch(`../data/${name}`)).arrayBuffer();
  const run = await makeRun(device, form, record as never, file, format);

  const view = {
    ...{ m: number('m', 2.2), turn: number('turn', -62), lift: number('lift', 17) },
    ...{ across: number('across', 12.7), pace: number('pace', 0.28) },
  };
  let years = 0;
  const draw = (seconds: number) => {
    const [w, h] = [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    years += view.pace * seconds;
    run.draw(context.getCurrentTexture().createView(), w, h, { ...view, m: view.m + years / 1e6 });
  };
  const quantile = (a: number[], q: number) => a.toSorted((x, y) => x - y)[Math.floor((a.length - 1) * q)]!;
  /** Draws so many pictures one after another, and says how long each took on the chip, by pass and in all. */
  const measure = async (n: number, change?: (i: number) => void) => {
    const passes: { [name: string]: number[] } = {};
    const all: number[] = [];
    const wholes: number[] = [];
    for (let i = 0; i < n; i++) {
      change?.(i);
      draw(1 / 60);
      await device.queue.onSubmittedWorkDone();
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
  Object.assign(window, { bench: { view, draw, measure, run, errors } });
  canvas.onpointermove = (e) => {
    if (!e.buttons) return;
    view.turn -= e.movementX * 0.25;
    view.lift = Math.max(-89, Math.min(89, view.lift + e.movementY * 0.25));
  };
  canvas.onwheel = (e: WheelEvent) => {
    view.across = Math.max(0.3, Math.min(200, view.across * Math.exp(e.deltaY * 0.0015)));
  };
  let last = performance.now();
  const tick = (now: number) => {
    draw(Math.min(0.05, (now - last) / 1000));
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};
start().catch((e: Error) => {
  says.textContent = e.message;
});
