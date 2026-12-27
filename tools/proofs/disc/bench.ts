/** Shows the disc in a browser, and measures what it costs on a real graphics chip. */
import record from '../../../content/assets/solar-birth-disc/record.json';
import form from '../../../content/forms/dust-disc/dust-disc.ts';
import { after, makeRun, starAt } from './run.ts';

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
  const run = await makeRun(device, form, record as never, file, format, number('share', 0.25));

  const view = { m: number('m', 2.2), az: number('az', 118), el: number('el', 17), d: number('d', 15) };
  /** Years that go by in a second. */
  let pace = number('pace', 0.28);
  let years = 0;
  const draw = (seconds: number) => {
    const [w, h] = [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)];
    if (canvas.width !== w || canvas.height !== h || !run.seen()) {
      [canvas.width, canvas.height] = [w, h];
      run.resize(w, h);
    }
    years += pace * seconds;
    const when = after(view.m + years / 1e6);
    const [a, b] = [(view.az * Math.PI) / 180, (view.el * Math.PI) / 180];
    const eye = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)].map((x) => x * view.d);
    const e = run.frame(
      context.getCurrentTexture(),
      when,
      { eye, target: [0, 0, 0], fov: 48 },
      starAt(when),
      pace,
    );
    device.queue.submit([e.finish()]);
  };
  const quantile = (a: number[], q: number) => a.toSorted((x, y) => x - y)[Math.floor((a.length - 1) * q)]!;
  /** Draws so many pictures one after another, and says how long each took on the chip, by pass and in all. */
  const measure = async (n: number, change?: (i: number) => void) => {
    const passes: { [name: string]: number[] } = {};
    const all: number[] = [];
    for (let i = 0; i < n; i++) {
      change?.(i);
      draw(1 / 60);
      await device.queue.onSubmittedWorkDone();
      const t = await run.spent();
      for (const [k, v] of Object.entries(t)) passes[k] = [...(passes[k] ?? []), v];
      all.push(Object.values(t).reduce((x, y) => x + y, 0));
    }
    const say = (a: number[]) => [0.5, 0.95, 1].map((q) => +quantile(a, q).toFixed(2));
    return {
      ...{ size: [canvas.width, canvas.height], all: say(all), counts: await run.counts(), errors },
      ...Object.fromEntries(Object.entries(passes).map(([k, v]) => [k, say(v)])),
    };
  };
  Object.assign(window, {
    bench: {
      view,
      draw,
      measure,
      run,
      errors,
      set pace(x: number) {
        pace = x;
      },
      get years() {
        return years;
      },
    },
  });
  canvas.onpointermove = (e) => {
    if (!e.buttons) return;
    view.az -= e.movementX * 0.25;
    view.el = Math.max(-89, Math.min(89, view.el + e.movementY * 0.25));
  };
  canvas.onwheel = (e: WheelEvent) => {
    view.d = Math.max(0.3, Math.min(200, view.d * Math.exp(e.deltaY * 0.0015)));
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
