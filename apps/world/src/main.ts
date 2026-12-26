import '@hkp/look/tokens.css';
import '@hkp/look/faces.css';
import './style.css';
import { type Plates, platesFrom, type Thing, things } from '@hkp/assets/solid';
import { Clock, clamp, ease, mix, sayAgo, type Tempo, tempo } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import {
  aboutX,
  aboutY,
  after,
  type Bend,
  depthFor,
  Engraver,
  type Flow,
  type Lay,
  laid,
  type Spring,
  STILL,
  type Surface,
  stretch,
} from '@hkp/solid';
import { at, type Story, stories } from './stories.ts';

const $ = <T extends HTMLElement>(q: string): T => document.querySelector<T>(q)!;
const canvas = $<HTMLCanvasElement>('#space');
platesFrom(async () => (await import('@hkp/assets/plates')).default as unknown as Plates);
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ask = new URLSearchParams(location.search);

// ------------------------------------------------------------------------------------------------ paper and blackboard
type Colour = readonly [number, number, number];
const hex = (s: string): Colour =>
  [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16) / 255) as unknown as Colour;
function surfaceOf(dark: boolean): Surface {
  const t = tokens[dark ? 'board' : 'paper'];
  const c = (k: keyof typeof t): Colour => hex(t[k]);
  return {
    dark,
    washes: {
      paper: c('paper'),
      matter: c('th-matter'),
      sea: c('th-sea'),
      warm: c('th-warm'),
      life: c('th-life'),
      mind: c('th-mind'),
      maths: c('th-maths'),
      ochre: c('th-ochre'),
      hot: hex(dark ? '#d9713a' : '#e07b3a'),
      ice: hex(dark ? '#dfe7e6' : '#ffffff'),
      ink: c('ink'),
    },
    lines: { ink: c('ink'), mind: c('sx-mind-line'), maths: c('sx-math-line'), ochre: c('th-ochre-line') },
    phases: dark
      ? [hex('#86a9c4'), hex('#a9c592'), hex('#b9a5dc'), hex('#7cc4c0')]
      : [hex('#4f7ea6'), hex('#5f8340'), hex('#7b62ab'), hex('#2b7f7c')],
  };
}
let dark = matchMedia('(prefers-color-scheme: dark)').matches;
const kept = localStorage.getItem('ts.surface.v1') ?? '';
if (/board/.test(kept)) dark = true;
else if (/paper/.test(kept)) dark = false;
const wear = (): void => {
  document.documentElement.dataset.surface = dark ? 'board' : 'paper';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
};
wear();
const found = Engraver.on(canvas, surfaceOf(dark));
if (!found) document.body.textContent = 'This page needs WebGL2, which this browser does not have.';
const engraver = found!;

// ------------------------------------------------------------------------------------------------------------- the page
let W = 1;
let H = 1;
let phone = false;
/** What the space is laid on. It is larger than the page, so that its edge is never seen. */
let box: Lay['box'] = [0, 0, 1, 1];
/** Where things may stand. */
let inner: Lay['box'] = [0, 0, 1, 1];
let centre: readonly [number, number] = [0, 0];
let base = 60;
let room = 300;
/** Where on the scale from side to side a size stands: powers of ten of metres, and how far across. */
const ACROSS = [
  [-15, 0.03],
  [-10, 0.1],
  [-8, 0.2],
  [-5, 0.33],
  [-1, 0.52],
  [0.2, 0.61],
  [1.2, 0.7],
  [4.2, 0.8],
  [7.1, 0.885],
  [12.6, 0.9],
  [21, 0.965],
] as const;
const across = (scale: number): number => {
  const i = Math.max(
    1,
    ACROSS.findIndex(([s]) => s >= scale),
  );
  const [[a, b], [c, d]] = [ACROSS[i - 1]!, ACROSS[i]!];
  return mix(b, d, (scale - a) / (c - a));
};
interface Body {
  readonly thing: Thing;
  home: readonly [number, number];
  /** How far it is from where the space has it, and how fast that changes. It is pushed by its neighbours and springs back. */
  off: [number, number];
  speed: [number, number];
  x: number;
  y: number;
  px: number;
  /** How much of the reader's attention it has. */
  held: number;
  presence: number;
  turn: number;
  spin: number;
  sway: number;
  swing: number;
  since: number;
  readonly name: HTMLSpanElement;
  /** Half the width of its name, which has to stay on the page too. */
  half: number;
}
const names = $('#names');
const label = (text: string, kind: string): HTMLSpanElement => {
  const s = document.createElement('span');
  s.textContent = text;
  s.className = kind;
  names.append(s);
  return s;
};
const bodies: readonly Body[] = things.map((thing) => ({
  thing,
  home: [0, 0],
  off: [0, 0],
  speed: [0, 0],
  x: 0,
  y: 0,
  px: 0,
  held: 0,
  presence: 0,
  turn: 0,
  spin: 0,
  sway: 0,
  swing: 0,
  since: 99,
  name: label(thing.name, `p${thing.phase}`),
  half: 0,
}));
const bodyOf = (id: string): Body => bodies.find((b) => b.thing.id === id)!;
const marks = [
  ...(
    [
      ['atom', -10],
      ['cell', -5],
      ['hand', -1],
      ['person', 0.3],
      ['city', 4.2],
      ['galaxy', 21],
    ] as const
  ).map(([text, s]) => ({ x: across(s), y: 1, el: label(text, 'axis') })),
  ...(
    [
      ['matter', 0.1],
      ['life', 0.36],
      ['minds', 0.66],
      ['culture', 0.86],
    ] as const
  ).map(([text, c]) => ({ x: 0, y: 1 - c, el: label(text, 'axis') })),
];

function resize(): void {
  W = innerWidth;
  H = innerHeight;
  phone = W < 721;
  const top = phone ? 92 : 12;
  const low = phone ? 208 : 66;
  inner = [phone ? 6 : 14, top, W - (phone ? 12 : 28), H - top - low];
  box = [-W * 0.12, -H * 0.14, W * 1.24, H * 1.28];
  centre = phone ? [W * 0.5, top + (H - top - low) * 0.5] : [W * 0.53, 12 + (H - 78) * 0.52];
  base = clamp(Math.sqrt(inner[2] * inner[3]) * (phone ? 0.125 : 0.098), 38, 120);
  room = Math.min(inner[2] * (phone ? 0.68 : 0.5), inner[3] * (phone ? 0.6 : 0.66));
  const inset = phone ? 0.06 : 0.055;
  for (const b of bodies) {
    const { scale, complexity } = b.thing;
    // an idea has no size, so it has a region of its own at the top, away from the things
    const u = scale === null ? (phone ? 0.16 : 0.3) : across(scale);
    b.home = [
      inner[0] + inner[2] * mix(inset, 1 - inset, u),
      inner[1] + inner[3] * mix(inset + 0.02, 1 - inset - 0.02, 1 - (complexity - 0.05) / 0.86),
    ];
  }
  for (const b of bodies) b.half = b.name.offsetWidth / 2;
  for (const f of flows) engraver.forget(f.flow.key);
  flows.length = 0;
  drawn = '';
}

// ------------------------------------------------------------------------------------------------------------ the field
const flows: { flow: Flow; k: number }[] = [];
let drawn = '';
let made = 0;
const worker = new Worker(new URL('./flow-worker.ts', import.meta.url), { type: 'module' });
worker.addEventListener('message', (e: MessageEvent<Flow>) => {
  // the page may have changed its size in the meantime
  if (e.data.key.startsWith(`${W}x${H}:`)) flows.push({ flow: e.data, k: flows.length ? 0 : 1 });
});
function field(dt: number): void {
  const here = bodies.filter((b) => b.presence > 0.35);
  const key = `${W}x${H}:${here.map((b) => b.thing.id).join()}`;
  if (key !== drawn && performance.now() - made > 160) {
    drawn = key;
    made = performance.now();
    const links: [number, number, number, number][] = [];
    const roots = (id: string): Body[] => {
      const b = bodyOf(id);
      return here.includes(b) ? [b] : b.thing.out.flatMap(roots);
    };
    for (const b of here)
      for (const p of new Set(b.thing.out.flatMap(roots))) links.push([...p.home, ...b.home]);
    const springs: Spring[] = here.map((b) => ({
      at: b.home,
      r: base * 0.5,
      phase: b.thing.phase,
      ...(b.thing.pull ? { pull: b.thing.pull } : {}),
      ...(b.thing.turn ? { turn: b.thing.turn } : {}),
    }));
    // physics stands on a part of mathematics, which has no date
    for (let i = 0; i < 6; i++)
      springs.push({
        at: [inner[0] + (inner[2] * (i + 0.5)) / 6, inner[1] + inner[3] + 40],
        r: 0,
        phase: 3,
        weight: 0.4,
      });
    worker.postMessage({ key, box, links, springs, near: phone ? 8 : 10.5, far: phone ? 17 : 24 });
  }
  flows.forEach((f, i) => {
    f.k = clamp(f.k + (i === flows.length - 1 ? dt : -dt) / 0.9);
  });
  while (flows.length > 1 && flows[0]!.k <= 0) engraver.forget(flows.shift()!.flow.key);
}

// -------------------------------------------------------------------------------------------------- what is followed now
const outer = tempo([
  0, 6e3, 3e5, 6.6e7, 1.5e8, 3.8e8, 5.4e8, 1.7e9, 3.8e9, 4.5e9, 4.568e9, 13.4e9, 13.7996e9, 13.8e9,
]);
const tempos = new Map<string, Tempo>(stories.map((s) => [s.id, tempo(s.stops)]));
const clock = new Clock({ tempo: outer, ago: Number(ask.get('ago') ?? 0) });
let story: Story | undefined = stories.find((s) => s.id === (ask.get('story') ?? 'civilisation'));
/** One thing that was chosen by itself. */
let alone: string | undefined;
let subject: Body | undefined;
const focus: {
  at: [number, number];
  from: [number, number];
  depth: number;
  was: number;
  u: number;
  seconds: number;
} = { at: [0, 0], from: [0, 0], depth: 0, was: 0, u: 1, seconds: 1.6 };

const lean = (): void => clock.lean(story ? [[tempos.get(story.id)!, 1]] : []);
function follow(next: Story | undefined, thing?: string): void {
  story = next;
  alone = thing;
  lean();
  if (clock.playing) clock.play(clock.ago < 1 ? 0 : -0.3);
  tell();
}
function choose(): void {
  const id = alone ?? (story ? at(story, clock.ago).subject : undefined);
  const next = id ? bodyOf(id) : undefined;
  if (next === subject) return;
  // the reader goes through the space from the one to the other, and comes up a little on the way
  focus.from = [...focus.at];
  focus.was = focus.depth;
  const far = next ? Math.hypot(next.home[0] - focus.at[0], next.home[1] - focus.at[1]) : 0;
  focus.seconds = still.matches ? 0.01 : 1.35 + 0.7 * clamp(far / Math.hypot(W, H));
  focus.u = 0;
  subject = next;
}
const lay = (): Lay => ({
  box,
  focus: focus.at,
  centre: mixed(focus.at, centre, clamp(focus.depth / 1.5)),
  depth: focus.depth,
});
const mixed = (a: readonly [number, number], b: readonly [number, number], u: number): [number, number] => [
  mix(a[0], b[0], ease(u)),
  mix(a[1], b[1], ease(u)),
];

// ----------------------------------------------------------------------------------------------------------- the reader
const mouse = { x: 0, y: 0, k: 0, on: false };
const tilt: [number, number] = [0, 0];
const strikes: { x: number; y: number; t: number }[] = [];
let grip:
  | {
      id: number;
      x: number;
      y: number;
      sx: number;
      sy: number;
      way: 'time' | 'turn' | undefined;
      at: number;
      v: number;
      body: Body | undefined;
    }
  | undefined;
const under = (x: number, y: number): Body | undefined =>
  [...bodies]
    .filter((b) => b.presence > 0.05 && Math.hypot(b.x - x, b.y - y) < Math.max(24, b.px * 0.56))
    .sort((a, b) => Math.hypot(a.x - x, a.y - y) / a.px - Math.hypot(b.x - x, b.y - y) / b.px)[0];
const PER = 1 / 330;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  clock.stop();
  grip = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    sx: e.clientX,
    sy: e.clientY,
    way: undefined,
    at: e.timeStamp,
    v: 0,
    body: under(e.clientX, e.clientY),
  };
});
canvas.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  mouse.on = e.pointerType === 'mouse';
  if (!grip) canvas.style.cursor = under(e.clientX, e.clientY) ? 'pointer' : 'grab';
  if (!grip || grip.id !== e.pointerId) return;
  const [dx, dy] = [e.clientX - grip.x, e.clientY - grip.y];
  if (!grip.way && Math.hypot(e.clientX - grip.sx, e.clientY - grip.sy) > 7)
    grip.way = Math.abs(e.clientX - grip.sx) > Math.abs(e.clientY - grip.sy) ? 'turn' : 'time';
  const dt = Math.max(1, e.timeStamp - grip.at) / 1000;
  if (grip.way === 'time') {
    clock.step(dy * PER);
    grip.v = mix(grip.v, (dy * PER) / dt, 0.4);
  }
  if (grip.way === 'turn') {
    const b = grip.body ?? subject;
    if (b) {
      b.turn += dx * 0.009;
      b.spin = mix(b.spin, (dx * 0.009) / dt, 0.4);
    }
  }
  grip.x = e.clientX;
  grip.y = e.clientY;
  grip.at = e.timeStamp;
});
const drop = (e: PointerEvent): void => {
  if (!grip || grip.id !== e.pointerId) return;
  const g = grip;
  grip = undefined;
  if (g.way === 'time' && e.timeStamp - g.at < 90) clock.glide(clamp(g.v, -6, 6));
  if (g.way || e.type === 'pointercancel') return;
  const b = g.body;
  if (!b) return;
  if (b === subject) {
    b.since = 0;
    b.swing += 7;
    strikes.push({ x: b.x, y: b.y, t: 0 });
    if (strikes.length > 3) strikes.shift();
  } else
    follow(
      stories.find(
        (s) => at(s, clock.ago).subject === b.thing.id && s.track.at(-1)!.subject === b.thing.id,
      ) ?? undefined,
      b.thing.id,
    );
};
canvas.addEventListener('pointerup', drop);
canvas.addEventListener('pointercancel', drop);
canvas.addEventListener('pointerleave', () => {
  mouse.on = false;
});
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    clock.step((e.deltaMode ? e.deltaY * 18 : e.deltaY) * 0.0016);
  },
  { passive: false },
);
addEventListener('keydown', (e) => {
  const d = { ArrowLeft: 0.12, ArrowDown: 0.12, ArrowRight: -0.12, ArrowUp: -0.12 }[e.key];
  if (d) {
    clock.step(d);
    e.preventDefault();
  }
});

// -------------------------------------------------------------------------------------------------------------- the words
const list = $('#stories');
const everything: Pick<Story, 'id' | 'name'> = { id: 'all', name: 'Everything' };
for (const s of [everything, ...stories]) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = s.name;
  b.dataset.id = s.id;
  b.addEventListener('click', () => follow(stories.find((x) => x.id === s.id)));
  list.append(b);
}
const timeline = $('#line');
const AGES = [
  ['the first atoms', 13.7996e9],
  ['the Sun', 4.568e9],
  ['cells', 3.8e9],
  ['animals', 5.4e8],
  ['people', 3e5],
  ['cities', 6000],
  ['today', 0],
] as const;
const knob = document.createElement('u');
timeline.append(knob);
const ticks = AGES.map(([text, ago]) => {
  const [i, em] = [document.createElement('i'), document.createElement('em')];
  em.textContent = text;
  timeline.append(i, em);
  return { ago, i, em };
});
const along = (ago: number): number => 1 - clock.pace.stepAt(ago) / clock.pace.stepAt(clock.pace.last);
const scrub = (e: PointerEvent): void => {
  const r = timeline.getBoundingClientRect();
  clock.set(
    clock.pace.agoAt((1 - clamp((e.clientX - r.left) / r.width)) * clock.pace.stepAt(clock.pace.last)),
  );
};
timeline.addEventListener('pointerdown', (e) => {
  timeline.setPointerCapture(e.pointerId);
  scrub(e);
});
timeline.addEventListener('pointermove', (e) => {
  if (e.buttons) scrub(e);
});
$('#play').addEventListener('click', () => {
  if (clock.playing) clock.stop();
  else {
    if (clock.ago < 1) clock.set(13.7996e9);
    clock.play(-0.32);
  }
});
$('#surface').addEventListener('click', () => {
  dark = !dark;
  localStorage.setItem('ts.surface.v1', dark ? 'board' : 'paper');
  wear();
  engraver.surface = surfaceOf(dark);
});
let told = '';
const write = (q: string, text: string): void => {
  const el = $(q);
  if (el.textContent !== text) el.textContent = text;
};
function tell(): void {
  const when = document.createElement('b');
  when.textContent = sayAgo(clock.ago);
  const now = `${when.textContent}|${story?.id}|${subject?.thing.id}|${clock.playing}|${W}|${alone}`;
  if (now === told) return;
  told = now;
  $('#when').replaceChildren(when);
  for (const b of list.children)
    b.setAttribute(
      'aria-pressed',
      String((b as HTMLElement).dataset.id === (story?.id ?? (alone ? '' : 'all'))),
    );
  write('#about h2', subject ? subject.thing.name : 'Everything');
  const gone = subject && subject.presence < 0.05;
  write(
    '#about .say',
    gone
      ? 'It is not there at this time.'
      : alone || !story
        ? subject
          ? ''
          : 'Every story is running. Choose one, or touch a thing, to go to it.'
        : at(story, clock.ago).say,
  );
  write(
    '#about .touch',
    subject && !gone
      ? `Touch it: ${subject.thing.touch.charAt(0).toLowerCase()}${subject.thing.touch.slice(1)}`
      : '',
  );
  write(
    '#play',
    clock.playing ? 'Stop' : clock.ago < 1 ? (phone ? 'Play' : 'Play from the beginning') : 'Play on',
  );
  timeline.setAttribute('aria-valuetext', when.textContent ?? '');
  knob.style.left = `${along(clock.ago) * 100}%`;
  // names of ages, as many as there is room for
  let free = -99;
  const width = timeline.clientWidth;
  ticks.forEach(({ ago, i, em }, n) => {
    const x = along(ago) * width;
    const w = em.offsetWidth || 60;
    const left = n === 0 ? x : n === ticks.length - 1 ? x - w : x - w / 2;
    const fits = left > free + 10 && (n === ticks.length - 1 || left + w < width - 48);
    i.style.left = `${x}px`;
    em.style.left = `${x}px`;
    em.className = n === 0 ? 'first' : n === ticks.length - 1 ? 'last' : '';
    em.style.visibility = fits ? 'visible' : 'hidden';
    if (fits) free = left + w;
  });
}

// ------------------------------------------------------------------------------------------------------------- one picture
const presenceOf = (t: Thing, ago: number): number => {
  const came = clamp((t.from - ago) / t.rise);
  const went = t.to === undefined ? 1 : clamp((ago - t.to) / (t.to * 0.004));
  return came * came * (3 - 2 * came) * went;
};
/** The nearest place to one where a thing is wholly on the page and not over the words. */
const within = (b: Body, x: number, y: number): [number, number] => {
  const m = b.px * 0.54;
  const w = Math.max(m, b.half + 2);
  let px = clamp(x, inner[0] + w, inner[0] + inner[2] - w);
  let py = clamp(y, inner[1] + m, inner[1] + inner[3] - m - 26);
  if (!phone) {
    if (px - m < 345 && py - m < 44) py = 44 + m;
    if (px - m < 160 && py - m < 235) px = 160 + m;
    if (px - m < 330 && py + m > H - 215) {
      if (330 + m - px < py + m - H + 215) px = 330 + m;
      else py = H - 215 - m;
    }
    if (px + m > W - 300 && py - m < 72) py = 72 + m;
  }
  return [px, py];
};
const settle = (b: Body, dt: number): void => {
  // a swing that dies away, and a turn that slows down
  for (let t = dt; t > 0; t -= 1 / 240) {
    const h = Math.min(t, 1 / 240);
    b.swing += (-140 * b.sway - 3.2 * b.swing) * h;
    b.sway += b.swing * h;
  }
  if (!(grip?.way === 'turn' && (grip.body ?? subject) === b)) {
    b.turn += b.spin * dt;
    b.spin *= Math.exp(-dt * 1.3);
  }
  b.since += dt;
};
let sec = 20;
let slow = 0;
let sharp = Math.min(devicePixelRatio || 1, 2);

function step(dt: number): void {
  clock.tick(dt);
  sec += still.matches ? 0 : dt;
  choose();
  if (focus.u < 1) focus.u = Math.min(1, focus.u + dt / focus.seconds);
  const e = ease(focus.u);
  const goal = subject?.home ?? focus.from;
  focus.at = [mix(focus.from[0], goal[0], e), mix(focus.from[1], goal[1], e)];
  const deep = subject
    ? depthFor(
        { box, focus: subject.home, centre },
        (room * (subject.thing.tall ?? 1)) / (base * (subject.thing.rest ?? 1)),
      )
    : 0;
  const way = Math.hypot(goal[0] - focus.from[0], goal[1] - focus.from[1]) / Math.hypot(W, H);
  focus.depth = Math.max(
    0,
    mix(focus.was, deep, e) * (1 - Math.min(0.72, way * 2.2) * Math.sin(Math.PI * focus.u) ** 2),
  );

  const L = lay();
  const u = 1 - Math.exp(-dt * 5.5);
  for (const b of bodies) {
    b.presence = presenceOf(b.thing, clock.ago);
    b.held += ((b === subject ? 1 : 0) - b.held) * u;
    const [x, y] = laid(L, ...b.home);
    const own = base * (b.thing.rest ?? 1);
    const s = stretch(L, ...b.home);
    const small = own * clamp(s ** 0.6, 0.62, 1.5);
    b.px = mix(small, Math.min(own * s, room * (b.thing.tall ?? 1) * 1.04), b.held ** 1.5);
    const [ox, oy] = within(b, x, y);
    b.x = mix(ox, x, b.held) + b.off[0];
    b.y = mix(oy, y, b.held) + b.off[1];
    settle(b, dt);
  }
  // they make room for one another, and are held by the place they have in the space
  const here = bodies.filter((b) => b.presence > 0.02);
  for (const a of here) {
    let [fx, fy] = [-26 * a.off[0], -26 * a.off[1]];
    for (const b of here) {
      if (a === b) continue;
      const [dx, dy] = [a.x - b.x || 0.5, (a.y - b.y || 0.5) / 1.12];
      const d = Math.hypot(dx, dy);
      const near = (a.px + b.px) * 0.55 + 24 - d;
      if (near <= 0) continue;
      const k = (near * 210 * (b.px ** 2 / (a.px ** 2 + b.px ** 2)) * 1.6) / d;
      fx += dx * k;
      fy += dy * k;
    }
    // and they stay on the page, clear of the words
    if (a !== subject) {
      const [x, y] = within(a, a.x, a.y);
      fx += 110 * (x - a.x);
      fy += 110 * (y - a.y);
    }
    const h = Math.min(dt, 1 / 30);
    a.speed = [(a.speed[0] + fx * h) * Math.exp(-h * 9), (a.speed[1] + fy * h) * Math.exp(-h * 9)];
    // the push of its neighbours never takes a thing over the edge
    const to = [a.x + a.speed[0] * h, a.y + a.speed[1] * h] as const;
    const [x, y] = within(a, ...to);
    a.off = [
      a.off[0] + to[0] - a.x + (x - to[0]) * (1 - a.held),
      a.off[1] + to[1] - a.y + (y - to[1]) * (1 - a.held),
    ];
    a.x = to[0] + (x - to[0]) * (1 - a.held);
    a.y = to[1] + (y - to[1]) * (1 - a.held);
  }
  field(dt);
  for (const s of strikes) s.t += dt;
  while (strikes[0] && strikes[0].t > 2) strikes.shift();
  mouse.k += ((mouse.on ? 1 : 0) - mouse.k) * u;
  const ut = 1 - Math.exp(-dt * 3);
  tilt[0] += ((mouse.on ? (mouse.x / W - 0.5) * 0.5 : 0) - tilt[0]) * ut;
  tilt[1] += ((mouse.on ? (mouse.y / H - 0.5) * 0.3 : 0) - tilt[1]) * ut;
}

function draw(): void {
  const L = lay();
  engraver.begin(W, H, sharp, sec);
  const here = bodies.filter((b) => b.presence > 0.01).sort((a, b) => a.held - b.held);
  const bends: Bend[] = [
    ...strikes.map(
      (s): Bend => ({ at: [s.x, s.y], reach: 2, pull: 0, ring: s.t * 420, push: 13 * Math.exp(-s.t * 1.7) }),
    ),
    ...(mouse.k > 0.02
      ? [{ at: [mouse.x, mouse.y] as const, reach: 95, pull: -0.3 * mouse.k, ring: 0, push: 0 }]
      : []),
    ...here.map(
      (b): Bend => ({
        at: [b.x, b.y],
        reach: b.px * 0.95 + 16,
        pull: 0.26 * (b.thing.pull ?? 0.25) * b.presence * (1 - 0.5 * b.held),
        ring: 0,
        push: 0,
      }),
    ),
  ];
  engraver.field(
    flows.map((f) => [f.flow, ease(f.k)] as const),
    L,
    bends,
    { strong: dark ? 0.36 : 0.4, tint: dark ? 0.13 : 0.1 },
  );
  const lean = aboutX(tilt[1]);
  here.forEach((b, i) => {
    const seen = { ago: clock.ago, sec, px: b.px, presence: b.presence, sway: b.sway, since: b.since };
    const turn = after(
      after(lean, aboutX(b.thing.tip ?? 0)),
      aboutY(
        b.turn +
          tilt[0] +
          (b.thing.id === 'creature' || b.thing.id === 'dinosaur' ? 0.42 * Math.sin(sec * 0.13) - 0.35 : 0),
      ),
    );
    engraver.thing(b.thing.id, b.thing.pieces(seen), {
      at: [b.x, b.y, -1500 + i * 180],
      px: b.px,
      turn: turn ?? STILL,
      ink: clamp(b.presence * 3),
    });
  });
  // where two names would land on one another, the one that came first keeps its place
  const said: [number, number, number][] = [];
  for (const b of bodies) {
    const y = b.y + b.px * (b.thing.id === 'system' ? 0.34 : 0.5) + 3;
    const on = b.presence > 0.3 && b !== subject;
    const clear = !said.some(([x, v, half]) => Math.abs(v - y) < 17 && Math.abs(x - b.x) < half + b.half + 2);
    if (on && clear) said.push([b.x, y, b.half]);
    b.name.style.opacity = String(on && clear ? clamp((b.presence - 0.3) * 4) * (1 - b.held) : 0);
    if (on) b.name.style.transform = `translate(${b.x.toFixed(1)}px, ${y.toFixed(1)}px) translateX(-50%)`;
  }
  // the scale and the levels are part of the space, so they move with it
  for (const m of marks) {
    const flat = m.y === 1;
    const [x, y] = laid(
      L,
      inner[0] + inner[2] * (flat ? mix(0.055, 0.945, m.x) : 0.5),
      inner[1] + inner[3] * (flat ? 0.5 : mix(0.075, 0.925, m.y)),
    );
    m.el.style.transform = flat
      ? `translate(${x.toFixed(1)}px, ${(inner[1] + inner[3] - 13).toFixed(1)}px) translateX(-50%)`
      : `translate(${inner[0] - (phone ? 4 : 10)}px, ${y.toFixed(1)}px) rotate(-90deg) translateX(-50%)`;
    m.el.style.transformOrigin = '0 0';
    const off = phone
      ? focus.depth > 0.4 || y > inner[1] + inner[3] - 24
      : flat
        ? x < 360 || x > W - 30
        : y < 270 || y > H - 230;
    m.el.style.visibility = off && !(phone && flat && focus.depth <= 0.4) ? 'hidden' : 'visible';
  }
  tell();
}

let before = 0;
function frame(now: number): void {
  const dt = Math.min(0.05, (now - before) / 1000 || 0.016);
  // fewer pixels where the device cannot keep up
  slow = mix(slow, now - before > 26 ? 1 : 0, 0.02);
  if (slow > 0.7 && sharp > 1.1 && !ask.has('sharp')) {
    sharp = Math.max(1, sharp * 0.8);
    slow = 0;
  }
  before = now;
  step(dt);
  draw();
  if (!stopped) requestAnimationFrame(frame);
}
let stopped = false;
addEventListener('resize', resize);
engraver.onrestored = () => {
  flows.length = 0;
  drawn = '';
};
resize();
lean();
focus.at = focus.from = [box[0] + box[2] / 2, box[1] + box[3] / 2];
void document.fonts.ready.then(() => {
  told = '';
  resize();
});
requestAnimationFrame(frame);
/** For looking at a moment without waiting for it. */
Object.assign(window, {
  world: {
    clock,
    follow: (id: string, thing?: string) =>
      follow(
        stories.find((s) => s.id === id),
        thing,
      ),
    stop: () => {
      stopped = true;
    },
    run: (seconds: number) => {
      for (let i = 0; i < seconds * 30; i++) step(1 / 30);
      draw();
    },
    bodies,
    touch: () => {
      if (subject) {
        subject.since = 0;
        subject.swing += 7;
        strikes.push({ x: subject.x, y: subject.y, t: 0 });
      }
    },
  },
});
