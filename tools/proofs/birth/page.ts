/** Shows the whole birth of the Solar System in a browser, and measures what it costs on a real graphics chip. */
import { type Moment, moment, order, SECONDS, secondsBetween, secondsLater } from '@hkp/contract';
import { Fields } from '@hkp/data';
import { LASTS, lookAt, onLine } from './line.ts';
import { SAYS } from './says.ts';
import { goneRound, makeScene } from './scene.ts';
import { assets, FRAMES, SHINES } from './things.ts';

const find = <T extends Element>(name: string): T => document.querySelector<T>(name)!;
const canvas = find<HTMLCanvasElement>('canvas');
const title = find<HTMLElement>('h1');
const [what, or] = document.querySelectorAll('main p') as unknown as [HTMLElement, HTMLElement];
const wide = find<HTMLOutputElement>('output');
const button = find<HTMLButtonElement>('button');
const slide = find<HTMLInputElement>('input');
const asked = new URLSearchParams(location.search);
const number = (name: string, usual: number) => Number(asked.get(name) ?? usual);

const FILES = import.meta.glob<string>('../../../content/assets/*/*.bin', {
  eager: true,
  query: '?url',
  import: 'default',
});
const STRUCK = moment('4519 Ma');
const said = SAYS.map(({ from, ...rest }) => ({
  ...rest,
  from: typeof from === 'string' ? moment(from) : secondsLater(STRUCK, from * 3600),
}));

const some = (n: number, one: string) => {
  const round = n < 10 ? n : Number(n.toPrecision(2));
  const whole = Math.max(1, Math.round(round));
  return `${whole.toLocaleString('en')} ${one}${whole === 1 ? '' : 's'}`;
};
/** The date in words. Near the great impact it is told from there. */
const told = (when: Moment): string => {
  const seconds = secondsBetween(STRUCK, when);
  const long = Math.abs(seconds);
  const million = (secondsBetween(when, moment('0 Ma')) / SECONDS / 1e6).toLocaleString('en', {
    maximumFractionDigits: 0,
  });
  if (long > 1.5e6 * SECONDS) return `${million} million years ago`;
  const [size, one] = (
    [
      [SECONDS, 'year'],
      [86_400, 'day'],
      [3600, 'hour'],
      [60, 'minute'],
    ] as const
  ).find(([s]) => long >= 2 * s) ?? [60, 'minute'];
  if (long < 60) return 'The great impact';
  return `${some(long / size, one)} ${seconds < 0 ? 'before' : 'after'} the great impact`;
};
const across = (metres: number): string => {
  const km = metres / 1000;
  const [n, unit] = km > 2e6 ? [km / 1e6, ' million'] : [km, ''];
  return `${Number(n.toPrecision(2)).toLocaleString('en')}${unit} km across`;
};

const start = async () => {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter)
    throw new Error('This page draws with WebGPU. Open it in a current Chrome or Edge on a computer.');
  const device = await adapter.requestDevice({
    requiredFeatures: adapter.features.has('timestamp-query') ? ['timestamp-query'] : [],
  });
  const errors: string[] = [];
  device.addEventListener('uncapturederror', (e) => errors.push(e.error.message));
  const context = canvas.getContext('webgpu')!;
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({ device, format });
  const file = async (folder: string, name: string) => {
    const answer = await fetch(FILES[`../../../content/assets/${folder}/${name}`]!);
    if (!answer.ok) throw new Error(`${name} did not come: ${answer.status}.`);
    return answer.arrayBuffer();
  };
  const fields = await Fields.open(new URL('../moon-maps', location.href).href);
  const scene = await makeScene(device, format, assets(file), FRAMES, fields, SHINES);
  let fault = '';
  for (const c of scene.coming) c.catch((e: Error) => (fault = e.message));

  const from = asked.get('date');
  const view = {
    ...{ x: from ? onLine(moment(from)) : number('at', 0), speed: 0, goes: !asked.has('hold') },
    // how far the person has turned away from the eye's own way, and how much closer or farther they are
    ...{ turn: number('turn', 0), lift: number('lift', 0), zoom: number('zoom', 1) },
  };
  let look = lookAt(scene.where, view.x, 0);
  let done = 0;
  const draw = (seconds: number) => {
    const [w, h] = [Math.round(innerWidth * devicePixelRatio), Math.round(innerHeight * devicePixelRatio)];
    if (canvas.width !== w || canvas.height !== h) [canvas.width, canvas.height] = [w, h];
    // time waits for what has not come yet
    const waits = scene.missing(look.when).length > 0;
    const full = view.goes && !waits && view.x < 1 ? 1 / LASTS : 0;
    view.speed += (full - view.speed) * (1 - Math.exp(-seconds * 4));
    if (!full && view.speed < 0.004 / LASTS) view.speed = 0;
    view.x = Math.min(1, view.x + view.speed * seconds);
    if (view.goes && view.x >= 1) {
      done += seconds;
      if (done > 8) [view.x, view.speed, done] = [0, 0, 0];
    }
    look = lookAt(scene.where, view.x, view.speed);
    const eye = goneRound(look.eye, view.turn, view.lift);
    look = { ...look, eye: { ...eye, across: eye.across * view.zoom } };
    scene.draw(context.getCurrentTexture().createView(), w, h, look);
  };

  const quantile = (a: number[], q: number) => a.toSorted((x, y) => x - y)[Math.floor((a.length - 1) * q)]!;
  /** Draws so many pictures one after another, and says how long each took on the chip and to prepare. */
  const measure = async (n: number, change?: (i: number) => void) => {
    const [wholes, before]: [number[], number[]] = [[], []];
    for (let i = 0; i < n; i++) {
      change?.(i);
      const t = performance.now();
      draw(0);
      before.push(performance.now() - t);
      await device.queue.onSubmittedWorkDone();
      await new Promise((next) => setTimeout(next, 0));
      wholes.push(scene.painter.timer.whole);
    }
    const say = (a: number[]) => [0.5, 0.95, 1].map((q) => +quantile(a, q).toFixed(2));
    return {
      ...{ size: [canvas.width, canvas.height], whole: say(wholes), before: say(before) },
      ...{ megabytes: scene.bytes() / 1e6, errors },
    };
  };
  let still = false;
  Object.assign(window, {
    bench: {
      ...{ view, draw, measure, scene, errors, look: () => look },
      hold: () => {
        still = true;
      },
    },
  });

  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove = (e) => {
    if (!e.buttons) return;
    view.turn -= e.movementX * 0.25;
    view.lift = Math.max(-120, Math.min(120, view.lift + e.movementY * 0.25));
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      view.zoom = Math.max(0.5, Math.min(30, view.zoom * Math.exp(e.deltaY * 0.0015)));
    },
    { passive: false },
  );
  button.onclick = () => {
    view.goes = !view.goes;
  };
  slide.oninput = () => {
    view.x = Number(slide.value);
    view.goes = false;
    done = 0;
  };
  const set = (e: HTMLElement, text: string) => {
    if (e.textContent !== text) e.textContent = text;
  };
  const say = () => {
    const now = said.findLast((s) => order(s.from, look.when) <= 0) ?? said[0]!;
    const missing = scene.missing(look.when)[0];
    set(title, told(look.when));
    set(what, fault || (missing ? `Loading: ${missing.record.name}` : now.what));
    set(or, missing || fault ? '' : (now.or ?? ''));
    set(wide, across(look.eye.across));
    set(button, view.goes ? 'Hold' : 'Go on');
    if (document.activeElement !== slide || view.goes) slide.value = String(view.x);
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
what.textContent = 'Loading: the disc of dust';
start().catch((e: Error) => {
  what.textContent = e.message;
});
