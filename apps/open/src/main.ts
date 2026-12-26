import '../../world/src/main.ts';
import './style.css';
import { things } from '@hkp/assets/solid';
import { clamp, mix, sayAgo } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import {
  aboutX,
  aboutY,
  add,
  after,
  cross,
  dot,
  Engraver,
  type Mat,
  STILL,
  type Stand,
  times,
  turned,
  unit,
  type Vec,
} from '@hkp/solid';
import { worldMap } from '../../../packages/assets/src/solid/land.ts';
import { AHEAD, compass, direction, ground, R, RIGHT, SITE, UP } from './ground.ts';
import {
  BLOW,
  dateOn,
  day,
  ease,
  GM,
  LONG,
  molten,
  moonAway,
  oceans,
  PITCH,
  raining,
  say,
  smooth,
  THEN,
  UNIT,
  way,
} from './journey.ts';
import { Lava } from './lava.ts';
import { height, Loose, toward } from './loose.ts';
import { Painter, STROKE, type Values } from './painter.ts';
import { pieces, placed, type Seen, span } from './terrain.ts';
import { EACH, type Tile } from './tiles.ts';

const $ = <T extends HTMLElement>(q: string): T => document.querySelector<T>(q)!;
const root = document.documentElement.classList;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const ask = new URLSearchParams(location.search);

// ------------------------------------------------------------------------------------------------------------- the map
interface Mini {
  clock: { ago: number; set(ago: number): void; stop(): void };
  follow(story: string, thing?: string): void;
  stop(): void;
  run(seconds: number): void;
}
const system = things.find((x) => x.id === 'system')!;
const mini = (window as unknown as { world: Mini }).world;
/** What the map drew last where the Solar System stands, so that the way down begins with that very picture. */
let stood: Stand | undefined;
let mapSec = 20;
let hidden = false;
const drawPieces = system.pieces.bind(system);
Object.assign(system, {
  pieces: (seen: Parameters<typeof system.pieces>[0]) => {
    mapSec = seen.sec;
    return hidden ? [] : drawPieces(seen);
  },
});
const thing = Engraver.prototype.thing;
Engraver.prototype.thing = function (id, parts, stand) {
  if (id === 'system') stood = stand;
  thing.call(this, id, parts, stand);
};
const go = $<HTMLButtonElement>('#go');
go.replaceChildren(Object.assign(document.createElement('span'), { textContent: 'Take me there' }));
const title = $('#about h2');
const offer = (): void => {
  const on = ['Solar System', 'Earth'].includes(title.textContent ?? '') && mini.clock.ago < BLOW - 1e4;
  go.hidden = !on;
  root.toggle('offer', on);
};
new MutationObserver(offer).observe(document.body, { subtree: true, childList: true, characterData: true });

// ---------------------------------------------------------------------------------------------------------- the painter
const canvas = $<HTMLCanvasElement>('#world');
let painter: Painter | undefined;
const hex = (s: string): Vec =>
  [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16) / 255) as unknown as Vec;
let dark = false;
let inks: Record<string, Vec> = {};
function wear(): void {
  dark = document.documentElement.dataset.surface === 'board';
  const t = tokens[dark ? 'board' : 'paper'];
  inks = {
    paper: hex(t.paper),
    ink: hex(t.ink),
    sea: hex(t['th-sea']),
    life: hex(t['th-life']),
    ochre: hex(t['th-ochre']),
    matter: hex(t['th-matter']),
    warm: hex(t['th-warm']),
    ice: hex(dark ? '#dfe7e6' : '#ffffff'),
    deep: hex(dark ? '#8e3517' : '#b84e24'),
    hot: hex(dark ? '#e2743a' : '#e8833c'),
    core: hex(dark ? '#ffd990' : '#ffd878'),
  };
}
new MutationObserver(wear).observe(document.documentElement, { attributeFilter: ['data-surface'] });
wear();

// ------------------------------------------------------------------------------------------------- ground, made in time
const hands = Math.min(3, Math.max(1, (navigator.hardwareConcurrency || 4) - 2));
let workers: { w: Worker; busy: number }[] = [];
const coming = new Set<string>();
function hire(): void {
  if (workers.length) return;
  workers = Array.from({ length: hands }, () => {
    const o = { w: new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), busy: 0 };
    o.w.addEventListener('message', (e: MessageEvent<{ key: string; data: Float32Array | Uint8Array }>) => {
      o.busy--;
      coming.delete(e.data.key);
      if (e.data.key === 'block') {
        rock = e.data.data as Uint8Array;
        painter?.rock(rock);
      } else {
        const d = e.data.data as Float32Array;
        let [lo, hi] = [1e9, 0];
        for (let i = 12; i < d.length; i += EACH) {
          const h = Math.max(0, d[i]!, d[i + 2]!);
          if (h > hi) hi = h;
          if (h < lo) lo = h;
        }
        // finer ground can stand a little higher than what is seen of it from here
        const more = 0.4 + (hi - lo) * 0.15;
        span.set(e.data.key, [Math.max(0, lo - more), hi + more]);
        painter?.tile(e.data.key, d);
      }
    });
    return o;
  });
  workers[0]!.busy++;
  workers[0]!.w.postMessage('block');
}
let rock: Uint8Array | undefined;
function order(want: [Tile, number][]): void {
  want.sort((a, b) => a[1] - b[1]);
  for (const [t] of want) {
    if (coming.has(t.key)) continue;
    const o = workers.reduce((a, b) => (b.busy < a.busy ? b : a));
    if (o.busy >= 3) return;
    o.busy++;
    coming.add(t.key);
    o.w.postMessage(t);
  }
}

// ------------------------------------------------------------------------------------------------------- where we are
type Phase = 'map' | 'down' | 'here' | 'up';
let phase: Phase = 'map';
/** Seconds along the way down. All of the movement through scale is a function of this one number. */
let t = 0;
let ago = 0;
let from = 0;
/** Whether the reader has been to the ground, after which the date is theirs to move. */
let landed = false;
let arrived = 1e9;
let HIGH = way(13);
let sec = 0;
let orb = 20;
/** Angles gone through by the Earth's turning and by the Moon since the landing was planned. */
let spun = 0;
let moonGone = 0;
/** The sky is hurried by this much, and the freezing of the lava by that much. */
const SKY = 10;
const CRUST = 60;
let W = 1;
let H = 1;
let phone = false;
const look = { yaw: 0, pitch: 0, vy: 0, vp: 0 };
/** Metres walked from the site, forward and to the right, and the height of the ground there. */
const walk = { f: 0, r: 0, u: 2, goes: 0 };
const lava = new Lava();
const loose = new Loose();
loose.onstrike = (f, r, wide) => lava.strike(f, r, wide);

const site = compass(UP);
const TO_SUN = 80;
const D = Math.PI / 180;
/** The Moon as it stands over the site on arrival, seen from the middle of the Earth. */
const moonFirst = (() => {
  const [bearing, high] = [(SITE.bearing - 6) * D, 15 * D];
  const d = add(
    add(times(site.north, Math.cos(bearing) * Math.cos(high)), site.east, Math.sin(bearing) * Math.cos(high)),
    UP,
    Math.sin(high),
  );
  const far = moonAway(BLOW - THEN);
  const l = -R * Math.sin(high) + Math.sqrt(far * far - (R * Math.cos(high)) ** 2);
  return unit(add(times(UP, R), d, l));
})();
/** Over the ground that has the Sun high in the sky, some way from the site. */
const sunnyLocal = direction(4, SITE.lon - TO_SUN * 0.6);
const back = (m: Mat): Mat => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
const columns = (a: Vec, b: Vec, c: Vec): Mat => [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];
const slerp = (a: Vec, b: Vec, u: number): Vec => {
  const w = Math.acos(clamp(dot(a, b), -1, 1));
  if (w < 1e-5) return b;
  return unit(add(times(a, Math.sin((1 - u) * w)), b, Math.sin(u * w)));
};
const RADII = [2.44e6, 6.05e6, R, 3.39e6, 6.99e7, 5.82e7, 2.54e7, 2.46e7];
const TRUE = [0.387, 0.723, 1, 1.524, 5.2, 9.54, 19.2, 30.07].map((v) => v * 1.496e11);
const ORBITS = [0.115, 0.155, 0.2, 0.25, 0.345, 0.43, 0.5, 0.56];
const BODIES = [0.0085, 0.013, 0.0145, 0.011, 0.034, 0.029, 0.021, 0.02];
const WASHES = ['matter', 'ochre', 'sea', 'ochre', 'ochre', 'warm', 'sea', 'sea'] as const;
const DUST = Array.from({ length: 420 }, (_, i) => ({
  far: i % 5 === 0 ? 0.6 + 0.07 * Math.random() : 0.28 + 0.03 * Math.random(),
  true_: i % 5 === 0 ? (39 + 8 * Math.random()) * 1.496e11 : (2.1 + 1.2 * Math.random()) * 1.496e11,
  a: Math.random() * 7,
  y: (Math.random() - 0.5) * 0.04,
  size: Math.random(),
}));
const STARS = Array.from({ length: 1500 }, () => {
  const v: Vec = [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5];
  return { v: unit(v), size: Math.random() ** 5 };
}).map((s) => ({ v: times(s.v, 1e15), size: s.size }));

interface Scene {
  view: Mat;
  planet: Mat;
  eye: Vec;
  /** Every place below is measured from the eye. */
  sun: Vec;
  bodies: { at: Vec; r: number }[];
  moon: Vec;
  toSun: Vec;
  focal: number;
  centre: readonly [number, number];
  high: number;
  schematic: number;
}
const lensOf = (): number => (phone ? Math.min(1.02 * H, 1.4 * W) : Math.min(1.1 * H, 0.95 * W));
function scene(t: number, ago: number): Scene {
  const st = stood!;
  const T = st.turn;
  const real = smooth(1, 7.2, t);
  const place = (i: number): Vec => {
    const r = Math.exp(mix(Math.log(ORBITS[i]! * UNIT), Math.log(TRUE[i]!), real));
    const a = i * 2.1 + (orb * 0.028) / ORBITS[i]! ** 1.5;
    return [Math.cos(a) * r, 0, Math.sin(a) * r];
  };
  const earth = place(2);
  const s = unit(times(earth, -1));
  const axis = add([0, Math.cos(0.41), 0], cross(s, [0, 1, 0]), Math.sin(0.41));
  const planet = after(columns(s, axis, cross(s, axis)), aboutY((TO_SUN - SITE.lon) * D + spun));
  const still0 = after(columns(s, axis, cross(s, axis)), aboutY((TO_SUN - SITE.lon) * D));

  // the lens of the map is long, and the lens of the world is wide
  const wide = lensOf();
  const focal = Math.exp(mix(Math.log(5 * st.px), Math.log(wide), smooth(0.4, 7, t)));
  const first = 5 * UNIT;
  const high = (10 ** HIGH.at(t) * focal) / wide;
  const low = 1 - smooth(4.3, 6.4, Math.log10(high));

  // from the slant of the map to straight over the site, and then along the ground
  const w = ease(clamp((t - 13.2) / 7.4));
  const w0 = ease(clamp((t - 6.5) / 5.5));
  const stand = toward(walk.f * low, walk.r * low);
  const glide = (2 * high) / (1 + high / 1.2e6) / R;
  const nearLocal = unit(add(times(stand, Math.cos(glide)), AHEAD, -Math.sin(glide)));
  const up0: Vec = [T[3], T[4], T[5]];
  // on the way it swings past the side that the Sun shines on, where the lands can be seen going back
  const sunny = turned(planet, sunnyLocal);
  let n = slerp(slerp([T[6], T[7], T[8]], sunny, w0), turned(planet, nearLocal), w);
  const ahead = turned(planet, AHEAD);
  let U = add(times(up0, 1 - w), ahead, w);
  U = unit(add(U, n, -dot(U, n)));
  const spin = (v: Vec, k: Vec, a: number): Vec =>
    add(add(times(v, Math.cos(a)), cross(k, v), Math.sin(a)), k, dot(k, v) * (1 - Math.cos(a)));
  const afar = (1 - low) * smooth(0.8, 3, t);
  if (afar > 0.001) {
    // from far away a drag goes round the Earth, and close to it turns the head
    n = spin(n, U, -look.yaw * afar);
    const right = cross(U, n);
    n = spin(n, right, -look.pitch * afar);
    U = spin(U, right, -look.pitch * afar);
  }
  U = spin(U, n, -look.yaw * low);
  const psi = clamp(PITCH.at(Math.log10(high)) * D + look.pitch * low, 0, Math.PI * 0.97);
  const shake = loose.shake * low * 0.012;
  const psi2 = psi + shake * Math.sin(sec * 61);
  const fwd = add(times(n, -Math.cos(psi2)), U, Math.sin(psi2));
  const upv = add(times(U, Math.cos(psi2)), n, Math.sin(psi2));
  const right = cross(fwd, upv);
  const view: Mat = [...right, ...upv, ...times(fwd, -1)] as unknown as Mat;

  // the middle of what is looked at goes from the Sun to the Earth, no faster than the eye comes nearer
  const loose_ = (1 - smooth(0, 7, t)) * Math.min(1, high / first) ** 0.75;
  const floor = low > 0 ? walk.u * low : 0;
  const far = high + (R + floor) * smooth(3, 8, t);
  const fromEarth = add(times(earth, -loose_), n, far);
  const eye = turned(back(planet), fromEarth);
  const m1 = unit(cross(axis, turned(still0, moonFirst)));
  const m0 = turned(still0, moonFirst);
  const moon = add(times(m0, Math.cos(moonGone)), m1, Math.sin(moonGone));
  const see = (v: Vec): Vec => turned(view, add(v, fromEarth, -1));
  const abs = add(earth, fromEarth);
  const mid = [W / 2, H * (phone ? 0.46 : 0.5)] as const;
  const c = smooth(0.6, 7, t);
  return {
    view: after(view, planet),
    planet,
    eye,
    sun: turned(view, times(abs, -1)),
    bodies: ORBITS.map((_, i) => ({
      at: i === 2 ? see([0, 0, 0]) : turned(view, add(place(i), abs, -1)),
      r: Math.max(
        RADII[i]!,
        Math.exp(mix(Math.log(BODIES[i]! * UNIT), Math.log(RADII[i]!), smooth(0.8, 7.5, t))),
      ),
    })),
    moon: see(times(moon, moonAway(ago))),
    toSun: turned(back(planet), s),
    focal,
    centre: [mix(st.at[0], mid[0], c), mix(st.at[1], mid[1], c)],
    high,
    schematic: 1 - real,
  };
}

// ------------------------------------------------------------------------------------------------------------- one picture
const strokes = new Float32Array(6000 * STROKE);
let used = 0;
const stroke = (a: Vec, b: Vec, wide: number, dark_: number, heat = -1, tail = 0): void => {
  if (used >= 6000 || a[2] > -0.05 || b[2] > -0.05) return;
  strokes.set([...a, ...b, wide, dark_, heat, tail], used++ * STROKE);
};
let sharp = Math.min(devicePixelRatio || 1, 2);
/** Only making the ground ready, and drawing nothing. */
let dry = false;
let cost = { draw: 0, want: 0 };

function picture(): void {
  const S = scene(t, ago);
  const { focal, high } = S;
  const lens: [number, number, number, number] = [
    (2 * focal) / W,
    (2 * focal) / H,
    (S.centre[0] / W) * 2 - 1,
    1 - (S.centre[1] / H) * 2,
  ];
  const age = BLOW - ago;
  const old = smooth(3.7e9, 4.15e9, ago);
  const melt = molten(ago);
  const wet = old > 0 ? oceans(ago) * smooth(1.9e6, 2.3e6, age) : 1;
  const rain = raining(ago);
  const air = Math.exp(-high / 4.5e4);
  const thick = smooth(0.2, 0.8, air) * (0.86 + 0.14 * rain);
  const glow = clamp(melt * 1.15);
  const night = 1 - smooth(-0.1, 0.2, dot(S.toSun, unit(S.eye)));
  const near = Math.max(0.15, Math.min(high * 0.22, 4e8));
  const farthest = Math.sqrt(2 * R * high + high * high) * 1.15 + 3.6e5 + (high > 1e6 ? R : 0);
  const veil = smooth(0.15, 1.7, t);
  const p = painter!;
  p.colours = inks as Values;
  p.same = { lens, page: [W, H], near: [near, farthest], dpr: sharp, sec, dark: dark ? 1 : 0 };
  p.begin(W, H, sharp);
  const back_ = back(S.view);
  const upHere = unit(S.eye);
  const moonLocal = turned(back_, unit(S.moon));
  p.sky({
    back: back_,
    up: upHere,
    sun: S.toSun,
    moon: moonLocal,
    alt: high,
    air: old > 0 ? air * old : 0,
    veil,
    glow,
    wet: Math.max(wet, 0),
    rain,
  });
  used = 0;
  const V = S.view;
  const stars = veil * (1 - 0.92 * air * old * (1 - 0.35 * night));
  if (stars > 0.02) {
    const inertial = after(V, back(S.planet));
    for (const s of STARS) {
      const v = turned(inertial, s.v);
      if (v[2] < 0)
        stroke(v, [v[0] * 1.00001, v[1], v[2]], 0.9 + 1.6 * s.size, stars * (0.35 + 0.6 * s.size));
    }
  }
  // the lines the planets go along, which are for reading and are not there
  const lines = smooth(1.4, 3.2, t) * (1 - smooth(8, 9.6, t));
  if (lines > 0.01) {
    const inertial = after(V, back(S.planet));
    const sun = S.sun;
    for (let i = 0; i < 8; i++) {
      const r = Math.exp(mix(Math.log(ORBITS[i]! * UNIT), Math.log(TRUE[i]!), 1 - S.schematic));
      const n = 180;
      let a: Vec | undefined;
      for (let k = 0; k <= n; k++) {
        const w = (k / n) * Math.PI * 2;
        const b = add(sun, turned(inertial, [Math.cos(w) * r, 0, Math.sin(w) * r]));
        if (a) stroke(a, b, 0.8, lines * (i === 2 ? 0.75 : 0.36));
        a = b;
      }
    }
  }
  const dust = 1 - smooth(6.5, 8.5, t);
  if (dust > 0.01) {
    const inertial = after(V, back(S.planet));
    for (const d of DUST) {
      const r = Math.exp(mix(Math.log(d.far * UNIT), Math.log(d.true_), 1 - S.schematic));
      const a = d.a + (orb * 0.028) / d.far ** 1.5;
      const v = add(S.sun, turned(inertial, [Math.cos(a) * r, d.y * r, Math.sin(a) * r]));
      const l = r * 0.008 * (0.6 + d.size);
      stroke(v, add(v, turned(inertial, [-Math.sin(a) * l, 0, Math.cos(a) * l])), 1, dust * 0.7);
    }
    const px = 1 / (focal / -S.sun[2]);
    const size = Math.max(6.96e8, 0.058 * UNIT * Math.exp(-3.2 * (1 - S.schematic)) * (0.2 + 0.8));
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2 + orb * 0.03;
      const long = 0.01 + 0.009 * (i % 2) + 0.004 * Math.sin(sec * 2 + i * 2.4);
      const u: Vec = [Math.cos(a), Math.sin(a) * 0.95, 0];
      const k = Math.max(size, px * 2);
      stroke(add(S.sun, u, k * (1.3 - 0.0)), add(S.sun, u, k * (1.3 + (long * 2) / 0.058)), 1.1, dust);
    }
  }
  p.strokes(strokes, used, false);

  const put = (v: Vec, r: number, least: number): Vec => {
    const k = focal / -v[2];
    return [S.centre[0] + v[0] * k, S.centre[1] - v[1] * k, Math.max(r * k, least)];
  };
  const hazed = air * old;
  const ball = (
    v: Vec,
    r: number,
    least: number,
    kind: 0 | 1 | 2 | 3,
    wash: Vec,
    turn: Mat,
    more: Values = {},
  ): void => {
    if (v[2] >= 0) return;
    const at = put(v, r, least);
    if (at[0] < -at[2] || at[0] > W + at[2] || at[1] < -at[2] || at[1] > H + at[2]) return;
    p.ball(at, kind, unit(add(S.sun, v, -1)), turn, wash, {
      hotness: 0,
      pits: 0,
      fade: 1,
      haze: hazed * 0.5,
      ...more,
    });
  };
  const sunSize = mix(6.96e8, 0.058 * UNIT, S.schematic ** 3);
  ball(S.sun, sunSize * (1 + 0.35 * hazed), 2.2, 1, dark ? inks.warm! : inks.warm!, STILL);
  S.bodies.forEach((b, i) => {
    if (i !== 2)
      ball(
        b.at,
        b.r,
        1.7 * smooth(12, 8, t),
        i > 3 && i < 6 ? 3 : 0,
        inks[WASHES[i]!]!,
        after(back(S.planet), back_),
        { fade: smooth(13, 10, t) },
      );
  });
  // the ring of the one planet that everybody knows by it
  const saturn = S.bodies[5]!;
  const ringed = 1 - smooth(4.5, 7, t);
  if (ringed > 0.01) {
    used = 0;
    const inertial = after(V, back(S.planet));
    for (const k of [1.45, 1.8, 2.2]) {
      let a: Vec | undefined;
      for (let i = 0; i <= 36; i++) {
        const w = (i / 36) * Math.PI * 2;
        const [c, s] = [Math.cos(w) * k * saturn.r, Math.sin(w) * k * saturn.r];
        const b = add(saturn.at, turned(inertial, [c * 0.9, c * 0.43 - s * 0.18, s * 0.98]));
        const over = Math.sin(w) > 0 || k * Math.abs(Math.cos(w)) > 1;
        if (a && over) stroke(a, b, 1, ringed * 0.9);
        a = b;
      }
    }
    p.strokes(strokes, used, false);
  }
  const moonIn = -S.moon[2] > 0 && Math.hypot(...S.moon) < high + R;
  const moon = (): void =>
    ball(S.moon, 1.7374e6, 1.3, 2, inks.matter!, back(after(after(V, aboutY(-moonGone)), aboutX(0.7))), {
      hotness: clamp(0.25 + 0.75 * smooth(3e6, 1e3, age)) * old,
      pits: 1 - 0.8 * old,
      fade: smooth(8.5, 9.6, t),
    });
  if (!moonIn) moon();
  const earth = S.bodies[2]!;
  const size = put(earth.at, earth.r, 0)[2];
  const seen: Seen = {
    eye: S.eye,
    view: V,
    keen: phone ? 1.75 : 2.2,
    sides: [
      (-1 - lens[2]) / lens[0],
      (1 - lens[2]) / lens[0],
      (-1 - lens[3]) / lens[1],
      (1 - lens[3]) / lens[1],
    ],
  };
  if (t > 9.4 && painter!.held >= 24) {
    const { draw, want } = pieces(seen, (k) => p.has(k));
    order(want);
    cost = { draw: draw.length, want: want.length };
    if (dry) return;
    p.map(worldMap(Math.min(ago, 1.8e9), 400));
    const rings = new Float32Array(16);
    loose.rings.forEach((r, i) => {
      rings.set([r.f, r.r, r.at * 16, r.k * Math.exp(-r.at * 0.5)], i * 4);
    });
    const snow = smooth(7.25e8, 7.1e8, ago) * smooth(6.3e8, 6.4e8, ago);
    draw.sort((a, b) => a[1] - b[1]);
    p.land(
      {
        view: V,
        sun: S.toSun,
        moonAt: moonLocal,
        focal,
        alt: high,
        old,
        melt,
        wet,
        glow,
        thickAir: thick * old,
        frost: 0.12 + 0.9 * snow,
        live: smooth(5e4, 5e3, high),
        moonlit: 0.5,
        ring: rings,
        F_: AHEAD,
        R_: RIGHT,
      },
      draw.map(([tile]) => [tile.key, placed(tile, seen, { f: AHEAD, r: RIGHT, up: UP })] as const),
    );
  } else {
    if (workers.length) order(pieces(seen, (k) => p.has(k)).want);
    ball(earth.at, earth.r, 3.4 * (1 - S.schematic), 0, inks.sea!, after(back(S.planet), back_));
  }
  // while it is only a speck, a ring says which of the specks it is
  const mark = smooth(2.4, 4, t) * (1 - smooth(9, 11, t));
  if (mark > 0.01) {
    used = 0;
    const k = -earth.at[2] / focal;
    const r = (Math.max(size, 3) + 9) * k;
    let a: Vec | undefined;
    for (let i = 0; i <= 40; i++) {
      const w = (i / 40) * Math.PI * 2;
      const b = add(earth.at, [Math.cos(w) * r, Math.sin(w) * r, 0]);
      if (a) stroke(a, b, 1.1, mark);
      a = b;
    }
    p.strokes(strokes, used, false);
  }
  if (moonIn) moon();

  if (high < 2e5 && old > 0.5) {
    used = 0;
    const o = add(times(UP, R), S.eye, -1);
    const at = (f: number, r: number, u: number): Vec =>
      turned(V, [
        o[0] + AHEAD[0] * f + RIGHT[0] * r + UP[0] * (u - (f * f + r * r) / (2 * R)),
        o[1] + AHEAD[1] * f + RIGHT[1] * r + UP[1] * (u - (f * f + r * r) / (2 * R)),
        o[2] + AHEAD[2] * f + RIGHT[2] * r + UP[2] * (u - (f * f + r * r) / (2 * R)),
      ]);
    const k = smooth(2e5, 5e4, high);
    for (const b of loose.bits) {
      const a = at(b.f, b.r, b.u);
      if (a[2] > -0.3) continue;
      if (b.kind === 'steam') {
        // steam is drawn as short curls that grow as it thins
        const g = b.size * (1 + b.age * 0.16);
        const px = (g * focal) / -a[2];
        if (px < 1.5) continue;
        const fade = smooth(0, 2, b.age) * (1 - b.age / b.life) * k * 0.6;
        let c: Vec | undefined;
        for (let i = 0; i <= 7; i++) {
          const w = i * 0.62 + b.size + b.age * 0.12;
          const d: Vec = add(a, [
            Math.cos(w) * g * (0.5 + i * 0.06),
            Math.sin(w) * g * 0.42 * (0.5 + i * 0.06),
            0,
          ]);
          if (c) stroke(c, d, 1.1, fade);
          c = d;
        }
        continue;
      }
      const s = b.kind === 'rain' ? 0.05 : 0.055;
      const c = at(b.f + b.vf * s, b.r + b.vr * s, b.u + b.vu * s);
      const wide = clamp((b.size * focal) / -a[2], b.kind === 'rain' ? 0.6 : 1.1, 3.6);
      stroke(
        a,
        c,
        wide,
        (b.kind === 'rain' ? 0.45 : clamp((b.life - b.age) * 2)) * k,
        b.kind === 'rain' ? -1 : 0.12 + 0.85 * b.heat,
      );
    }
    for (const s of loose.falling) {
      const e = clamp(s.t);
      const back2 = clamp(e - 0.42);
      const v = (u: number): Vec =>
        at(mix(s.from[0], s.to[0], u), mix(s.from[1], s.to[1], u), mix(s.from[2], s.to[2], u));
      stroke(v(back2), v(e), 3.6, 0.95 * k, 0.55, 1);
      stroke(v(mix(back2, e, 0.6)), v(e), 2.2, k, 1, 0.8);
    }
    p.strokes(strokes, used, true);
  }
  p.tidy(phone ? 420 : 700);
}

// ------------------------------------------------------------------------------------------------------------- the words
const dateB = $('#date b');
const dateS = $('#date span');
const write = (el: HTMLElement, text: string): void => {
  if (el.textContent !== text) el.textContent = text;
};
const count = (n: number, figures = 2): string => {
  const s = 10 ** Math.max(0, Math.floor(Math.log10(n)) - figures + 1);
  const v = Math.round(n / s) * s;
  return v >= 1e6 ? `${Number((v / 1e6).toPrecision(figures))} million` : v.toLocaleString('en-GB');
};
const distance = (m: number): string => {
  if (m > 5e11) return `${count(m / 1.496e11)} times the distance to the Sun`;
  return m >= 950 ? `${count(m / 1000)} kilometres up` : `${count(Math.max(1, Math.round(m)))} metres up`;
};
const years = $('#years');
const [FIRST, LAST] = [3, 7.6];
const TICKS = [
  ['lava', FIRST],
  [innerWidth < 721 ? 'rain' : 'the first rain', Math.log10(2e6)],
  [innerWidth < 721 ? 'sea' : 'a hot sea', LAST],
] as const;
const knob = document.createElement('u');
years.append(knob);
for (const [text, x] of TICKS) {
  const [i, em] = [document.createElement('i'), document.createElement('em')];
  em.textContent = text;
  i.style.left = em.style.left = `${((x - FIRST) / (LAST - FIRST)) * 100}%`;
  years.append(i, em);
}
function words(): void {
  const age = BLOW - ago;
  const early = age > 0 && age < 9e7;
  write(
    dateB,
    early && t > 20
      ? `${count(age)} years after the Moon was made`
      : ago > 0.5 && ago < 5600
        ? `${count(ago)} years ago`
        : sayAgo(ago),
  );
  const high = 10 ** HIGH.at(t);
  const say2 = early && t > 20 ? `${sayAgo(ago)}, ` : '';
  write(dateS, `${say2}${distance(high)}`);
  const place = t < 8 ? 'The Solar System' : 'The Earth';
  write($('#here h2'), place);
  let line = '';
  if (t > 24 && early) line = say(ago);
  else if (t < 8)
    line = t > 3 ? 'The planets move out to their true distances. The ring marks the Earth.' : '';
  else if (phase === 'down') line = 'Going down, and back in time.';
  write($('#here .say'), line);
  write(
    $('#here .touch'),
    landed && t > 27
      ? phone
        ? 'Drag to look. Hold to walk. Tap the ground and a rock falls there. Pinch to rise.'
        : 'Drag to look. Hold, or use the arrow keys, to walk. Click the ground and a rock falls there. Scroll to rise.'
      : '',
  );
  write(
    $('#back'),
    phase === 'down' ? 'Go straight there' : phase === 'up' ? 'Going back' : 'Back to the map',
  );
  knob.style.left = `${clamp((Math.log10(Math.max(1, age)) - FIRST) / (LAST - FIRST)) * 100}%`;
  years.setAttribute('aria-valuetext', dateB.textContent ?? '');
  root.toggle('landed', landed && early);
  // what the hands can do is said once, and then the sky is left alone
  root.toggle('quiet', sec - arrived > 14);
}

// ------------------------------------------------------------------------------------------------------------ the reader
let after_ = 0;
let elapsed = 0;
function set(next: Phase): void {
  phase = next;
}
function start(): void {
  if (phase !== 'map' || !stood) return;
  if (title.textContent !== 'Solar System') {
    // the way down begins with the Solar System, so the map goes there first
    mini.follow('', 'system');
    setTimeout(start, 2300);
    return;
  }
  painter ??= make();
  hire();
  mini.clock.stop();
  from = ago = mini.clock.ago;
  t = 0;
  orb = mapSec;
  landed = false;
  arrived = 1e9;
  look.yaw = look.pitch = look.vy = look.vp = 0;
  walk.f = walk.r = 0;
  walk.u = Math.max(0, height(0, 0));
  spun = moonGone = 0;
  HIGH = way(Math.log10((UNIT * lensOf()) / stood.px));
  set('down');
  $('#open').hidden = false;
  root.add('away');
  if (!loose.bits.length) for (let i = 0; i < 900; i++) loose.step(1 / 30, 1, 0, [0, 0, 0]);
  loose.falling.length = loose.rings.length = 0;
  setTimeout(() => root.add('told'), 900);
  canvas.focus({ preventScroll: true });
  if (still.matches) t = LONG - 0.01;
  before = performance.now();
  requestAnimationFrame(frame);
}
function make(): Painter {
  const p = new Painter(canvas);
  p.onlost = () => {
    coming.clear();
    if (rock) p.rock(rock);
  };
  if (rock) p.rock(rock);
  return p;
}
go.addEventListener('click', start);
$('#back').addEventListener('click', () => {
  if (phase === 'down') t = Math.max(t, LONG - 7);
  else if (phase === 'here') set('up');
});

const held = new Map<
  number,
  { x: number; y: number; sx: number; sy: number; at: number; t0: number; moved: boolean }
>();
let pinch = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  held.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY,
    sx: e.clientX,
    sy: e.clientY,
    at: e.timeStamp,
    t0: performance.now(),
    moved: false,
  });
  look.vy = look.vp = 0;
  pinch = 0;
});
canvas.addEventListener('pointermove', (e) => {
  const g = held.get(e.pointerId);
  if (!g) return;
  const [dx, dy] = [e.clientX - g.x, e.clientY - g.y];
  if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 7) g.moved = true;
  const dt = Math.max(4, e.timeStamp - g.at) / 1000;
  g.x = e.clientX;
  g.y = e.clientY;
  g.at = e.timeStamp;
  if (held.size === 2) {
    const [a, b] = [...held.values()] as [typeof g, typeof g];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) rise(Math.log(pinch / d) * 3.4);
    pinch = d;
    a.moved = b.moved = true;
    return;
  }
  if (!g.moved) return;
  const k = 1.15 / Math.min(W, H, 900);
  look.yaw -= dx * k;
  look.pitch = clamp(look.pitch + dy * k, -1.5, 1.3);
  look.vy = mix(look.vy, (-dx * k) / dt, 0.4);
  look.vp = mix(look.vp, (dy * k) / dt, 0.4);
});
const lift = (e: PointerEvent): void => {
  const g = held.get(e.pointerId);
  held.delete(e.pointerId);
  pinch = 0;
  if (!g) return;
  if (e.timeStamp - g.at > 90) look.vy = look.vp = 0;
  if (!g.moved && e.type === 'pointerup' && performance.now() - g.t0 < 330) tap(e.clientX, e.clientY);
};
canvas.addEventListener('pointerup', lift);
canvas.addEventListener('pointercancel', lift);
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    rise((e.deltaMode ? e.deltaY * 18 : e.deltaY) * 0.0042);
  },
  { passive: false },
);
const keys = new Set<string>();
addEventListener('keydown', (e) => {
  if (phase === 'map') return;
  if (document.activeElement === years) {
    const d = { ArrowLeft: -0.08, ArrowDown: -0.08, ArrowRight: 0.08, ArrowUp: 0.08 }[e.key];
    if (d) {
      date(Math.log10(BLOW - ago) + d);
      e.preventDefault();
    }
    return;
  }
  keys.add(e.key.toLowerCase());
  if (e.key === 'Escape' && phase === 'here') set('up');
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
/** Up through the scales, or down again. Before the first landing the date goes with it. */
let climb = 0;
function rise(by: number): void {
  if (phase === 'map' || phase === 'up') return;
  if (phase === 'down') set('here');
  climb = clamp(climb - by, -6, 6);
}
function tap(x: number, y: number): void {
  const high = 10 ** HIGH.at(t);
  if (high > 5e4 || BLOW - ago > 9e7) return;
  const S = scene(t, ago);
  const v = turned(back(S.view), unit([(x - S.centre[0]) / S.focal, -(y - S.centre[1]) / S.focal, -1]));
  let d = 1;
  for (let i = 0; i < 260; i++) {
    const p = add(S.eye, v, d);
    const l = Math.hypot(...p);
    const over = l - R - Math.max(0, ground(times(p, 1 / l), Math.max(0.5, d * 0.01)).high);
    if (over < d * 0.004) {
      const n = times(p, 1 / l);
      loose.drop(dot(n, AHEAD) * R, dot(n, RIGHT) * R, clamp(7 + d * 0.035, 7, 600));
      return;
    }
    d += Math.max(over * 0.7, d * 0.006);
    if (d > 9e4) return;
  }
}
function date(x: number): void {
  if (landed) ago = BLOW - 10 ** clamp(x, FIRST, LAST);
}
const scrub = (e: PointerEvent): void => {
  const r = years.getBoundingClientRect();
  date(mix(FIRST, LAST, clamp((e.clientX - r.left) / r.width)));
};
years.addEventListener('pointerdown', (e) => {
  years.setPointerCapture(e.pointerId);
  scrub(e);
});
years.addEventListener('pointermove', (e) => {
  if (e.buttons) scrub(e);
});

function stroll(dt: number): void {
  const high = 10 ** HIGH.at(t);
  if (high > 3e4) return;
  let [f, r] = [0, 0];
  if (keys.has('arrowup') || keys.has('w')) f++;
  if (keys.has('arrowdown') || keys.has('s')) f--;
  if (keys.has('arrowright') || keys.has('d')) r++;
  if (keys.has('arrowleft') || keys.has('a')) r--;
  const g = [...held.values()][0];
  if (held.size === 1 && g && !g.moved && performance.now() - g.t0 > 330) f = 1;
  const want = f || r ? 1 : 0;
  walk.goes += (want - walk.goes) * (1 - Math.exp(-dt * 5));
  if (want) {
    const fast = (3.2 + high * 0.9) * walk.goes * dt;
    const l = Math.hypot(f, r);
    const [c, s] = [Math.cos(look.yaw), Math.sin(look.yaw)];
    const [a, b] = [walk.f + ((f * c - r * s) * fast) / l, walk.r + ((f * s + r * c) * fast) / l];
    // nobody walks on lava or on the sea, though the eye can fly over both
    const age = BLOW - ago;
    const firm = high > 12 || (molten(ago) < 0.3 && age < 2e6) || height(a - 4, b) > 0.35;
    if (firm && Math.hypot(a, b) < 4e4) {
      walk.f = a;
      walk.r = b;
    }
  }
  const under = Math.max(0, height(walk.f - 2 * high, walk.r, 0.5));
  walk.u += (under - walk.u) * (1 - Math.exp(-dt * (walk.goes > 0.05 || t < LONG - 0.5 ? 7 : 3)));
}

// ---------------------------------------------------------------------------------------------------------------- the loop
function step(dt: number): void {
  sec += dt;
  const calm = 1 - smooth(2, 11, t);
  if (phase === 'up') orb += (mapSec - orb) * (1 - Math.exp(-dt * 1.2)) * smooth(9, 5, t);
  else orb += dt * calm;
  if (phase === 'down') {
    t = Math.min(LONG, t + dt);
    if (t >= LONG) {
      landed = true;
      arrived = sec;
      set('here');
    }
  } else if (phase === 'here') {
    if (climb) {
      const d = climb * (1 - Math.exp(-dt * 6));
      climb = Math.abs(climb) < 0.002 ? 0 : climb - d;
      t = Math.min(LONG, t + d);
      if (t >= LONG - 0.05) landed = true;
      if (t < 8) set('up');
    }
  } else if (phase === 'up') {
    climb = 0;
    t -= dt * (t > 9 ? 2.6 : 1.7);
    const calm2 = Math.exp(-dt * 1.4);
    look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)) * calm2;
    look.pitch *= calm2;
  }
  if (!landed) ago = dateOn(t, from, BLOW - THEN);
  if (!held.size) {
    look.yaw += look.vy * dt;
    look.pitch = clamp(look.pitch + look.vp * dt, -1.5, 1.3);
    const slow = Math.exp(-dt * 4);
    look.vy *= slow;
    look.vp *= slow;
  }
  // the sky turns at the pace that the length of the day and the pull of the Earth give it, hurried
  if (t > 24) {
    spun += ((Math.PI * 2) / (day(ago) * 3600)) * dt * SKY;
    moonGone += Math.sqrt(GM / moonAway(ago) ** 3) * dt * SKY;
  }
  stroll(dt);
  if (t > 24) {
    const eye = [walk.f, walk.r, walk.u] as const;
    loose.step(dt, molten(ago), raining(ago), eye);
    after_ += dt;
    if (after_ > 1 / 31) {
      lava.step(after_, CRUST, clamp(molten(ago) * 1.05) ** 0.5);
      painter!.skin(lava.picture);
      after_ = 0;
    }
  }
}
let before = 0;
let slow = 0;
let mapped = true;
const times_: number[] = [];
function frame(now: number): void {
  if (phase === 'map') return;
  const dt = Math.min(0.05, Math.max(0.001, (now - before) / 1000));
  if (!stopped) {
    times_.push(now - before);
    if (times_.length > 240) times_.shift();
    // fewer pixels where the device cannot keep up
    slow = mix(slow, now - before > 24 ? 1 : 0, 0.03);
    if (slow > 0.6 && sharp > 1 && !ask.has('sharp')) {
      sharp = Math.max(1, sharp * 0.85);
      slow = 0;
    }
  }
  before = now;
  step(dt);
  elapsed += dt;
  // the map goes on underneath until it is out of sight, and again on the way back
  if (t > 2.2 && mapped) {
    mini.stop();
    mapped = false;
    root.add('gone');
  }
  if (phase === 'up' && t < 2.2) {
    if (root.contains('gone')) {
      root.remove('gone');
      mini.clock.set(ago);
    }
    if (elapsed > 1 / 31) {
      mini.run(1 / 30);
      elapsed = 0;
    }
    if (t < 0.9) root.remove('told');
    if (t <= 0) {
      home();
      return;
    }
  }
  hidden = t > 0.02;
  picture();
  words();
  if (!stopped) requestAnimationFrame(frame);
}
/** The map again, just as it was left, but at the date the reader brought back. */
function home(): void {
  hidden = false;
  set('map');
  t = 0;
  $('#open').hidden = true;
  root.remove('away', 'told', 'landed', 'gone');
  if (mapped) return;
  let last = performance.now();
  let owed = 0;
  // the map's own loop was stopped for good, so it is wound by hand from here
  const wind = (now: number): void => {
    owed += Math.min(0.1, (now - last) / 1000);
    last = now;
    if (owed >= 1 / 31) {
      mini.run(1 / 30);
      owed = Math.max(0, owed - 1 / 30);
    }
    if (phase === 'map' || (t < 2.2 && phase === 'down')) requestAnimationFrame(wind);
  };
  requestAnimationFrame(wind);
}
function resize(): void {
  W = innerWidth;
  H = innerHeight;
  phone = W < 721;
}
addEventListener('resize', resize);
resize();
let stopped = false;
mini.follow('', 'system');
// the ground takes a moment to make ready, so it is begun while the reader is still on the map
setTimeout(() => {
  painter ??= make();
  hire();
  order(
    pieces({ eye: [R * 9, 0, 0], view: STILL, sides: [-9, 9, -9, 9], keen: 0.1 }, (k) => painter!.has(k))
      .want,
  );
}, 600);

/** For looking at a moment without waiting for it, and for measuring. */
Object.assign(window, {
  open: {
    start,
    stop: () => {
      stopped = true;
    },
    /** Stand at this second of the way, `more` seconds after getting there. */
    async at(x: number, more = 1, when?: number) {
      stopped = true;
      set(x >= LONG ? 'here' : 'down');
      landed = x >= LONG;
      t = x;
      ago = when ? BLOW - when : dateOn(t, from, BLOW - THEN);
      for (let i = 0; i < more * 30; i++) {
        const [a, b] = [phase, t];
        step(1 / 30);
        phase = a;
        t = b;
      }
      if (!landed) ago = dateOn(t, from, BLOW - THEN);
      hidden = t > 0.02;
      if (t > 2.2) root.add('gone');
      dry = true;
      for (let i = 0; i < 900; i++) {
        picture();
        if (!cost.want && !coming.size) break;
        await new Promise((r) => setTimeout(r, 8));
      }
      dry = false;
      picture();
      words();
      return { ...cost, tiles: painter!.held, sharp };
    },
    look,
    walk,
    loose,
    lava,
    drop: (f: number, r: number, w: number) => loose.drop(f, r, w),
    get state() {
      const s = [...times_].sort((a, b) => a - b);
      return {
        phase,
        t,
        ago,
        sharp,
        ...cost,
        median: s[s.length >> 1],
        worst: s[Math.floor(s.length * 0.95)],
        held: painter?.held,
      };
    },
  },
});
