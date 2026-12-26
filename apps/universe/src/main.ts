import '@hkp/look/tokens.css';
import '@hkp/look/faces.css';
import '../../world/src/style.css';
import './style.css';
import { clamp, mix } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import { aboutY, add, after, dot, type Mat, STILL, times, turned, unit, type Vec } from '@hkp/solid';
import { moments, moonFar, say, spans } from './data.ts';
import { Earth, FIRST_STATE, type Lens, nationsPace, PEOPLE, polities } from './earth.ts';
import { back, Eye, facing, smooth } from './eye.ts';
import { nextFrame, rest } from './gate.ts';
import { Chip } from './gl.ts';
import { guests, type View, type World } from './guest.ts';
import { type Name, Names } from './names.ts';
import { Line, round, type Span, together, type Wish, wanted } from './pace.ts';
import {
  AU,
  HEAVY,
  HOLE,
  local,
  neighbours,
  ofSun,
  PLANETS,
  type PlaceId,
  places,
  planetAt,
  type Whereabouts,
} from './places.ts';
import { BALL, SKY } from './shaders.ts';
import { Sky } from './sky.ts';
import {
  cast,
  cloud,
  colour,
  isStar,
  kelvin,
  lives,
  magnet,
  ring,
  type StarId,
  SUN,
  sayOf,
  spansOf,
  stand,
  weight,
  wide,
} from './stars.ts';
import { SECOND, saySpeed, sayWhen, Tape } from './tape.ts';

const $ = <T extends HTMLElement>(q: string): T => document.querySelector<T>(q)!;
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $<HTMLCanvasElement>('#sky');
const BANG = 13.787e9;

// ------------------------------------------------------------------------------------------------------------- the page
let W = 1;
let H = 1;
let phone = false;
let focal = 1;
let mid: readonly [number, number] = [0, 0];
let sharp = Math.min(devicePixelRatio || 1, 2);
const resize = (): void => {
  [W, H] = [innerWidth, innerHeight];
  phone = W < 721;
  focal = Math.min(1.25 * W, 1.02 * H) * (phone ? 1.12 : 1);
  mid = [W / 2, H * (phone ? 0.47 : 0.485)];
};
addEventListener('resize', resize);
resize();

const hex = (s: string): Vec =>
  [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16) / 255) as unknown as Vec;
let dark = false;
let inks: Record<string, Vec> = {};
let words: Record<'ink' | 'paper' | 'muted' | 'hi', string> = { ink: '', paper: '', muted: '', hi: '' };
function wear(): void {
  dark = root.dataset.surface === 'board';
  const t = tokens[dark ? 'board' : 'paper'];
  words = { ink: t.ink, paper: t.paper, muted: t['ink-2'], hi: t.hi };
  inks = {
    paper: hex(t.paper),
    ink: hex(t.ink),
    hi: hex(t.hi),
    sea: hex(t['th-sea']),
    life: hex(t['th-life']),
    ochre: hex(t['th-ochre']),
    matter: hex(t['th-matter']),
    warm: hex(t['th-warm']),
    mind: hex(t['th-mind']),
    maths: hex(t['th-maths']),
    ice: hex(dark ? '#dfe7e6' : '#ffffff'),
    deep: hex(dark ? '#8e3517' : '#b84e24'),
    hot: hex(dark ? '#e2743a' : '#e8833c'),
    core: hex(dark ? '#ffd990' : '#ffd878'),
  };
}
const kept = localStorage.getItem('ts.surface.v1');
root.dataset.surface = kept ? kept : matchMedia('(prefers-color-scheme: dark)').matches ? 'board' : 'paper';
new MutationObserver(wear).observe(root, { attributeFilter: ['data-surface'] });
wear();
$('#side').addEventListener('click', () => {
  // the map has a button of its own for this, and once it is there it has to know
  const theirs = map ? $('#surface') : undefined;
  if (theirs) theirs.click();
  else {
    root.dataset.surface = dark ? 'paper' : 'board';
    localStorage.setItem('ts.surface.v1', root.dataset.surface);
  }
});

// ------------------------------------------------------------------------------------------------ the state of the world
/** All the land is one, and about to break. */
const START = 2.35e8;
/** This very moment, for what can be worked out to the minute. */
const present = (): number => {
  const d = new Date();
  const y = d.getUTCFullYear();
  return 2026 - y - (d.getTime() - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1));
};
/** Years before 2026. Everything that can be seen follows from this, from where the eye is, and from the lens. */
let ago = START;
let running = false;
let lens: Lens = 'all';
let sec = 0;
/** A journey through time that goes with a journey through space. */
let sweep: { from: number; to: number } | undefined;
const eye = new Eye();

/** Something that goes round. When its years fly past too fast to be seen it goes as fast as can still be watched. */
class Turning {
  shown: number;
  #last: number;
  constructor(readonly years: number) {
    this.shown = this.#last = this.#true();
  }
  #true(): number {
    return (26 - ago) / this.years;
  }
  step(dt: number, most: number): void {
    const now = this.#true();
    const d = now - this.#last;
    this.#last = now;
    this.shown += clamp(d, -most * dt, most * dt);
    // and when they slow down again it comes round to where it really is
    if (Math.abs(d) <= most * dt) {
      const off = now - this.shown;
      this.shown += (off - Math.round(off)) * (1 - Math.exp(-dt * 1.5));
    }
  }
}
const galaxyTurn = new Turning(2.25e8);
const planetTurn = PLANETS.map((p) => new Turning(p[5]));
const moonTurn = new Turning(27.3217 / 365.25);
let gasTime = 0;
let where: Whereabouts;
function place(): void {
  const sun = ofSun(-galaxyTurn.shown * Math.PI * 2 + 0.5);
  const E = places.sun.frame;
  const m = moonTurn.shown * Math.PI * 2;
  where = {
    universe: [0, 0, 0],
    galaxy: [0, 0, 0],
    'black-hole': [0, 0, 0],
    'solar-system': [0, 0, 0],
    ...neighbours(sun),
    sun,
    earth: turned(E, planetAt(2, planetTurn[2]!.shown, 1 / weight(ago))),
    moon: turned(E, [Math.cos(m) * moonAway(), 0.09 * Math.sin(m) * moonAway(), -Math.sin(m) * moonAway()]),
  };
}
const moonAway = (): number => {
  const d = moonFar(clamp(ago, 0, 4.4999e9));
  return d < 1e4 ? d * 6.371e6 : d < 2e6 ? d * 1000 : d;
};

// ------------------------------------------------------------------------------------------- how far off to stand, and when
/** When the Earth and a smaller world met, and the Moon was made of what flew up. */
const MEET = 4.4998e9;
/** What is held to the Sun: all of it was one cloud once. */
const isHome = (id: PlaceId): boolean =>
  id === 'solar-system' || id === 'sun' || id === 'earth' || id === 'moon';
/**
 * How far off the eye should be to see something happen. Before a thing exists that is the smallest thing that it was
 * part of: for the Earth it is the ring of dust, then the cloud, then the galaxy, and in the beginning everything.
 */
function standing(id: PlaceId, t: number): number {
  const steps: [far: number, from: number, to: number][] = [];
  let first = places[id].arrive;
  if (id !== 'universe' && id !== 'black-hole') {
    first = places.universe.arrive;
    steps.push([places.galaxy.arrive, 1.366e10, 1.34e10]);
  }
  if (isHome(id)) {
    steps.push([7e15, 4.65e9, 4.6e9], [9e12, 4.5686e9, 4.5672e9]);
    if (id === 'sun') steps.push([stand('sun', t), 4.5669e9, 4.5655e9]);
    else if (id === 'solar-system') steps.push([1.5e12, -7.4e9, -7.58e9]);
    else if (id === 'earth')
      steps.push([2.8e7, 4.545e9, 4.505e9], [places.earth.arrive, MEET - 6e5, MEET - 6e6]);
    else steps.push([places.moon.arrive, 4.499e9, 4.49e9]);
  } else if (isStar(id)) {
    const { born } = lives[id];
    steps.push([stand(id, t), born * 1.02, born * 1.001]);
  }
  let far = Math.log(first);
  for (const [to, a, b] of steps) far = mix(far, Math.log(to), smooth(a, b, t));
  return Math.exp(far);
}
const thereIs = (id: PlaceId, t: number): boolean =>
  id === 'earth'
    ? t < 4.5e9
    : id === 'moon'
      ? t < 4.49e9
      : id === 'sun'
        ? t < 4.5655e9
        : !isStar(id) || t < lives[id].born;
function closest(id: PlaceId, t: number): number {
  if (!thereIs(id, t)) return standing(id, t) * 0.2;
  // the coasts of deep time are only known roughly
  if (id === 'earth') return t > 1.2e5 ? 2.2e6 : 0;
  return isStar(id) ? wide(id, t) * 1.35 : 0;
}

// ------------------------------------------------------------------------------------------------- the clock and the view
const universeSpans = spans(moments.universe, 6, 6e6);
const galaxySpans = spans(moments.galaxy, 16, 4e7);
const sunSpans = spans(moments.sun, 6, 4e4);
/** Only what can be seen to happen slows time down: the melted Earth, the first sea and the great ice ages. */
const SEEN = ['magma-ocean', 'first-crust', 'huronian', 'sturtian', 'marinoan', 'northern-ice'];
const earthSpans = spans(
  moments.earth.filter((m) => SEEN.includes(m.id)),
  6,
  1e5,
);
const people: readonly Span[] = [
  { from: PEOPLE, to: 6500, speed: 330 },
  { from: 6500, to: FIRST_STATE, speed: 130 },
];
/** The middle of the view of the Earth, in degrees, and how much of the Earth is in it. */
function under(): { lon: number; lat: number; wide: number } {
  const b = turned(back(places.earth.frame), [eye.view[6], eye.view[7], eye.view[8]]);
  const reach = Math.acos(clamp(places.earth.radius / (places.earth.radius + eye.high), 0, 1));
  const seen = Math.min(reach, (eye.high / places.earth.radius) * (Math.min(W, H) / focal) * 0.6);
  return {
    lon: (Math.atan2(-b[2], b[0]) * 180) / Math.PI,
    lat: (Math.asin(clamp(b[1], -1, 1)) * 180) / Math.PI,
    wide: Math.max(2, (seen * 180) / Math.PI),
  };
}
const sunLife = spansOf('sun');
const starSpans = {
  supergiant: spansOf('supergiant'),
  'red-dwarf': spansOf('red-dwarf'),
  'neutron-star': spansOf('neutron-star'),
};
/** Round today, where it is known where everything is, time goes slowly enough to see it go round a few times. */
const goingRound = (suns: number, high: number): Span => {
  const speed = round(suns, high);
  return { from: speed * 15, to: -speed * 15, speed };
};
/** From as far as the whole galaxy one star is nothing, so its beginning has to be waited for by name. */
const birth = (id: StarId): Span => {
  const { born } = lives[id];
  return { from: born * 1.02, to: born, speed: born * 0.008 };
};
interface Pace {
  readonly speed: (ago: number) => number;
  readonly edges: readonly number[];
}
/**
 * The speed of time at every moment, for the view as it is now. It has three parts: how close the eye is says which
 * thing fills the view, that thing says how fast it changes at that moment, and the lens says which of its changes
 * count. Nothing here is set by hand for one zoom.
 */
function pace(): Pace {
  const h = eye.high;
  const at = eye.place.id;
  const home = isHome(at);
  const parts: { share: number; idle: number | ((ago: number) => number); spans: readonly Span[] }[] = [
    { share: 1, idle: 3e8, spans: universeSpans },
    {
      share: smooth(23, 21.6, Math.log10(h)),
      idle: 2.8e8,
      spans: isStar(at) && at !== 'sun' ? [...galaxySpans, birth(at)] : galaxySpans,
    },
  ];
  if (home) {
    parts.push({
      share: smooth(17.6, 15.4, Math.log10(h)),
      idle: 3e8,
      // close to the Sun its own life is what counts, and further off it is the planets going round
      spans: [...sunSpans, ...sunLife, ...(h > 2.5e11 ? [goingRound(1, h)] : [])],
    });
  }
  if (isStar(at) && at !== 'sun')
    parts.push({
      share: smooth(20, 18.5, Math.log10(h)),
      idle: (lives[at].born - lives[at].last) / 12,
      spans: starSpans[at],
    });
  if (at === 'black-hole')
    parts.push({
      share: smooth(18.6, 16.8, Math.log10(h)),
      idle: 3e8,
      spans: [{ from: 3000, to: -3000, speed: round(HEAVY, h) }],
    });
  if (at === 'earth' || at === 'moon') {
    // fast enough that a plate, which goes five centimetres in a year, can be seen to go across the page
    const drift = clamp(((h / focal) * 42) / 0.05, 1e5, 1.9e7);
    const share = smooth(9.6, 8.5, Math.log10(h));
    const u = under();
    const mine =
      lens === 'land'
        ? earthSpans
        : lens === 'nations'
          ? nationsPace([u.lon, u.lat], u.wide)
          : [...earthSpans, ...people, ...nationsPace([u.lon, u.lat], u.wide)];
    const own = lens === 'land' ? [] : guests.flatMap((g) => g.spans?.(view()) ?? []);
    // where the land lay before two billion years ago is not known, so there is less to watch
    parts.push({ share, idle: (t) => drift * (1 + 5 * smooth(1.1e9, 2.2e9, t)), spans: [...mine, ...own] });
  }
  return {
    speed: (t) => {
      const wishes: Wish[] = [];
      for (const p of parts)
        if (p.share > 0.001)
          wishes.push({
            share: p.share,
            speed: wanted(t, typeof p.idle === 'number' ? p.idle : p.idle(t), p.spans),
          });
      return together(wishes);
    },
    edges: parts.filter((p) => p.share > 0.05).flatMap((p) => p.spans.flatMap((s) => [s.from, s.to])),
  };
}
/** What the guests are told. */
function view(dt = 0): View {
  const u = under();
  const e = turned(back(places.earth.frame), eye.from('earth', where));
  const R = places.earth.radius;
  return {
    place: eye.place.id,
    ago,
    year: 2026 - ago,
    high: eye.high,
    across: (eye.high * W) / focal,
    lon: u.lon,
    lat: u.lat,
    lens,
    running,
    dt,
    sec,
    phone,
    dark,
    width: W,
    height: H,
    put: (lon, lat) => {
      const p = local(lon, lat);
      if (dot(p, e) < R * 1.0002) return undefined;
      const v = turned(eye.view, turned(places.earth.frame, add(times(p, R), e, -1)));
      if (v[2] >= 0) return undefined;
      const [x, y] = page(v);
      return { x, y };
    },
  };
}
const world: World = {
  go: ({ lon, lat, across, year, run }) => {
    const D = Math.PI / 180;
    go_('earth', {
      high: (across * focal) / W,
      view: facing(places.earth, lon * D, lat * D),
      ...(year !== undefined && { ago: 2026 - year }),
      ...(run !== undefined && { run }),
    });
  },
  run: (on) => {
    running = on;
  },
  get view() {
    return view();
  },
};
let said: { readonly name: string; readonly say: string } | undefined;
let now: Pace;
const line = new Line();
let ruled = '';
/** The future is only there for what can be worked out: things that go round. */
const youngest = (): number => {
  const { id } = eye.place;
  if (id === 'black-hole') return eye.high < 1e18 ? -3000 : 0;
  if (eye.high > 1e18) return 0;
  if (id === 'solar-system') return lives.sun.last;
  return isStar(id) ? lives[id].last : 0;
};
function rule(): void {
  const u = eye.place.id === 'earth' ? under() : { lon: 0, lat: 0 };
  const key = `${eye.place.id} ${Math.round(Math.log(eye.high) * (eye.trip ? 6 : 24))} ${lens} ${Math.round(u.lon / 8)} ${Math.round(u.lat / 8)} ${W} ${youngest()}`;
  if (key === ruled) return;
  ruled = key;
  now = pace();
  line.set(now.speed, [...new Set(now.edges)], youngest(), BANG);
}

// ------------------------------------------------------------------------------------------------------------ the drawing
const chip = new Chip(canvas);
const skySheet = chip.program(SKY);
const ball = chip.program(BALL);
const sky = new Sky(chip, phone);
const earth = new Earth(chip);
const names = new Names($<HTMLCanvasElement>('#labels'));
const tape = new Tape($<HTMLCanvasElement>('#tape'));
canvas.addEventListener('webglcontextlost', () => location.reload());

interface Body {
  readonly id: string;
  readonly name: string;
  readonly at: Vec;
  readonly r: number;
  readonly kind: number;
  readonly wash: Vec;
  readonly there: number;
}
let shown: Name[] = [];
let light: Vec = [0, 0, 1];
const page = (v: Vec): [number, number] => [mid[0] + (v[0] * focal) / -v[2], mid[1] - (v[1] * focal) / -v[2]];

const PLAIN = { young: 0, blue: 0, red: 0, coarse: 0 };
const DOT = {
  ...{ kind: 1, near: 0, c0: [0, 0, 1], body: STILL, fade: 1, young: 0, blue: 0, red: 0, coarse: 0 },
  ...{ heat: 0, wet: 0, frostN: 90, frostS: 90, frostly: 0 },
};
const OTHERS = ['supergiant', 'red-dwarf', 'neutron-star'] as const;
/** From how near and how far each of them can be told from the rest. */
const SIGHT = { supergiant: [4e17, 4e20], 'red-dwarf': [3e15, 6e18], 'neutron-star': [5e18, 8e20] } as const;
const face = (id: StarId): Record<'young' | 'blue' | 'red' | 'coarse', number> => ({
  ...colour(kelvin(id, ago)),
  young: id === 'sun' ? smooth(4.53e9, 4.566e9, ago) : 0,
  coarse: smooth(15, 120, wide(id, ago) / SUN),
});
/** How wide the Sun has been so far: what it has taken in does not come back. */
const widest = (t: number): number => (t < -7.59e9 ? 256 * SUN : wide('sun', t));
/** One star, whatever it is at this moment, and everything that belongs to it. */
function round_(id: StarId, look: Parameters<Sky['shine']>[0], off: Vec): void {
  const V = eye.view;
  const L = lives[id];
  const v = turned(V, times(off, -1));
  const far = Math.hypot(...v);
  const r = wide(id, ago);
  const there = id === 'sun' ? smooth(4.5679e9, 4.5673e9, ago) : smooth(L.born * 1.002, L.born, ago);
  const out = cast(id, ago);
  const since = L.end.at - ago;
  const frame = after(V, places[id].frame);
  const f = turned(back(places[id].frame), off);
  if (id !== 'sun') {
    // the gas that it is made from falls together
    const u = smooth(L.born * 1.02, L.born, ago);
    if (u > 0 && u < 1)
      sky.strokes(
        cloud(u, 0.9),
        frame,
        f,
        Math.exp(mix(Math.log(4e20), Math.log(r * 1.5), u)),
        smooth(1, 0.8, u) * smooth(0, 0.3, u),
      );
  }
  const neutron = out > 0 && L.end.left === 'neutron star';
  if (out) {
    const fresh = clamp(1 - Math.log10(Math.max(1, since / L.end.first)) / 4.5);
    const keep = L.end.left === 'white dwarf' ? smooth(9e4, 2.5e4, since) : 1;
    sky.strokes(cloud(fresh, 1), frame, f, out, keep * smooth(3e8, 3e11, look.high), {
      least: 1.2,
      most: 60,
    });
  }
  if (there < 0.02) return;
  const px = (R: number): number => (focal * R) / Math.sqrt(Math.max(far * far - R * R, far * far * 0.02));
  if (neutron) {
    // for some weeks the cloud itself shines like a star
    const blaze = smooth(L.end.first * 1.6, L.end.first * 0.25, since);
    if (blaze > 0.01) {
      const R = Math.min(out * 0.9, 2.2e13);
      sky.shine(look, V, off, R, sec, blaze, 2.4);
      if (v[2] < 0)
        chip.square(ball, {
          ...DOT,
          mid: [...page(v), Math.max(3, px(R))],
          wash: inks.warm!,
          fade: blaze,
          young: -0.9,
        });
    }
    const near = smooth(3e10, 2e8, look.high) * (1 - blaze);
    const turn = sec * 1.5;
    const [behind, before] = near > 0.01 ? magnet(turn, f, sec) : [undefined, undefined];
    if (behind) sky.strokes(behind, frame, f, r, near * 0.9, { most: 400 });
    if (v[2] < 0)
      chip.square(ball, {
        ...DOT,
        mid: [...page(v), Math.max(2.4, px(r))],
        body: after(frame, aboutY(turn)),
        wash: inks.warm!,
        blue: 1,
        fade: 1 - blaze,
      });
    if (before) sky.strokes(before, frame, f, r, near, { most: 400 });
    return;
  }
  sky.shine(look, V, off, r, sec, there * smooth(3e15, 3e14, look.high));
  if (id !== 'sun' && v[2] < 0)
    chip.square(ball, {
      ...DOT,
      ...face(id),
      mid: [...page(v), Math.max(2.6, px(r))],
      body: after(frame, aboutY(sec * 0.05)),
      wash: inks.warm!,
      fade: there,
    });
}

function draw(dt: number): void {
  const V = eye.view;
  const h = eye.high;
  const L: [number, number, number, number] = [
    (2 * focal) / W,
    (2 * focal) / H,
    (mid[0] / W) * 2 - 1,
    1 - (mid[1] / H) * 2,
  ];
  const from = (id: PlaceId): Vec => eye.from(id, where);
  const inView = (id: PlaceId): Vec => turned(V, times(from(id), -1));
  const fromSun = from('sun');
  const look = { view: V, focal, ago, high: h };
  const at = eye.place.id;
  const home = isHome(at);
  chip.same = { ...inks, lens: L, page: [W, H], dpr: sharp, sec, dark: dark ? 1 : 0, lamp: [0, 0, 1] };
  chip.begin(W, H, sharp);
  const inside = smooth(20.2, 18.6, Math.log10(h)) * smooth(1.35e10, 1.25e10, ago);
  const inv = back(V);
  chip.sheet(skySheet, { back: inv, fade: inside * (dark ? 0.8 : 0.5) });
  const fromGalaxy = from('galaxy');
  sky.web(look, fromGalaxy);
  const spun = after(V, aboutY(-galaxyTurn.shown * Math.PI * 2));
  const local_ = turned(aboutY(galaxyTurn.shown * Math.PI * 2), fromGalaxy);
  sky.disc(
    look,
    spun,
    local_,
    mix(1, at === 'black-hole' ? 0 : dark ? 0.3 : 0.2, smooth(19.8, 17.5, Math.log10(h))),
  );

  // ---- round the Sun
  const E = places.sun.frame;
  const near = h < 1e17 && home;
  const bodies: Body[] = [];
  const list: Name[] = [];
  const name = (o: {
    key: string;
    text: string;
    v: Vec;
    r?: number;
    rank: number;
    to?: () => void;
    face?: 'caps' | 'italic';
    size?: number;
  }): void => {
    if (o.v[2] >= 0) return;
    const [x, y] = page(o.v);
    const px = ((o.r ?? 0) * focal) / -o.v[2];
    if (px > 70) return;
    list.push({
      key: o.key,
      text: o.text,
      x: x + px * 0.75 + 9,
      y: y - px * 0.75 - 8,
      size: o.size ?? (phone ? 14 : 16),
      rank: o.rank,
      align: 'left',
      to: o.to,
      ...(o.face && { face: o.face }),
    });
  };
  if (near) {
    const ev = after(V, E);
    const f = turned(back(E), fromSun);
    sky.dust(look, ev, f, sec);
    const sunR = wide('sun', ago);
    const loose = 1 / weight(ago);
    sky.paths(look, ev, f, loose, (ago < -7.5e9 ? widest(ago) : 0) / AU);
    sky.jets(look, V, fromSun, sec);
    round_('sun', look, fromSun);
    const swallowed = (i: number): number =>
      ago < -7.5e9 ? smooth(1, 1.03, (PLANETS[i]![1] * loose * AU) / widest(ago)) : 1;
    const lit = smooth(4.5679e9, 4.567e9, ago);
    bodies.push({
      id: 'sun',
      name: 'The Sun',
      at: inView('sun'),
      r: sunR,
      kind: 1,
      wash: inks.warm!,
      there: lit,
    });
    PLANETS.forEach(([n, , , , , , r, wash, born], i) => {
      const there = smooth(born + 3e6, born, ago) * swallowed(i);
      if (i !== 2)
        bodies.push({
          id: n,
          name: n,
          at: turned(V, add(turned(E, planetAt(i, planetTurn[i]!.shown, loose)), fromSun, -1)),
          r: r * Math.cbrt(there),
          kind: i > 3 && i < 6 ? 3 : 0,
          wash: inks[wash]!,
          there,
        });
    });
    bodies.push({
      id: 'earth',
      name: 'The Earth',
      at: inView('earth'),
      r: 6.371e6,
      kind: 4,
      wash: inks.sea!,
      there: smooth(4.567e9, 4.55e9, ago) * swallowed(2),
    });
    bodies.push({
      id: 'moon',
      name: 'The Moon',
      at: inView('moon'),
      r: 1.7374e6,
      kind: 2,
      wash: inks.matter!,
      there: smooth(4.5e9, 4.4995e9, ago) * swallowed(2),
    });
    bodies.sort((a, b) => a.at[2] - b.at[2]);
    const sunAt = bodies.find((b) => b.id === 'sun')!.at;
    for (const b of bodies) {
      if (b.there < 0.02) continue;
      const far = Math.hypot(...b.at);
      const size = (b.r * focal) / Math.max(1, -b.at[2]);
      const least = b.id === 'sun' ? 2.6 : b.id === 'moon' ? 1 : b.kind === 3 ? 2.3 : 1.7;
      const close = far < b.r * 60;
      if (!close && b.at[2] >= 0) continue;
      if (b.id === 'moon' && h > 6e10) continue;
      const [x, y] = b.at[2] < 0 ? page(b.at) : [mid[0], mid[1]];
      const inFront = b.at[2] < 0;
      // round the Earth the reader brings a lamp, because its night and day are far too quick to look at
      const lamp: Vec = unit([-0.52, 0.55, 0.72]);
      const real = unit(add(sunAt, b.at, -1));
      const own = b.id === at ? smooth(9.4, 8.6, Math.log10(h)) : 0;
      light = b.kind === 1 ? [0, 0, 1] : unit(add(times(real, 1 - own), lamp, own));
      const r = inFront ? Math.max(size, least) : 9000;
      if (x < -r * 1.3 - 20 || x > W + r * 1.3 + 20 || y < -r * 1.3 - 20 || y > H + r * 1.3 + 20) {
        if (!close) continue;
      }
      const bodyFrame = b.id === 'earth' ? places.earth.frame : after(E, aboutY(sec * 0.05));
      chip.same = { ...chip.same, lamp: light };
      const angular = close ? (focal * b.r) / Math.sqrt(Math.max(1, far * far - b.r * b.r)) : r;
      chip.square(ball, {
        kind: b.kind,
        near: close && b.kind !== 1 ? 1 : 0,
        mid: [x, y, close ? Math.min(20000, angular * (far / Math.max(-b.at[2], far * 0.2))) : r],
        c0: times(b.at, 1 / b.r),
        body: after(V, bodyFrame),
        wash: b.wash,
        fade: b.there,
        ...(b.id === 'sun' ? face('sun') : PLAIN),
        ...(b.kind === 4 ? Earth.ground(ago) : { heat: 0, wet: 0, frostN: 90, frostS: 90, frostly: 0 }),
      });
      if (b.id === 'earth' && size > 26 && inFront) {
        const v = now.speed(Math.max(ago, 0));
        earth.draw({
          view: V,
          frame: places.earth.frame,
          mid: b.at,
          size: angular,
          ago: Math.max(ago, 0),
          soft: clamp(running || held ? v * 0.3 : 1, 1, 14),
          lens,
          fade: smooth(26, 60, size),
        });
      }
      if (b.id === 'earth' && ago > MEET - 4e6 && ago < MEET + 2e6 && h < 1e9) {
        const e = turned(back(places.earth.frame), from('earth'));
        const eview = after(V, places.earth.frame);
        const u = smooth(MEET + 1.6e6, MEET, ago);
        if (ago > MEET - 5e4) {
          // it comes in from the right and a little from above, and strikes the edge
          const t = add(b.at, times([0.95 + 2.7 * (1 - u), 0.6 + 1.1 * (1 - u), 0.5], 6.371e6));
          if (t[2] < 0)
            chip.square(ball, {
              kind: 4,
              near: 0,
              mid: [...page(t), (3.4e6 * focal) / -t[2]],
              c0: [0, 0, 1],
              body: after(V, aboutY(1.2)),
              wash: inks.ochre!,
              fade: smooth(MEET - 5e4, MEET, ago),
              ...PLAIN,
              ...Earth.ground(4.5e9),
            });
        }
        if (ago < MEET) {
          const heat = smooth(MEET - 2.4e6, MEET, ago);
          sky.strokes(
            ring(sec, heat, e),
            eview,
            e,
            6.371e6,
            smooth(MEET - 4e6, MEET - 2e6, ago) * smooth(MEET, MEET - 1e5, ago),
            { most: 60 },
          );
        }
      }
      const go =
        b.id === 'sun' || b.id === 'earth' || b.id === 'moon' ? () => go_(b.id as PlaceId) : undefined;
      const rank = b.id === 'sun' ? 9 : b.id === 'earth' ? 8 : b.id === 'moon' ? 5 : b.kind === 3 ? 6 : 4;
      const wanted_ =
        b.id === 'moon'
          ? smooth(8.0, 8.4, Math.log10(h)) * smooth(10.4, 10, Math.log10(h))
          : b.id === 'sun'
            ? 1
            : smooth(8.5, 9, Math.log10(h)) * smooth(15.4, 14.8, Math.log10(h));
      const hidden =
        b.id !== 'sun' &&
        b.at[2] < sunAt[2] &&
        Math.hypot(x - page(sunAt)[0], y - page(sunAt)[1]) < (sunR * focal) / -sunAt[2] + 6;
      if (wanted_ > 0.5 && !hidden && b.id !== (h < 3e8 ? at : ''))
        name({ key: b.id, text: b.name, v: b.at, r: b.r, rank, ...(go && { to: go }) });
    }
  } else if (h < 3e22 && (home || h > 3e19)) {
    if (ago < 4.568e9) name({ key: 'sun', text: 'The Sun', v: inView('sun'), rank: 8, to: () => go_('sun') });
    const v = inView('sun');
    if (v[2] < 0 && ago < 4.568e9)
      chip.square(ball, {
        kind: 1,
        near: 0,
        mid: [...page(v), 2.8],
        c0: [0, 0, 1],
        body: STILL,
        wash: inks.warm!,
        fade: smooth(8e22, 2e22, h),
        ...PLAIN,
        heat: 0,
        wet: 0,
        frostN: 90,
        frostS: 90,
        frostly: 0,
      });
  }

  // ---- the other stars that can be gone to
  for (const id of OTHERS) {
    const [low, high] = SIGHT[id];
    const v = inView(id);
    if (at === id && h < 1e18) round_(id, look, from(id));
    if (v[2] >= 0 || ago > lives[id].born || h < low || h > high || !(home || isStar(at))) continue;
    if (at === id && h < 1e18) continue;
    const { blue, red } = colour(kelvin(id, ago));
    chip.square(ball, { ...DOT, mid: [...page(v), 2.6], wash: inks.warm!, blue, red });
    name({ key: id, text: lives[id].name, v, rank: 7, to: () => go_(id) });
  }

  // ---- the middle of the galaxy
  const heart = from('black-hole');
  const here = at === 'black-hole';
  const lamp0 = chip.same.lamp;
  chip.same = { ...chip.same, lamp: [0, 0, 1] };
  if (here && h < 1e17) {
    const v = inView('black-hole');
    sky.heart(
      look,
      { mid: page(v), off: heart, back: inv },
      gasTime,
      smooth(1.32e10, 1.2e10, ago),
      inside * (dark ? 0.8 : 0.5),
    );
    for (const s of sky.swarm(look, heart, 2026 - ago)) {
      const p = turned(V, add(s.at, heart, -1));
      if (h < 2.5e15) name({ key: s.name, text: s.name, v: p, rank: s.name === 'S2' ? 6 : 2, size: 14 });
    }
  }
  chip.same = { ...chip.same, lamp: lamp0! };
  if (h > (here ? 6e13 : 3e19) && h < 1e23)
    name({
      key: 'black-hole',
      text: 'Sagittarius A*',
      v: inView('black-hole'),
      rank: 9,
      to: () => go_('black-hole'),
    });
  if (h > 8e22)
    name({ key: 'galaxy', text: 'The Milky Way', v: inView('galaxy'), rank: 9, to: () => go_('galaxy') });

  // ---- whoever else is on the Earth
  said = undefined;
  if (at === 'earth' && h < 3e8) {
    const seen = view(dt);
    const e = turned(back(places.earth.frame), from('earth'));
    const lines: number[] = [];
    for (const g of guests) {
      const s = g.show(seen);
      list.push(...(s.names ?? []));
      said ??= s.heading;
      for (const l of s.strokes ?? []) {
        const [a, b] = [local(...l.from), local(...l.to)];
        if (Math.min(dot(a, e), dot(b, e)) < places.earth.radius) continue;
        const d = add(b, a, -1);
        const long = Math.max(1e-9, Math.hypot(...d));
        const heat = l.pen === undefined ? -1 : l.pen === 'hi' ? 2 : l.pen;
        lines.push(...times(add(a, b), 0.5), ...times(d, 1 / long), long / 2, l.wide, l.dark, heat);
      }
    }
    sky.onGround(lines, after(V, places.earth.frame), e);
  }

  // ---- nations
  if (at === 'earth' && lens !== 'land' && h < 6e7) {
    const e = turned(back(places.earth.frame), from('earth'));
    const R = places.earth.radius;
    const e1 = times(e, 1 / R);
    const mpp = h / focal;
    for (const l of earth.labels(ago)) {
      const u = local(l.lon, l.lat);
      const front = dot(u, unit(e1));
      if (dot(u, e1) < 1.03) continue;
      const wide = (l.wide * 111000) / mpp;
      const text = polities[l.id]!.name;
      const tilt = clamp(front * 1.3 - 0.15, 0.2, 1);
      const size = clamp((wide * tilt * 1.35) / Math.max(7, text.length), 0, phone ? 21 : 27);
      const big = Math.sqrt(l.area) * (111000 / mpp);
      if (size < 8 && big < 44) continue;
      const v = turned(V, add(times(turned(places.earth.frame, u), R), from('earth'), -1));
      if (v[2] >= 0) continue;
      const [x, y] = page(v);
      list.push({
        key: `n${l.id}`,
        text,
        x,
        y,
        size: Math.max(phone ? 13 : 13.5, size),
        rank: Math.sqrt(l.area) * (l.id === earth.chosen ? 99 : 1),
        to: () => choose(l.id),
        spread: size > 17 ? 0.12 : 0,
      });
    }
  }
  shown = list;
  const boxes = [
    ...document.querySelectorAll(
      '#here h2, #here p, #places, #date b, #date span, #lens:not([hidden]), #foot, #side',
    ),
  ].map((x) => {
    const b = x.getBoundingClientRect();
    return { x: b.x - 6, y: b.y - 3, w: b.width + 12, h: b.height + 6 };
  });
  names.draw(shown, boxes, { w: W, h: H, dpr: sharp, ink: words.ink, paper: words.paper, dt });
  tape.draw({
    line,
    ago,
    first: youngest(),
    last: BANG,
    speed: now.speed,
    marks: marksHere(),
    ink: words.ink,
    muted: words.ink,
    hi: words.hi,
    dpr: Math.min(devicePixelRatio || 1, 2),
  });
}
const marksHere = (): { at: number; name: string }[] => [];

// ------------------------------------------------------------------------------------------------------------- the words
const write = (q: string, text: string): void => {
  const el = $(q);
  if (el.textContent !== text) el.textContent = text;
};
let acted = 0;
function heading(): { name: string; say: string } {
  const h = eye.high;
  const at = eye.place.id;
  if (said && !eye.trip) return said;
  if (h > 7e22)
    return { name: 'The universe', say: say(moments.universe, ago, 2e8) || 'Each stroke is a galaxy.' };
  if (h > 2e18 || at === 'galaxy')
    return {
      name: 'The Milky Way',
      say:
        isHome(at) && ago > 4.62e9 && ago < 9e9
          ? 'The Sun and the Earth have not been made yet.'
          : ago > 1.36e10
            ? 'It has not been made yet.'
            : say(moments.galaxy, ago, 1e8),
    };
  if (at === 'black-hole') {
    if (h > 3e12)
      return {
        name: 'Sagittarius A*',
        say:
          ago > 6e6
            ? 'A black hole in the middle of the galaxy. The stars near it now are too young to be there yet.'
            : 'A black hole as heavy as four million Suns. Each path has been measured.',
      };
    return {
      name: 'Sagittarius A*',
      say: 'Its pull bends light, so the far side of the ring of gas is seen above the hole. The gas is drawn thinner than it is.',
    };
  }
  if (isStar(at) && (at !== 'sun' || ago < 4.5665e9)) {
    if (ago > lives[at].born) return { name: lives[at].name, say: 'It has not been made yet.' };
    return { name: lives[at].name, say: sayOf(at, ago) };
  }
  if (ago > 4.6e9 && h < 2e18) return { name: 'Empty space', say: 'The Sun has not been made yet.' };
  if (at === 'moon' && h < 3e8)
    return { name: 'The Moon', say: ago > 4.5e9 ? 'It has not been made yet.' : '' };
  if (at === 'earth' && h < 3e8) {
    if (ago > 4.567e9) return { name: 'The Earth', say: 'It has not been made yet.' };
    const c = earth.chosen >= 0 ? polities[earth.chosen] : undefined;
    if (c && lens !== 'land' && ago < FIRST_STATE)
      return {
        name: 'The Earth',
        say: `${c.name}, ${sayWhen(2026 - c.from, 1)} to ${c.to >= 2025 ? 'today' : sayWhen(2026 - c.to, 1)}.`,
      };
    if (ago < PEOPLE && lens !== 'land')
      return {
        name: 'The Earth',
        say:
          ago > FIRST_STATE
            ? 'People begin to farm. Each small mark is land that is ploughed or grazed.'
            : 'States come and go. Historians dispute many of these borders.',
      };
    if (ago > 1.8e9 && ago < 4.3e9)
      return {
        name: 'The Earth',
        say: `${say(moments.earth, ago, 2e7)} Nobody knows where the land lay this long ago.`.trim(),
      };
    return { name: 'The Earth', say: say(moments.earth, ago, Math.min(2e7, ago * 0.1)) };
  }
  return {
    name: h < 5e10 ? 'The Earth and the Moon' : 'The Solar System',
    say:
      ago < -1e5
        ? sayOf('sun', ago)
        : ago > 4.3e9
          ? say(moments.sun, ago, 1e5)
          : 'The distances are true. The planets are too small to see, so each is drawn as a dot.',
  };
}
/** What can be gone to. Things of one kind stand together, and are only listed when one of them is held. */
const LIST: readonly (readonly [
  text: string,
  to: PlaceId,
  more?: readonly (readonly [string, PlaceId])[],
])[] = [
  ['The universe', 'universe'],
  ['The Milky Way', 'galaxy'],
  ['A black hole', 'black-hole'],
  [
    'Stars',
    'sun',
    [
      ['The Sun', 'sun'],
      ['A supergiant', 'supergiant'],
      ['A red dwarf', 'red-dwarf'],
      ['A neutron star', 'neutron-star'],
    ],
  ],
  ['The Solar System', 'solar-system'],
  ['The Earth', 'earth'],
];
const nav = $('#places');
const press = (text: string, id: PlaceId): HTMLButtonElement => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = text;
  b.addEventListener('click', () => go_(id));
  return b;
};
const kinds = LIST.map(([text, id, more]) => {
  const b = press(text, id);
  nav.append(b);
  if (!more) return { ids: [id], b, each: [] };
  const box = document.createElement('div');
  const each = more.map(([t, i]) => ({ id: i, b: press(t, i) }));
  box.append(...each.map((e) => e.b));
  nav.append(box);
  return { ids: more.map((m) => m[1]), b, box, each };
});
const lensNav = $('#lens');
for (const [id, text] of [
  ['all', 'Everything'],
  ['land', 'Land'],
  ['nations', 'Nations'],
] as const) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.id = id;
  b.textContent = text;
  b.addEventListener('click', () => {
    lens = id;
    // the lens changes what is shown and how fast time goes, and never the date
    ruled = '';
  });
  lensNav.append(b);
}
function tell(): void {
  const w = heading();
  write('#here h2', w.name);
  write('#here .say', eye.trip ? '' : w.say);
  write(
    '#here .touch',
    acted > 2 || eye.trip
      ? ''
      : phone
        ? 'Drag to turn it. Pinch to come closer. Drag the line below to move through time.'
        : 'Drag to turn it. Scroll to come closer. Drag the line below to move through time.',
  );
  const v = now.speed(Math.max(ago, youngest()));
  write('#date b', sayWhen(ago, sweep ? Math.max(v, ago / 50) : v));
  write('#date span', saySpeed(v));
  write('#run', running ? 'Hold time' : 'Let time run');
  const at = eye.trip
    ? eye.trip.to
    : eye.high > 7e22
      ? 'universe'
      : eye.high > 2e18 && eye.place.id !== 'galaxy'
        ? 'galaxy'
        : eye.place.id;
  const id = at === 'moon' ? 'earth' : at;
  for (const k of kinds) {
    const on = k.ids.includes(id);
    k.b.setAttribute('aria-pressed', String(on));
    if (k.box) k.box.hidden = !on;
    for (const e of k.each) e.b.setAttribute('aria-pressed', String(e.id === id));
  }
  lensNav.hidden = !(ago < 1e6 && eye.place.id === 'earth' && eye.high < 3e8 && !eye.trip);
  for (const b of lensNav.children)
    b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.id === lens));
  $('#tape').setAttribute('aria-valuetext', $('#date b').textContent ?? '');
}

// ----------------------------------------------------------------------------------------------------------- the journeys
interface Going {
  readonly ago?: number;
  readonly high?: number;
  readonly view?: Mat;
  readonly run?: boolean;
}
let runNext = false;
/** The one way to get anywhere. The names in the sky use it, and so do the list and the mini-map. */
function go_(id: PlaceId, how: Going = {}): void {
  const to = how.ago ?? fitting(id, ago);
  place();
  earth.chosen = -1;
  eye.stand = standing(id, to);
  eye.go(id, where, { high: how.high ?? eye.stand, ...(how.view && { view: how.view }) });
  sweep = Math.abs(to - ago) > 1e-6 ? { from: ago, to } : undefined;
  running = false;
  runNext = how.run ?? true;
  acted++;
  if (still.matches) step(20);
}
/** The moment to arrive at, when none was asked for: the same one, unless there would be nothing there to see. */
function fitting(id: PlaceId, t: number): number {
  if (id === 'solar-system') return t > 4.6e9 || t < 4.3e9 ? 4.5681e9 : t;
  if (id === 'sun') return t > 4.55e9 || Math.abs(t) < 4e9 ? 3e8 : t;
  if (id === 'supergiant') return 1.05e6;
  if (id === 'red-dwarf') return 1e8;
  if (id === 'neutron-star') return 1700;
  if (id === 'earth') return t > 4.49e9 ? START : t < 1 ? 526 : t;
  if (id === 'black-hole') return t > 6e6 || t < 1 ? present() : t;
  if (id === 'moon') return t > 4.49e9 ? 4e9 : t;
  return t < 1e8 ? (id === 'universe' ? 1.36e10 : 1.3e10) : t;
}
const bend = (x: number): number => Math.asinh(x * 20);
const unbend = (x: number): number => Math.sinh(x) / 20;

// ------------------------------------------------------------------------------------------------------------ the reader
const points = new Map<number, { x: number; y: number; sx: number; sy: number; moved: boolean; t: number }>();
let held = false;
let pinch = 0;
let flick: [number, number] = [0, 0];
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  points.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY,
    sx: e.clientX,
    sy: e.clientY,
    moved: false,
    t: performance.now(),
  });
  eye.spin = [0, 0];
  flick = [0, 0];
  pinch = 0;
});
/** Comes closer to what is under the hand, and not only to the middle. */
function toward(by: number, x: number, y: number): void {
  const before = eye.want;
  eye.zoom(by);
  const k = eye.want / before;
  if (eye.place.id === 'earth' && eye.high < 5e7 && k !== 1) {
    pull[0] += (x - mid[0]) * (1 - 1 / k) * k;
    pull[1] += (y - mid[1]) * (1 - 1 / k) * k;
  }
}
/** How much further the ground has to come so that the place under the hand stays there, while the eye catches up. */
const pull: [number, number] = [0, 0];
canvas.addEventListener('pointermove', (e) => {
  const p = points.get(e.pointerId);
  if (!p) return;
  const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
  if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 5) p.moved = true;
  if (points.size === 1 && p.moved) {
    eye.drag(dx, dy, focal);
    const dt = Math.max(8, performance.now() - p.t);
    flick = [mix(flick[0], (dx / dt) * 1000, 0.4), mix(flick[1], (dy / dt) * 1000, 0.4)];
  }
  [p.x, p.y, p.t] = [e.clientX, e.clientY, performance.now()];
  if (points.size === 2) {
    const [a, b] = [...points.values()] as [typeof p, typeof p];
    a.moved = b.moved = true;
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    eye.drag(dx / 2, dy / 2, focal);
    if (pinch) toward((pinch / d) ** 1.25, (a.x + b.x) / 2, (a.y + b.y) / 2);
    pinch = d;
  }
});
let tapped = 0;
const up = (e: PointerEvent): void => {
  const p = points.get(e.pointerId);
  points.delete(e.pointerId);
  pinch = 0;
  if (!p) return;
  if (p.moved) {
    acted++;
    if (!points.size && performance.now() - p.t < 60 && !still.matches) {
      const k = Math.min(eye.high / (focal * (eye.place.radius || 1e-9)), 0.0055);
      eye.spin = [-flick[0] * k, -flick[1] * k];
    }
    return;
  }
  if (e.type !== 'pointerup' || points.size) return;
  const to = names.at(p.x, p.y);
  if (to) {
    to();
    return;
  }
  if (performance.now() - tapped < 320) {
    toward(0.4, p.x, p.y);
    tapped = 0;
    return;
  }
  tapped = performance.now();
  const spot = ground(p.x, p.y);
  if (spot && guests.some((g) => g.touch?.(view(), p.x, p.y))) return;
  if (spot && lens !== 'land') earth.who(spot[0], spot[1], ago);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    acted += 0.1;
    toward(
      Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -140, 140) * (e.ctrlKey ? 0.012 : 0.0028)),
      e.clientX,
      e.clientY,
    );
  },
  { passive: false },
);
/** The longitude and latitude at a point of the page, if the Earth is there. */
function ground(x: number, y: number): [number, number] | undefined {
  if (eye.place.id !== 'earth' || eye.high > 3e8) return undefined;
  const d = unit(turned(back(eye.view), [(x - mid[0]) / focal, (mid[1] - y) / focal, -1]));
  const e = eye.from('earth', where);
  const R = places.earth.radius;
  const b = dot(e, d);
  const q = b * b - dot(e, e) + R * R;
  if (q < 0) return undefined;
  const p = turned(back(places.earth.frame), unit(add(e, d, -b - Math.sqrt(q))));
  return [(Math.atan2(-p[2], p[0]) * 180) / Math.PI, (Math.asin(clamp(p[1], -1, 1)) * 180) / Math.PI];
}
function choose(id: number): void {
  earth.chosen = id === earth.chosen ? -1 : id;
}
earth.onwho = choose;
const timeline = $('#tape');
let tug: { x: number; t: number; v: number; ran: boolean } | undefined;
let glide = 0;
const toTime = (seconds: number): void => {
  ago = clamp(line.ago(line.seconds(ago) + seconds), youngest(), BANG);
};
timeline.addEventListener('pointerdown', (e) => {
  if (eye.trip) return;
  timeline.setPointerCapture(e.pointerId);
  tug = { x: e.clientX, t: performance.now(), v: 0, ran: running };
  running = false;
  held = true;
  glide = 0;
  acted++;
});
timeline.addEventListener('pointermove', (e) => {
  if (!tug) return;
  const t = performance.now();
  const d = (e.clientX - tug.x) / SECOND;
  toTime(d);
  tug.v = mix(tug.v, (d / Math.max(8, t - tug.t)) * 1000, 0.4);
  [tug.x, tug.t] = [e.clientX, t];
});
const letGo = (): void => {
  if (!tug) return;
  if (performance.now() - tug.t < 60 && !still.matches) glide = tug.v;
  running = tug.ran;
  tug = undefined;
  held = false;
};
timeline.addEventListener('pointerup', letGo);
timeline.addEventListener('pointercancel', letGo);
$('#run').addEventListener('click', () => {
  glide = 0;
  if (!running && ago <= youngest() + 1e-9) {
    // from the end there is only the way back, so it begins again where this view has something to tell
    const id = eye.place.id;
    ago =
      eye.high > 7e22
        ? BANG
        : eye.high > 2e18
          ? 1.36e10
          : id === 'earth'
            ? lens === 'nations'
              ? 5425
              : BANG
            : isHome(id) || isStar(id)
              ? (isStar(id) ? lives[id].born : 4.6e9) * 1.02
              : 60;
  }
  running = !running;
});
addEventListener('keydown', (e) => {
  if (!map_open && !eye.trip) {
    const by = { ArrowLeft: [0.09, 0], ArrowRight: [-0.09, 0], ArrowUp: [0, 0.09], ArrowDown: [0, -0.09] }[
      e.key
    ];
    if (document.activeElement === timeline && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'))
      toTime(e.key === 'ArrowLeft' ? 0.5 : -0.5);
    else if (by)
      eye.turn(-by[0]! * Math.min(1, eye.high / 1e7 || 1), -by[1]! * Math.min(1, eye.high / 1e7 || 1));
    else if (e.key === '+' || e.key === '=') eye.zoom(0.75);
    else if (e.key === '-') eye.zoom(1.33);
    else if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') $('#run').click();
    else return;
    e.preventDefault();
  } else if (e.key === 'Escape' && map_open) shutMap();
});

// ---------------------------------------------------------------------------------------------------------- the mini-map
interface Mini {
  clock: { ago: number; set(ago: number): void; stop(): void };
  follow(story: string, thing?: string): void;
}
let map: Mini | undefined;
let map_open = false;
/** Where each thing on the map is in the world. `ago` says when, if the map's own date would show nothing. */
const LEADS: Record<string, { to: PlaceId; high?: number; ago?: (t: number) => number; lens?: Lens }> = {
  Galaxy: { to: 'galaxy' },
  'Solar System': { to: 'solar-system', ago: (t) => clamp(t, 0, 4.5681e9) },
  Earth: { to: 'earth', ago: (t) => clamp(t, 0, 4.56e9) },
  City: { to: 'earth', high: 3.2e6, ago: (t) => clamp(t, 0, 5000), lens: 'all' },
  Dinosaur: { to: 'earth', ago: (t) => clamp(t, 6.7e7, 2.3e8), lens: 'land' },
};
async function openMap(): Promise<void> {
  $('#mini').hidden = false;
  map_open = true;
  setTimeout(() => root.classList.add('map'), 20);
  rest(false);
  if (!map) {
    await import('../../world/src/main.ts');
    map = (window as unknown as { world: Mini }).world;
    new MutationObserver(() => offer()).observe($('#about'), {
      subtree: true,
      childList: true,
      characterData: true,
    });
  }
  map.clock.stop();
  map.clock.set(clamp(ago, 0, 1.37e10));
  map.follow('', eye.high > 2e18 ? 'galaxy' : eye.place.id === 'earth' ? 'earth' : 'system');
  offer();
}
function shutMap(): void {
  root.classList.remove('map');
  map_open = false;
  before = performance.now();
  nextFrame(frame);
  setTimeout(() => {
    if (map_open) return;
    $('#mini').hidden = true;
    rest(true);
  }, 480);
}
const offer = (): void => {
  $('#go').hidden = !LEADS[$('#about h2').textContent ?? ''];
};
$('#tomap').addEventListener('click', () => void openMap());
$('#close').addEventListener('click', shutMap);
$('#go').addEventListener('click', () => {
  const lead = LEADS[$('#about h2').textContent ?? ''];
  if (!lead || !map) return;
  const t = map.clock.ago;
  if (lead.lens) lens = lead.lens;
  shutMap();
  const view = lead.high ? facing(places.earth, 0.62, 0.58) : undefined;
  go_(lead.to, {
    ago: lead.ago ? lead.ago(t) : t,
    ...(lead.high && { high: lead.high }),
    ...(view && { view }),
  });
});

// --------------------------------------------------------------------------------------------------------------- the beat
let before = 0;
let stopped = false;
const took: number[] = [];
function step(dt: number): void {
  sec += dt;
  if (!eye.trip) eye.follow(standing(eye.place.id, ago), closest(eye.place.id, ago));
  if (eye.trip) {
    place();
    const u = eye.step(dt, where);
    if (sweep) {
      const k = smooth(0.12, 0.9, u);
      ago = u >= 1 ? sweep.to : unbend(mix(bend(sweep.from), bend(sweep.to), k));
    }
    if (u >= 1) {
      sweep = undefined;
      running = runNext && ago > youngest();
    }
  } else {
    const h0 = eye.high;
    eye.step(dt, where);
    // the ground moves as the eye comes nearer, so that what was under the hand stays under it
    if (Math.abs(pull[0]) + Math.abs(pull[1]) > 0.01) {
      const left =
        Math.abs(Math.log(eye.want / h0)) > 1e-5
          ? clamp(Math.log(eye.high / h0) / Math.log(eye.want / h0))
          : 1;
      eye.drag(pull[0] * left * (eye.want / eye.high), pull[1] * left * (eye.want / eye.high), focal);
      pull[0] *= 1 - left;
      pull[1] *= 1 - left;
    }
  }
  rule();
  if (running && !eye.trip && (stopped || eye.place.id !== 'earth' || eye.high > 3e8 || earth.loaded(ago))) {
    ago = Math.max(youngest(), ago - (now.speed(ago) * dt) / (1 + (eye.behind / 0.8) ** 2));
    if (ago <= youngest()) running = false;
  }
  if (glide) {
    toTime(glide * dt);
    glide *= Math.exp(-dt * 3);
    if (Math.abs(glide) < 0.02) glide = 0;
  }
  if (ago < youngest()) ago = Math.min(youngest(), ago - Math.min(-1e-9, ago * dt * 3));
  galaxyTurn.step(dt, 0.1);
  for (const [i, p] of planetTurn.entries()) p.step(dt, 0.5 / (1 + i * 0.32));
  moonTurn.step(dt, 0.12);
  // the gas round the hole keeps going at least slowly, and never too fast to follow
  const crossing = HOLE / 2 / 2.998e8 / 3.15576e7;
  gasTime += clamp(running ? (now.speed(ago) / crossing) * dt : 0, 5 * dt, 26 * dt);
  place();
}
function frame(t: number): void {
  if (stopped || map_open) return;
  const dt = Math.min(0.05, Math.max(0.001, (t - before) / 1000));
  if (before) took.push(t - before);
  before = t;
  step(dt);
  draw(dt);
  tell();
  if (took.length > 90) {
    const m = took.splice(0).sort((a, b) => a - b)[45]!;
    if (m > 27 && sharp > 1) sharp = Math.max(1, sharp - 0.25);
  }
  nextFrame(frame);
}
place();
for (const g of guests) g.wake?.(world);
eye.high = 6e7;
eye.stand = standing('earth', START);
eye.settle();
rule();
earth.wake();
rest(true);
void Promise.all(
  ['400 16px "TS Caps"', 'italic 400 14px "TS Small"', '400 17px "TS Small"', '400 30px "TS Display"'].map(
    (f) => document.fonts.load(f),
  ),
).then(() => {
  place();
  go_('earth', { ago: START });
  acted = 0;
  nextFrame(frame);
});
/** For looking at a moment without waiting for it. */
Object.assign(window, {
  universe: {
    eye,
    earth,
    go: go_,
    stop: () => {
      stopped = true;
    },
    async at(
      id: PlaceId,
      high: number,
      when: number,
      o: { along?: number; above?: number; lens?: Lens; lon?: number; lat?: number; run?: number } = {},
    ) {
      stopped = true;
      lens = o.lens ?? 'all';
      eye.trip = undefined;
      sweep = undefined;
      eye.place = places[id];
      eye.off = [0, 0, 0];
      ago = when;
      eye.stand = standing(id, ago);
      eye.high = eye.want = high || eye.stand;
      eye.settle();
      const p = places[id];
      eye.view = facing(
        p,
        o.lon === undefined ? (o.along ?? p.from[0]) : (o.lon * Math.PI) / 180,
        o.lat === undefined ? (o.above ?? p.from[1]) : (o.lat * Math.PI) / 180,
      );
      ago = when;
      acted = 9;
      running = false;
      for (let i = 0; i < 4; i++) step(1 / 30);
      draw(1);
      for (let i = 0; i < 100 && id === 'earth' && !earth.loaded(ago); i++)
        await new Promise((r) => setTimeout(r, 100));
      running = true;
      for (let i = 0; i < (o.run ?? 0) * 30; i++) step(1 / 30);
      const v = now.speed(ago);
      ago = o.run ? ago : when;
      draw(1);
      draw(1);
      tell();
      running = false;
      return { ago, speed: v, high: eye.high };
    },
    /** Lets time run from a moment, without drawing it, and says what is seen every other second. */
    play(id: PlaceId, from: number, most = 600): string[] {
      stopped = true;
      eye.trip = undefined;
      eye.place = places[id];
      ago = from;
      eye.stand = standing(id, ago);
      eye.high = eye.stand;
      eye.settle();
      running = true;
      const out: string[] = [];
      let t = 0;
      for (; t < most && running; t += 1 / 30) {
        step(1 / 30);
        if (Math.floor(t / 2) !== Math.floor((t - 1 / 30) / 2))
          out.push(
            `${t.toFixed(0)}s ${sayWhen(ago, now.speed(ago))} ${eye.high.toExponential(1)} ${heading().name}: ${heading().say}`,
          );
      }
      return [...out, `${t.toFixed(0)}s end`];
    },
    seconds: (a: number, b: number) => line.seconds(a) - line.seconds(b),
    state: () => ({
      ago,
      high: eye.high,
      place: eye.place.id,
      trip: eye.trip?.t,
      running,
      sharp,
      speed: now.speed(ago),
    }),
  },
});
