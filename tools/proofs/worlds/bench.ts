/** Shows the small worlds in a browser, and measures what they cost on a real graphics chip. */

import record from '../../../content/assets/small-worlds/asset.json';
import meets from '../../../content/assets/small-worlds/meets.bin?url';
import orbits from '../../../content/assets/small-worlds/orbits.bin?url';
import form from '../../../content/forms/small-worlds/small-worlds.ts';
import { makeRun } from './run.ts';

const find = <T extends Element>(name: string): T => document.querySelector<T>(name)!;
const canvas = find<HTMLCanvasElement>('canvas');
const says = find<HTMLOutputElement>('output');
const slide = find<HTMLInputElement>('input');
const [button, slowly] = document.querySelectorAll('button') as unknown as [
  HTMLButtonElement,
  HTMLButtonElement,
];
const asked = new URLSearchParams(location.search);
const number = (name: string, usual: number) => Number(asked.get(name) ?? usual);

/**
 * Years before the great impact at which it begins. More happened early on, so the line and the pace give more room to it:
 * both count in shares of the time that has gone by since a little before the beginning.
 */
const FIRST = record.body.before[0]!;
const HEAD = 4e4;
const SPAN = Math.log((FIRST + HEAD) / HEAD);
const onLine = (before: number) => Math.log((FIRST - before + HEAD) / HEAD) / SPAN;
const beforeAt = (x: number) => Math.min(FIRST, Math.max(0, FIRST + HEAD - HEAD * Math.exp(x * SPAN)));
/** Years that go by in a second: at first a few thousand, later a few million, and slower and slower towards the end. */
const running = (before: number) =>
  Math.min(((FIRST - before + HEAD) * SPAN) / 55, Math.max(0.12, before * 1.4));
const SLOW = 0.22;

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
  const where: { [name: string]: string } = { 'orbits.bin': orbits, 'meets.bin': meets };
  const files = new Map<string, Promise<ArrayBuffer>>();
  const file = (name: string) => {
    const come = async () => {
      const answer = await fetch(where[name]!);
      if (!answer.ok) throw new Error(`${name} did not come: ${answer.status}.`);
      return answer.arrayBuffer();
    };
    files.set(name, files.get(name) ?? come());
    return files.get(name)!;
  };
  const run = await makeRun(device, form, record as never, file, format);
  const met = new Float32Array(await file('meets.bin')).filter((_, i) => i % 12 === 10);

  const view = {
    ...{ before: number('before', FIRST), turn: number('turn', 20), lift: number('lift', 38) },
    ...{ zoom: number('zoom', 1), pace: 0 },
    /** Whether time goes by, and whether it goes by slowly enough to follow a world. */
    ...{ goes: !asked.has('hold'), slow: asked.has('slow') },
  };
  let done = 0;
  const draw = (seconds: number) => {
    const [w, h] = [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    const full = view.slow ? SLOW : running(view.before);
    // the pace changes by shares, so that one can see the years draw apart
    const quick = 1 - Math.exp(-seconds * (view.pace > full ? 5 : 3.5));
    const [from, to] = [Math.max(view.pace, 0.02), view.goes ? full : 0.02];
    view.pace = from * (to / from) ** quick;
    if (!view.goes && view.pace < 0.03) view.pace = 0;
    view.before -= view.pace * seconds;
    if (view.before <= 0) {
      view.before = 0;
      done += seconds;
      if (done > 4) [view.before, view.pace, done] = [FIRST, 0, 0];
    }
    run.draw(context.getCurrentTexture().createView(), w, h, { ...view, across: 3.7 * view.zoom });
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
      ...{ view, draw, measure, run, errors, FIRST },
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
      view.zoom = Math.max(0.15, Math.min(3, view.zoom * Math.exp(e.deltaY * 0.0015)));
    },
    { passive: false },
  );
  const label = () => {
    button.textContent = view.goes ? 'Hold' : 'Go on';
    slowly.textContent = view.slow ? 'Faster' : 'Year by year';
  };
  label();
  button.onclick = () => {
    view.goes = !view.goes;
    label();
  };
  slowly.onclick = () => {
    view.slow = !view.slow;
    view.goes = true;
    label();
  };
  slide.oninput = () => {
    view.before = beforeAt(Number(slide.value));
    view.goes = false;
    label();
  };
  const say = () => {
    const left = record.body.worlds - met.filter((m) => m >= view.before).length;
    const long = view.before;
    const date =
      long > 2e5
        ? `${(4519 + long / 1e6).toFixed(1).replace(/^4/, '4,')} million years ago`
        : long >= 1.5
          ? `${Math.round(long).toLocaleString('en')} years before the great impact`
          : `${Math.round(long * 365)} days before the great impact`;
    says.textContent = `${date}. ${left} worlds`;
    if (document.activeElement !== slide || view.goes) slide.value = String(onLine(view.before));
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
