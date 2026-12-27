import { thing } from '@hkp/chosen';
import { Around } from './around.ts';
import { TURNS, turnOf, WAITS } from './ground/ages.ts';
import { COATS, Ground, LEAN, type Look } from './ground/ground.ts';
import { forenoon, HURRIED, lightAt, morning, paceAt, turnedBy, waking } from './ground/light.ts';
import { EXAMPLE, PHILADELPHIA, type Scene, type Spot } from './ground/setting.ts';
import '@hkp/look/tokens.css';
import '@hkp/look/faces.css';
import '@hkp/minimap/style.css';
import '@hkp/pages/style.css';
import './style.css';
import { type Plates, platesFrom } from '@hkp/assets/solid';
import { Divide, fieldOf, inCircle, isRule, MindPanel, ruleOf, subjects, Tether } from '@hkp/border';
import { type Asset, MIND, read } from '@hkp/core';
import { chain, Depths, levels, wayDown } from '@hkp/depths';
import { clamp, mix } from '@hkp/engine';
import { BREATH } from '@hkp/finder';
import tokens from '@hkp/look/tokens.json';
import { MiniMap, type World as Realm } from '@hkp/minimap';
import { surfaceOf } from '@hkp/minimap/surface';
import { SidePage } from '@hkp/pages';
import {
  aboutY,
  add,
  after,
  dot,
  Engraver,
  type Mat,
  STILL,
  times,
  turned,
  unit,
  type Vec,
} from '@hkp/solid';
import { fits, HOME, type Label, labels, type Moment } from './assets.ts';
import {
  awake,
  cometAt,
  cometLong,
  cometPath,
  cometSpans,
  cometStand,
  GONE,
  jets,
  MADE,
  rounds,
  tails,
} from './comet.ts';
import { moments, moonFar, spans } from './data.ts';
import { Earth, FIRST_STATE, nationsPace, PEOPLE } from './earth.ts';
import { back, Eye, facing, smooth, type Trip, tight } from './eye.ts';
import { Chip } from './gl.ts';
import { guests, type View, type World } from './guest.ts';
import { Guide } from './guide/page.ts';
import { UniverseStage } from './guide/stage.ts';
import { type Inside, isInside } from './inside.ts';
import { called, earlier, meet, own, part } from './kin.ts';
import { kindsAt, leans, mathematics, minds, nearestTo, onMap, thereAt } from './kinds.ts';
import { LensList } from './lens.ts';
import { mindOf, pageAt, pageOf } from './mind.ts';
import { type Name, Names } from './names.ts';
import { nations } from './nations.ts';
import { Line, round, type Span, together, type Wish, wanted } from './pace.ts';
import {
  AU,
  anomaly,
  EARTH,
  HEAVY,
  HOLE,
  local,
  neighbours,
  ofSun,
  PAIR,
  PLANET_IDS,
  PLANETS,
  type PlaceId,
  places,
  planetAt,
  SIRIUS,
  SUN_AT,
  type Whereabouts,
  waysAt,
} from './places.ts';
import { plainPage, recorded } from './plain.ts';
import { BALL, SKY } from './shaders.ts';
import { ideaFor, ruleFor } from './sides.ts';
import { Site } from './site.ts';
import { Sky } from './sky.ts';
import {
  apart,
  bright,
  cast,
  cloud,
  colour,
  flow,
  haze,
  isStar,
  kelvin,
  lives,
  magnet,
  mateWide,
  over,
  ring,
  type StarId,
  SUN,
  spansOf,
  stand,
  torn,
  twins,
  weight,
  wide,
} from './stars.ts';
import { SECOND, saySpeed, sayWhen, Tape } from './tape.ts';
import { telling } from './tellings.ts';
import { bodyFor, inMind, notesIn, ofMind, placeFor } from './together.ts';
import { NOW, records, START, universe } from './universe.ts';
import { isWorld, rings, storySpans, WORLDS, type WorldId } from './worlds.ts';

/** Between the head of whoever is told of and their name, in pixels. */
const LEAD = 30;
const $ = <T extends HTMLElement>(q: string): T => document.querySelector<T>(q)!;
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const canvas = $<HTMLCanvasElement>('#sky');
const BANG = 13.787e9;
const RAD = Math.PI / 180;

// ------------------------------------------------------------------------------------------------------------- the page
let W = 1;
let H = 1;
let phone = false;
let focal = 1;
let mid: readonly [number, number] = [0, 0];
let sharp = Math.min(devicePixelRatio || 1, 2);
/** The part of the page that the universe has, and where its corner is. */
const stage = $('#universe');
let corner: readonly [number, number] = [0, 0];
/** How far each edge of that part is from the same edge of the page, in pixels. */
export interface Inset {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
/** Gives the universe another part of the page. It can be asked in every frame. */
function standIn({ left, top, right, bottom }: Inset): void {
  stage.style.inset = [top, right, bottom, left].map((n) => `${n.toFixed(1)}px`).join(' ');
  resize();
}
/** How much of that part the page beside the universe covers. */
function makeRoom(): boolean {
  const whole = $('#open').getBoundingClientRect();
  const mine = stage.getBoundingClientRect();
  const right = clamp(mine.right - (whole.right - side.room.right), 0, mine.width);
  const bottom = clamp(mine.bottom - (whole.bottom - side.room.bottom), 0, mine.height);
  if (Math.abs(right - is.room.right) + Math.abs(bottom - is.room.bottom) < 0.1) return false;
  Object.assign(is.room, { right, bottom });
  stage.style.setProperty('--covered', `${right.toFixed(1)}px`);
  return true;
}
/** How much of the picture something of the page that holds it lies over, from the right. */
let beside = 0;
const resize = (): void => {
  const box = stage.getBoundingClientRect();
  [W, H] = [Math.max(1, box.width), Math.max(1, box.height)];
  corner = [box.left, box.top];
  phone = W < 721;
  const { right, bottom } = is.room;
  focal = Math.min(1.25 * (W - right), 1.02 * (H - (phone ? bottom : 0))) * (phone ? 1.12 : 1);
  // on a narrow desk the thing that is held makes room for the map
  const aside = clamp((1400 - W + right * 0.6) * 0.3, 0, 110) * (1 - right / W);
  mid = [
    isInside ? (W - beside) / 2 : (W - right) / 2 + (phone ? 0 : aside),
    (H - bottom) * (phone ? mix(0.43, 0.6, clamp(bottom / (H * 0.5))) : 0.485),
  ];
};
new ResizeObserver(() => resize()).observe(stage);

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
function turnSurface(): void {
  root.dataset.surface = dark ? 'paper' : 'board';
  localStorage.setItem('ts.surface.v1', root.dataset.surface);
  site.wear();
}
$('#side').addEventListener('click', turnSurface);

// ------------------------------------------------------------------------------------------------ the state of the world
/** This very moment, for what can be worked out to the minute. */
const present = (): number => {
  const d = new Date();
  const y = d.getUTCFullYear();
  return 2026 - y - (d.getTime() - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1));
};
const eye = new Eye();
/** Close to the ground the eye tips up to look over the land, and when it is there, at what stands on it. Then down again at a leaf. */
eye.tip = (high) => {
  if (eye.place.id !== 'earth' || high > 6e5) return 0;
  const over = 1.24 * smooth(1.6e5, 5e3, high) + 0.18 * smooth(200, 25, high);
  return mix(over, LEAN, smooth(14, 1.1, high));
};
/**
 * What changes within a frame. The universe is told of it once in each, and it keeps everything else: what is held, the
 * lens, what was picked and which page is open.
 */
const is = {
  /** Years before 2026. */
  ago: START,
  /** How much of the page is covered by whatever stands beside the universe, in pixels. The view moves over for it. */
  room: { right: 0, bottom: 0 },
  get running(): boolean {
    return universe.state.running;
  },
  set running(on: boolean) {
    if (on !== universe.state.running) universe.go({ running: on });
  },
};
const moment = (): Moment => ({
  at: eye.place.id,
  high: eye.high,
  ago: is.ago,
  states: universe.shows('state'),
});
resize();
let sec = 0;
/** When the reader last moved the view by hand. */
let moved = -99;
/** A journey through time that goes with a journey through space. */
let sweep: { from: number; to: number } | undefined;

/** Something that goes round. When its years fly past too fast to be seen it goes as fast as can still be watched. */
class Turning {
  shown: number;
  readonly years: (ago: number) => number;
  #last: number;
  constructor(years: number | ((ago: number) => number)) {
    this.years = typeof years === 'number' ? (ago) => (26 - ago) / years : years;
    this.shown = this.#last = this.#true();
  }
  #true(): number {
    return this.years(is.ago);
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
const pairTurn = new Turning(PAIR.years);
const siriusTurn = new Turning(SIRIUS.years);
const cometTurn = new Turning(rounds);
let gasTime = 0;
let where: Whereabouts;
function place(): void {
  const sun = ofSun(-galaxyTurn.shown * Math.PI * 2 + SUN_AT);
  const E = places.sun.frame;
  const m = moonTurn.shown * Math.PI * 2;
  where = {
    universe: [0, 0, 0],
    galaxy: [0, 0, 0],
    'sagittarius-a': [0, 0, 0],
    'solar-system': [0, 0, 0],
    ...neighbours(sun),
    sun,
    ...(Object.fromEntries(
      PLANET_IDS.map((id, i) => [id, turned(E, planetAt(i, planetTurn[i]!.shown, 1 / weight(is.ago)))]),
    ) as Record<(typeof PLANET_IDS)[number], Vec>),
    comet: turned(E, cometAt(is.ago, cometTurn.shown)),
    moon: turned(E, [Math.cos(m) * moonAway(), 0.09 * Math.sin(m) * moonAway(), -Math.sin(m) * moonAway()]),
  };
}
const moonAway = (): number => {
  const d = moonFar(clamp(is.ago, 0, 4.4999e9));
  return d < 1e4 ? d * 6.371e6 : d < 2e6 ? d * 1000 : d;
};

// ------------------------------------------------------------------------------------------- how far off to stand, and when
/** When the Earth and a smaller world met, and the Moon was made of what flew up. */
const MEET = 4.4998e9;
/** What is held to the Sun: all of it was one cloud once. */
const isHome = (id: PlaceId): boolean => HOME.includes(id);
/**
 * How far off the eye should be to see something happen. Before a thing exists that is the smallest thing that it was
 * part of: for the Earth it is the ring of dust, then the cloud, then the galaxy, and in the beginning everything.
 */
function standing(id: PlaceId, t: number): number {
  const steps: [far: number, from: number, to: number][] = [];
  let first = places[id].arrive;
  if (id !== 'universe' && id !== 'sagittarius-a') {
    first = places.universe.arrive;
    steps.push([places.galaxy.arrive, 1.366e10, 1.34e10]);
  }
  if (isHome(id)) {
    steps.push([7e15, 4.65e9, 4.6e9], [9e12, 4.5686e9, 4.5672e9]);
    if (id === 'sun') steps.push([stand('sun', t), 4.5669e9, 4.5655e9]);
    else if (id === 'solar-system') steps.push([1.5e12, -7.4e9, -7.58e9]);
    else if (id === 'earth')
      steps.push([2.8e7, 4.545e9, 4.505e9], [places.earth.arrive, MEET - 6e5, MEET - 6e6]);
    else if (id === 'moon') steps.push([places.moon.arrive, 4.499e9, 4.49e9]);
    else if (id === 'comet') steps.push([cometStand(t), MADE + 1e6, MADE - 1e6]);
    else steps.push([places[id].arrive, 4.558e9, 4.546e9]);
  } else if (isStar(id)) {
    const { born } = lives[id];
    const long = thing(id)!.began;
    steps.push([stand(id, t), born + long * 0.02, born + long * 0.001]);
  } else if (id === 'exoplanet')
    steps.push([places.exoplanet.arrive, earlier(id) + 7.75e9, earlier(id) + 7.62e9]);
  let far = Math.log(first);
  for (const [to, a, b] of steps) far = mix(far, Math.log(to), smooth(a, b, t));
  return Math.exp(far);
}
const isPlanet = (id: PlaceId): id is (typeof PLANET_IDS)[number] =>
  (PLANET_IDS as readonly PlaceId[]).includes(id);
const thereIs = (id: PlaceId, t: number): boolean =>
  id === 'earth'
    ? t < 4.5e9
    : id === 'moon'
      ? t < 4.49e9
      : id === 'sun'
        ? t < 4.5655e9
        : id === 'comet'
          ? t < MADE && t > GONE
          : isPlanet(id)
            ? t < PLANETS[PLANET_IDS.indexOf(id)]![8]
            : id === 'exoplanet'
              ? own(id, t) <= 7.6e9
              : !isStar(id) || t <= lives[id].born;
/** As far down as there is anything to see. It goes on by itself when a deeper level is added. */
const DEEPEST = Math.min(...levels.map((l) => l.unit * 7));
/** The piece of land that the ground is measured from. Another one takes its place when the eye has gone far from it. */
let plot: Spot | undefined;
/** Where somebody is being taken, so that it is that very piece of land that they come down to. */
let bound: Spot | undefined;
/** How high the eye is when it stands on the ground, in metres. */
const STANDING = 2.5;
/** From here one sees what goes on round the spot. */
const AROUND = 22;
/** Before this no land is known well enough to go down to. */
const FIRST_LAND = 1.8e9;
/** Where the middle of the view is, in degrees, or where it will be for an eye that looks another way. */
function below(base = eye.base): [lon: number, lat: number] {
  const [x, y, z] = turned(back(places.earth.frame), [base[6], base[7], base[8]]);
  return [Math.atan2(-z, x) / RAD, Math.asin(clamp(y, -1, 1)) / RAD];
}
/** Where the middle of the view is, or another place on the Earth, in metres east and south of a piece of land. */
function from(spot: Spot, t: number, at?: readonly [lon: number, lat: number]): [number, number] {
  const [lon, lat] = earth.carried(spot, t);
  const b = at ? local(...at) : turned(back(places.earth.frame), [eye.base[6], eye.base[7], eye.base[8]]);
  const p = local(lon, lat);
  const [e, s] = earth.ways(spot, t);
  if (dot(b, p) < 0.9) return [1e9, 1e9];
  return [dot(b, e) * EARTH, dot(b, s) * EARTH];
}
/** How high the eye is at most when it can be said to be at the ground, in metres. */
const LOW = 5000;
/** The way down to the ground, if the eye is on it and comes from far up. */
function descent(): Trip | undefined {
  const T = eye.trip;
  const [low, start, , end] = [Math.log(LOW), ...(T?.high ?? [0, 0, 0])];
  return T?.to === 'earth' && start! > low && end! < low ? T : undefined;
}
const coming = (): Trip | undefined => (land.ready ? descent() : undefined);
/** Makes a piece of land the one that the ground is measured from. */
function hold(one: Spot): void {
  if (plot !== one) land.settle(one.lon, one.lat);
  plot = one;
}
/** Whether the plates have come. Before that nobody can tell which of them carries a spot. */
let plated = false;
/** Where the eye is over the ground that is drawn, if there is ground to go down to at that date. */
function overLand(t: number): [number, number] | undefined {
  if (!land.ready || t > FIRST_LAND) return undefined;
  if (!plated && earth.ready) {
    plated = true;
    [bound, plot] = [bound, plot].map((one) => one && (earth.crust(one.lon, one.lat, 0) ?? one));
  }
  const coming_ = coming();
  for (const one of [bound, plot]) {
    if (!one) continue;
    const at = from(one, t);
    const near = Math.hypot(...at) <= (eye.high > 2e4 ? 3e4 : 2e5);
    // what somebody is on the way to is already being grown, so no other land takes its place
    if (!near && one === bound && coming_) return undefined;
    if (!near) continue;
    hold(one);
    return at;
  }
  plot = earth.crust(...below(), t);
  if (!plot) return undefined;
  land.settle(plot.lon, plot.lat);
  return from(plot, t);
}
/** What a hand is over while it brings the eye nearer, in degrees, and when it last did so. */
let led: { readonly at: readonly [lon: number, lat: number]; readonly sec: number } | undefined;
/** From so high up it is clear enough where a hand is going, in metres, and so soon after it has stopped it is not going anywhere. */
const [LEADS, STOPS] = [1e5, 2];
/**
 * Somebody stays at a spot and goes to another age. The ground that they leave stays on the page until the other one has been grown.
 * `off` is how far the view is from the piece of land that both are on, in metres east and south.
 */
let ages:
  | {
      readonly from: number;
      readonly to: number;
      readonly off: readonly [number, number];
      readonly start: readonly [number, number] | 'back';
    }
  | undefined;
/** The age that was left last, on which piece of land, and the spot in the next one where they came out. */
let left: { readonly ago: number; readonly of: Spot; readonly out: readonly [number, number] } | undefined;
/** So far from where they came out they are still at the same spot, in metres. */
const SAME = 300;
/** Sets out for another age. */
function setOut(to: number): void {
  if (!plot) return;
  const [x, z] = land.spot;
  const stayed = left?.of === plot && Math.hypot(x - left.out[0], z - left.out[1]) < SAME;
  other ??= land.beside();
  other.settle(plot.lon, plot.lat);
  const back = stayed && Math.abs(left!.ago - to) < 40;
  ages = { ...{ from: is.ago, to }, off: from(plot, is.ago), start: back ? 'back' : [x, z] };
}
/** The other age is there, and its ground takes the place of the one that was left. */
function arrived(): void {
  if (!ages || !other || !plot) return;
  left = { ago: ages.from, of: plot, out: other.spot };
  land.leave();
  [land, other, ages] = [other, land, undefined];
}
/** Lets the eye go along with the piece of land that it is over, for that has moved with its plate. */
function ride(on: Spot, [x, z]: readonly [number, number]): void {
  const [e, s] = earth.ways(on, is.ago);
  const p = unit(add(add(local(...earth.carried(on, is.ago)), e, x / EARTH), s, z / EARTH));
  eye.base = facing(places.earth, Math.atan2(-p[2], p[0]), Math.asin(clamp(p[1], -1, 1)));
}
/** Has the ground grown that the eye is on the way to, while it is still far up. */
function ahead(): void {
  if (ages && eye.trip) {
    const goal = { ago: ages.to, high: Math.exp(eye.trip.high[2]), tip: eye.tip, focal, lens: lens() };
    other?.expect(goal, eye.high, ages.start);
    return;
  }
  const T = coming();
  if (!T) {
    const leads = led && sec - led.sec < STOPS && !eye.trip && eye.high < LEADS && plot;
    const to = leads && from(plot!, is.ago, led!.at);
    const goal = { ago: is.ago, high: AROUND, tip: eye.tip, focal, lens: lens(), speed: speedAt(is.ago) };
    if (to && Math.hypot(...to) < LEADS) land.lead(goal, to, eye.high);
    else land.expect(undefined, eye.high);
    return;
  }
  const ago = sweep?.to ?? is.ago;
  bound ??= earth.crust(...below(T.view[1]), ago);
  // as long as the land on the page is that of another date, there is no room for this one
  if (!bound || (eye.high < 4e5 && Math.abs(is.ago - ago) > 1)) return;
  hold(bound);
  land.expect({ ago, high: Math.exp(T.high[2]), tip: eye.tip, focal, lens: lens() }, eye.high);
}
/** How fast the way down goes on at the moment, and for how many seconds the eye has waited on it already. */
let [stride, waited] = [1, 0];
/** If the ground is not there yet, the eye goes on so much slower, but not for longer than this, in seconds. */
const [SLOW, PATIENT] = [0.05, 8];
/** Whoever waits for another age still has the old one to look at. */
const AGES_PATIENT = 20;
/** So much of a moment goes by on the way of the eye. It does not come down to a spot before that is grown. */
function going(dt: number): number {
  // nobody knows how far the ground of the other age is before somebody has been sent there
  if (ages) ahead();
  const early =
    waited < (ages ? AGES_PATIENT : PATIENT) &&
    (ages
      ? !other?.ready || (other.floor > 0 && (still.matches || (eye.trip?.t ?? 1) >= WAITS))
      : still.matches
        ? !!descent() && (!land.ready || land.floor > 0)
        : !!coming() && eye.high < land.floor);
  if (early) waited += dt;
  // whoever wants nothing to move sees nothing of the way, and is there as soon as the ground is
  if (still.matches) return early ? 0 : Number.POSITIVE_INFINITY;
  stride += ((early ? SLOW : 1) - stride) * (1 - Math.exp(-dt * 5));
  return dt * stride;
}
/** What the ground is like below the eye. */
const sceneAt = (t: number): Scene | undefined => (overLand(t) ? land.scene(t) : undefined);
/** How close one can come to the ground. Where there is no leaf to go into, one stands on it. */
function lowest(t: number): number {
  const s = sceneAt(t);
  if (!s) return t > 1.2e5 ? 2.2e6 : 4e4;
  return s.leaf || groundHere() || land.chosen ? DEEPEST : STANDING;
}
function closest(id: PlaceId, t: number): number {
  if (!thereIs(id, t)) return standing(id, t) * 0.2;
  if (id === 'earth') return lowest(t);
  if (id === 'comet') return cometLong(t) * 2;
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
/** The middle of the view of what is held, in degrees, and how much of it is in the view, if it has ground. */
function under(): { lon: number; lat: number; wide: number } {
  const { frame, radius } = eye.place;
  if (!radius) return { lon: 0, lat: 0, wide: 180 };
  // close to the ground the eye is tipped, and what is under it is still what it was
  const b = turned(back(frame), [eye.base[6], eye.base[7], eye.base[8]]);
  const reach = Math.acos(clamp(radius / (radius + eye.high), 0, 1));
  const seen = Math.min(reach, (eye.high / radius) * (Math.min(W, H) / focal) * 0.6);
  return {
    lon: (Math.atan2(-b[2], b[0]) * 180) / Math.PI,
    lat: (Math.asin(clamp(b[1], -1, 1)) * 180) / Math.PI,
    wide: Math.max(2, (seen * 180) / Math.PI),
  };
}
const sunLife = spansOf('sun');
/** Round today, where it is known where everything is, time goes slowly enough to see it go round a few times. */
const goingRound = (suns: number, high: number): Span => {
  const speed = round(suns, high);
  return { from: speed * 15, to: -speed * 15, speed };
};
const worldSpans = Object.fromEntries(WORLDS.map((id) => [id, storySpans(id)])) as Record<
  WorldId,
  readonly Span[]
>;
/** From as far as the whole galaxy one star is nothing, so its beginning has to be waited for by name. */
const birth = (id: StarId): Span => {
  const { born } = lives[id];
  const long = thing(id)!.began;
  return { from: born + long * 0.02, to: born, speed: long * 0.008 };
};
/**
 * The speed of time at every moment, for the view as it is now. It has three parts: how close the eye is says which
 * thing fills the view, that thing says how fast it changes at that moment, and the lens says which of its changes
 * count. Nothing here is set by hand for one zoom.
 */
function pace(): (ago: number) => number {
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
      spans: spansOf(at),
    });
  if (at === 'comet')
    parts.push({ share: smooth(14.6, 13.6, Math.log10(h)), idle: 1.5e8, spans: cometSpans });
  if (at === 'sagittarius-a')
    parts.push({
      share: smooth(18.6, 16.8, Math.log10(h)),
      idle: 3e8,
      spans: [{ from: 3000, to: -3000, speed: round(HEAVY, h) }],
    });
  // what is known to change on the ground in this view slows time down to where a person can take it in. Whoever goes
  // along with somebody goes by that one life, and not by everything round it
  const known = eye.place.radius && !universe.state.track ? universe.change : undefined;
  const till =
    (idle: (t: number) => number) =>
    (t: number): number =>
      known ? (idle(t) ** -8 + known.speed(NOW - t) ** -8) ** -0.125 : idle(t);
  if (at === 'earth') {
    // fast enough that a plate, which goes five centimetres in a year, can be seen to go across the page
    const drift = clamp(((h / focal) * 42) / 0.05, 1e5, 1.9e7);
    const share = smooth(9.6, 8.5, Math.log10(h));
    const u = under();
    const states = universe.shows('state') ? [...people, ...nationsPace([u.lon, u.lat], u.wide)] : [];
    const own = guests.flatMap((g) => g.spans?.(view()) ?? []);
    // where the land lay before two billion years ago is not known, so there is less to watch
    parts.push({
      share,
      idle: till((t) => drift * (1 + 5 * smooth(1.1e9, 2.2e9, t))),
      spans: [...earthSpans, ...states, ...own],
    });
  }
  // whoever stands on the ground wants to see the shadows go round, and not the woods come and go
  if (at === 'earth' && h < 8e4 && plot)
    parts.push({ share: smooth(8e4, 2.4e4, h), idle: paceAt(h), spans: [] });
  if (isWorld(at))
    parts.push({
      share: smooth(9.6, 8.5, Math.log10(h)),
      idle: till(() => 2.4e8),
      spans: earlier(at) ? storySpans(at) : worldSpans[at],
    });
  return (t) => {
    const wishes: Wish[] = [];
    for (const p of parts)
      if (p.share > 0.001)
        wishes.push({
          share: p.share,
          speed: wanted(t, typeof p.idle === 'number' ? p.idle : p.idle(t), p.spans),
        });
    // a moment long ago can only be told to about a second
    return Math.max(together(wishes), Math.abs(t) * 3e-14);
  };
}
/** What the guests are told. */
function view(dt = 0): View {
  const { lon, lat } = under();
  const { id, frame, radius } = eye.place;
  const e = turned(back(frame), eye.from(id, where));
  return {
    ...{ place: id, radius, ago: is.ago, year: NOW - is.ago, high: eye.high, across: (eye.high * W) / focal },
    ...{ lon, lat, running: is.running, going: !!eye.trip, dt, sec, phone, dark, width: W, height: H },
    idle: sec - moved,
    put: (lon, lat) => {
      const p = local(lon, lat);
      if (dot(p, e) < radius * 1.0002) return undefined;
      const away = add(times(p, radius), e, -1);
      const v = turned(eye.view, turned(frame, away));
      if (v[2] >= 0) return undefined;
      const [x, y] = page(v);
      return { x, y, face: -dot(p, away) / Math.hypot(...away) };
    },
  };
}
const world: World = {
  hold: ({ lon, lat, across }, dt) => {
    if (points.size || eye.trip || !eye.place.radius) return;
    eye.lean(facing(eye.place, lon * RAD, lat * RAD), (across * focal) / W, 1 - Math.exp(-dt * 2.4));
  },
  get view() {
    return view();
  },
};
/** The shorter side of what is left of the page for the universe. How wide a view is, is measured along it. */
const shorter = (): number => Math.max(80, Math.min(W - is.room.right, H - is.room.bottom));
/** For how long a time the clock goes past in a breath. It follows the clock softly, so that nothing comes at once. */
let breath = 1e7;
/** Every name in space that is found here now. */
let here_: readonly Label[] = [];
/** Tells the universe where the eye is and what the date is. It is done once in every frame, before anything is drawn. */
function settle(dt: number): void {
  const [w, h, small] = [W - is.room.right, H - is.room.bottom, shorter()];
  const { lon, lat } = under();
  breath *= ((speedAt(is.ago) * BREATH) / breath) ** (1 - Math.exp(-dt * 5));
  universe.moved(
    { object: eye.place.id, across: (eye.high * small) / focal, year: NOW - is.ago, at: [lon, lat] },
    { corner: Math.hypot(w, h) / 2 / small, off: focal / small, room: phone ? 26 : 60, stretch: breath },
    !!eye.trip,
  );
  const { on, look, going } = mind.view;
  universe.mind.moved(
    { object: on === undefined ? MIND : inMind(on), at: [look.x, look.y], across: 1 / look.m },
    undefined,
    going,
  );
  const at = moment();
  here_ = labels.filter((l) => l.seen.some((f) => fits(f, at)));
}
let said: { readonly name: string; readonly say: string } | undefined;
let speedAt: (ago: number) => number;
const line = new Line();
let ruled = '';
let counted: typeof universe.change | undefined;
/** The date that the line was last looked at from. If the next one is so many seconds of watching away, it is measured anew. */
let lined = Number.NaN;
const LEAP = 60;
/** The future is only there for what can be worked out: things that go round. */
const youngest = (): number => {
  const { id } = eye.place;
  if (id === 'sagittarius-a') return eye.high < 1e18 ? -3000 : 0;
  if (eye.high > 1e18) return 0;
  if (id === 'solar-system') return lives.sun.last;
  if (id === 'comet') return GONE;
  return isStar(id) ? lives[id].last : 0;
};
function rule(): void {
  if (!eye.trip) part(eye.place.id);
  const u = under();
  const change = eye.place.radius ? universe.change : undefined;
  const key = `${eye.place.id} ${Math.round(Math.log(eye.high) * (eye.trip ? 6 : 24))} ${universe.state.lens} ${universe.state.track ?? ''} ${Math.round(u.lon / 8)} ${Math.round(u.lat / 8)} ${W} ${youngest()} ${earlier(eye.place.id)} ${guests.map((g) => g.mood ?? '').join()} ${!!plot}`;
  // whoever goes to another date takes the line along, for the way there can be far too long to be measured on it
  const leaps = !!ruled && !(Math.abs(is.ago - lined) < speedAt(is.ago) * LEAP);
  lined = is.ago;
  if (key === ruled && change === counted && !leaps) return;
  [ruled, counted] = [key, change];
  speedAt = pace();
  line.set(speedAt, youngest(), BANG);
}

// ------------------------------------------------------------------------------------------------------------ the drawing
const chip = new Chip(canvas);
const skySheet = chip.program(SKY);
const ball = chip.program(BALL);
const sky = new Sky(chip, phone);
const around = new Around(chip);
around.read().catch(() => {});
const earth = new Earth(chip);
let land = new Ground(chip);
/** The ground of the age that was left last, as it was then, or of the one that somebody is on the way to. */
let other: Ground | undefined;
/** What is inside the leaf is drawn on a page of its own over the other, where the point that is looked at is always 0. */
const small = $<HTMLCanvasElement>('#small');
const engraver = Engraver.on(small, surfaceOf(false));
const leafDepths = engraver && new Depths(engraver, 1752);
/** The one that was looked at last is at the end, and only so many are kept. */
const otherDepths = new Map<string, Depths>();
const KEPT = 4;
/** The kinds of ground that are drawn all the way down, and what they are called in a link. */
const GROUNDS: Readonly<Record<string, string>> = {
  ...{ soil: 'soil', sand: 'sand', mud: 'mud', granite: 'rock', 'stone-cobble': 'stone' },
  ...{ schist: 'rock', basalt: 'rock', limestone: 'rock', lava: 'lava' },
  ...{ ice: 'ice', 'sea-ice': 'ice', snow: 'snow', water: 'water', 'sea-water': 'water' },
  ...{ 'salt-lake-water': 'water', brine: 'water' },
};
/** The ground that one can go into at the spot. */
function groundHere(): string | undefined {
  if (land.wet) return land.scene(is.ago)?.water ?? 'water';
  return land.under && GROUNDS[land.under] ? land.under : undefined;
}
/** Whether the way down leads into the ground: because the reader chose it, or because nothing there has a leaf. */
const intoGround = (s: Scene | undefined): boolean => !!groundHere() && (land.below || land.wet || !s?.leaf);
/** What is inside the thing that the way down leads into. */
function depthsHere(): Depths | undefined {
  const { chosen } = land;
  const made = chosen ? chosen.made : groundHere();
  if (!engraver || !made || !(chosen || intoGround(land.scene(is.ago)))) return leafDepths;
  const [key, seed] = chosen ? [`${chosen.kind} ${chosen.seed}`, chosen.seed] : [made, 1752];
  const own = otherDepths.get(key) ?? new Depths(engraver, seed, wayDown(land.steps, made, chosen?.hue));
  otherDepths.delete(key);
  otherDepths.set(key, own);
  const [oldest] = otherDepths;
  if (oldest && otherDepths.size > KEPT) {
    oldest[1].forget();
    otherDepths.delete(oldest[0]);
  }
  return own;
}
let deep = false;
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
const OTHERS = ['supergiant', 'red-dwarf', 'neutron-star', 'white-dwarf', 'black-hole'] as const;
/** From how near and how far each of them can be told from the rest. */
const SIGHT = {
  'black-hole': [5e18, 8e20],
  supergiant: [4e17, 4e20],
  'red-dwarf': [3e15, 6e18],
  'neutron-star': [5e18, 8e20],
  'white-dwarf': [6e15, 1e19],
} as const;
const face = (id: StarId): Record<'young' | 'blue' | 'red' | 'coarse', number> => ({
  ...colour(kelvin(id, is.ago)),
  young: id === 'sun' ? smooth(4.53e9, 4.566e9, is.ago) : 0,
  coarse: smooth(15, 120, wide(id, is.ago) / SUN),
});
/** How wide the Sun has been so far: what it has taken in does not come back. */
const widest = (t: number): number => (t < -7.59e9 ? 256 * SUN : wide('sun', t));
/** Where the page already has words, so that no name is written over them. */
const taken = (): { x: number; y: number; w: number; h: number }[] =>
  [
    ...document.querySelectorAll(
      '#here h2, #here p, #here a, #here button, #mini, #date b, #date span, #lens:not([hidden]), #foot, #guide:not([hidden])',
    ),
  ].map((x) => {
    const b = x.getBoundingClientRect();
    return { x: b.x - corner[0] - 6, y: b.y - corner[1] - 3, w: b.width + 12, h: b.height + 6 };
  });
/** Two stars that go round each other, one of which has become a black hole. The hole is the middle of the place. */
function pair(look: Parameters<Sky['shine']>[0], off: Vec, there: number): void {
  if (there < 0.02) return;
  const V = eye.view;
  const frame = after(V, places['black-hole'].frame);
  const f = turned(back(places['black-hole'].frame), off);
  const gap = apart(is.ago);
  const round_ = after(frame, aboutY(-pairTurn.shown * Math.PI * 2));
  const g = turned(aboutY(pairTurn.shown * Math.PI * 2), f);
  const hole = turned(V, times(off, -1));
  const mate = add(hole, turned(round_, [gap, 0, 0]));
  const big = mateWide(is.ago);
  const gone = over('black-hole', is.ago);
  const r = gone ? 0 : wide('black-hole', is.ago);
  const disc = (at: Vec, R: number, look_: object): void => {
    const far = Math.hypot(...at);
    if (at[2] >= -R || far < R) return;
    chip.square(ball, {
      ...DOT,
      ...look_,
      mid: [...page(at), Math.max(2.4, (focal * R) / Math.sqrt(far * far - R * R))],
      body: after(frame, aboutY(sec * 0.05)),
      wash: inks.warm!,
      fade: there,
    });
  };
  const draws: [number, () => void][] = [];
  if (big) draws.push([mate[2], () => disc(mate, big, colour(31000))]);
  if (!gone) draws.push([hole[2], () => disc(hole, r, face('black-hole'))]);
  const run = flow(is.ago);
  const way = run < 0 ? -1 : 1;
  if (run)
    draws.push([
      hole[2] + 1e-6 * Math.abs(hole[2]),
      () =>
        sky.strokes(
          torn(sec, way, way > 0 ? 1 - (big / gap) * 0.96 : (r / gap) * 0.96),
          round_,
          g,
          gap,
          Math.abs(run) * there * smooth(3e8, 6e9, look.high) * smooth(3e13, 3e12, look.high),
          { most: 60 },
        ),
    ]);
  draws.sort((a, b) => a[0] - b[0]);
  for (const [, draw_] of draws) draw_();
  if (gone && look.high < 1e10) {
    const lamp0 = chip.same.lamp;
    chip.same = { ...chip.same, lamp: [0, 0, 1] };
    const way_ = add(mate, hole, -1);
    sky.heart(
      look,
      { mid: page(hole), off, back: back(V) },
      gasTime,
      smooth(5e4, 4.99e4, own('black-hole', is.ago)),
      dark ? 0.8 : 0.5,
      {
        id: 'black-hole',
        heavy: PAIR.heavy,
        gas: Math.max(0, run),
        ...(big && { mate: [unit(way_), Math.sqrt(1 - (big / gap) ** 2)] as const }),
      },
    );
    chip.same = { ...chip.same, lamp: lamp0! };
  }
}
/** Where the bright star is from the white dwarf that it goes round with, in the frame of the place. */
function mateOf(ago = is.ago, turns = siriusTurn.shown): Vec {
  const [apart_, stretch] = twins(ago);
  const E = anomaly((turns + (2000 - SIRIUS.near) / SIRIUS.years) * Math.PI * 2, stretch);
  return times([Math.cos(E) - stretch, 0, -Math.sqrt(1 - stretch * stretch) * Math.sin(E)], apart_);
}
/** One star, whatever it is at this moment, and everything that belongs to it. */
function round_(id: StarId, look: Parameters<Sky['shine']>[0], off: Vec): void {
  const V = eye.view;
  const L = lives[id];
  const long = thing(id)!.began;
  const v = turned(V, times(off, -1));
  const far = Math.hypot(...v);
  const r = wide(id, is.ago);
  const there =
    id === 'sun' ? smooth(4.5679e9, 4.5673e9, is.ago) : smooth(L.born + long * 0.002, L.born, is.ago);
  const out = cast(id, is.ago);
  const since = L.end.at - is.ago;
  const frame = after(V, places[id].frame);
  const f = turned(back(places[id].frame), off);
  if (id !== 'sun') {
    // the gas that it is made from falls together
    const u = smooth(L.born + long * 0.02, L.born, is.ago);
    if (u > 0 && u < 1)
      sky.strokes(
        cloud(u, 0.9),
        frame,
        f,
        Math.exp(mix(Math.log(4e20), Math.log(r * 1.5), u)),
        smooth(1, 0.8, u) * smooth(0, 0.3, u),
      );
  }
  if (id === 'black-hole') {
    pair(look, off, there);
    return;
  }
  const neutron = over(id, is.ago) && L.end.left === 'neutron star';
  if (out) {
    const fresh = clamp(1 - Math.log10(Math.max(1, since / L.end.first)) / 4.5);
    const keep = haze(id, is.ago);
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
    // after ten million years it turns too slowly to send out anything
    const near = smooth(3e10, 2e8, look.high) * (1 - blaze) * smooth(-1.1e7, -9e6, own(id, is.ago));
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
  const it = (): void => {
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
  };
  if (id !== 'white-dwarf') {
    it();
    return;
  }
  // the bright star that it goes round with
  const at = mateOf();
  const mate = add(v, turned(frame, at));
  const [big, warm] = bright(is.ago);
  const other = (): void => {
    if (mate[2] >= -big || look.high > 3e15) return;
    const away = Math.hypot(...mate);
    sky.shine(look, V, add(off, turned(places[id].frame, at), -1), big, sec, there);
    chip.square(ball, {
      ...DOT,
      ...colour(warm),
      coarse: smooth(15, 120, big / SUN),
      mid: [...page(mate), Math.max(3.4, (focal * big) / Math.sqrt(away * away - big * big))],
      body: after(frame, aboutY(sec * 0.04)),
      wash: inks.warm!,
      fade: there,
    });
  };
  for (const draw_ of mate[2] < v[2] ? [other, it] : [it, other]) draw_();
}

/** Whether what is held stands in front of a point, as Mars does when the Sun is behind it. */
function covered(v: Vec): boolean {
  const { id, radius } = eye.place;
  if (!radius) return false;
  const c = turned(eye.view, times(eye.from(id, where), -1));
  const [away, far] = [Math.hypot(...c), Math.hypot(...v)];
  if (far <= away || away <= radius) return false;
  return dot(v, c) / (far * away) > Math.sqrt(1 - (radius / away) ** 2);
}
/** A name beside a thing, unless the thing is out of sight or so large that it needs none. */
function nameAt(
  key: string,
  text: string,
  v: Vec,
  r: number,
  rank: number,
  to?: (() => void) | '',
): Name | undefined {
  if (v[2] >= 0 || covered(v)) return undefined;
  const [x, y] = page(v);
  const px = (r * focal) / -v[2];
  if (px > 70) return undefined;
  const size = phone ? 14 : 16;
  // beside the edge of the page it stands on the other side
  const left = x + px * 0.75 + 9 + text.length * size * 0.66 > W - 6;
  const dx = (px * 0.75 + 9) * (left ? -1 : 1);
  const align = left ? 'right' : 'left';
  return { key, text, x: x + dx, y: y - px * 0.75 - 8, size, rank, align, to: to || undefined };
}
/** TRAPPIST-1 e, and the small red star that it always shows the same side to. */
function far_(off: Vec): void {
  const V = eye.view;
  const F = places.exoplanet.frame;
  const born = smooth(7.62e9, 7.55e9, own('exoplanet', is.ago));
  if (born < 0.02) return;
  const v = turned(V, times(off, -1));
  const s = add(v, turned(V, turned(F, [4.376e9, 0, 0])));
  const balls = [
    { v: s, r: 8.29e7, kind: 1, least: 2.6 },
    { v, r: places.exoplanet.radius, kind: 7, least: 1.7 },
  ].sort((a, b) => a.v[2] - b.v[2]);
  for (const b of balls) {
    if (b.v[2] >= 0) continue;
    const far = Math.hypot(...b.v);
    const lamp: Vec = b.kind === 1 ? [0, 0, 1] : unit(add(unit(add(s, v, -1)), [-0.3, 0.35, 0.75], 0.8));
    chip.same = { ...chip.same, lamp };
    chip.square(ball, {
      ...DOT,
      kind: b.kind,
      mid: [...page(b.v), Math.max(b.least, (focal * b.r) / Math.sqrt(Math.max(1, far * far - b.r * b.r)))],
      body: after(V, F),
      wash: b.kind === 1 ? inks.warm! : inks.sea!,
      red: b.kind === 1 ? 1 : 0,
      fade: born,
    });
  }
  chip.same = { ...chip.same, lamp: [0, 0, 1] };
}

/** What each planet is drawn as, from the Sun outwards. */
const GLOBE = [8, 6, 4, 5, 9, 10, 11, 12] as const;
/** The rings of a planet, seen from here and in the light that the planet stands in. Those of Saturn may be only a hundred million years old. */
function ringsOf(id: WorldId, at: Vec, lit: Vec) {
  const view = after(eye.view, places[id].frame);
  const eye_ = turned(back(view), times(at, -1));
  const lines = rings(id, eye_, turned(back(view), lit));
  if (!lines) return undefined;
  return { lines, view, eye: eye_, fade: id === 'saturn' ? smooth(1.1e8, 9e7, is.ago) : 1 };
}
/** What belongs to the comet beside the lump itself: its path, its two tails and its jets. */
function comet(look: Parameters<Sky['shine']>[0], v: Vec, ev: Mat, fromSun: Vec): void {
  const h = look.high;
  const p = cometAt(is.ago, cometTurn.shown);
  const next = cometAt(is.ago, cometTurn.shown + 1e-5);
  const [sun, ahead] = [unit(times(p, -1)), unit(add(next, p, -1))];
  if (eye.place.id === 'comet')
    sky.strokes(cometPath(is.ago), ev, fromSun, AU, smooth(1e11, 1e12, h) * smooth(3e15, 4e14, h));
  const awake_ = awake(Math.hypot(...p));
  if (awake_ < 0.01) return;
  const from = add(fromSun, p, -1);
  // from as far as its whole path the tail would be too short to see, so it is drawn no shorter than this
  const long_ = Math.max(9e10 * awake_, (-v[2] / focal) * 46 * awake_);
  sky.strokes(tails(sun, ahead, sec), ev, from, long_, awake_ * smooth(2e7, 2e9, h), { least: 0.9 });
  sky.strokes(jets(sun, sec), ev, from, cometLong(is.ago), awake_ * smooth(3e6, 6e5, h), { most: 60 });
}
/** How the page is told to the chip: how far it opens each way, and where on it lies what is looked at. */
const lens = (): [number, number, number, number] => [
  (2 * focal) / W,
  (2 * focal) / H,
  (mid[0] / W) * 2 - 1,
  1 - (mid[1] / H) * 2,
];
function draw(dt: number): void {
  const V = eye.view;
  const h = eye.high;
  const L = lens();
  ahead();
  const from = (id: PlaceId): Vec => eye.from(id, where);
  const inView = (id: PlaceId): Vec => turned(V, times(from(id), -1));
  const fromSun = from('sun');
  const look = { view: V, focal, ago: is.ago, high: h };
  const at = eye.place.id;
  const home = isHome(at);
  chip.same = {
    ...inks,
    lens: L,
    page: [W, H],
    dpr: sharp,
    sec,
    dark: dark ? 1 : 0,
    lamp: [0, 0, 1],
    age: is.ago / 1e9,
  };
  chip.begin(W, H, sharp);
  const inside = smooth(20.2, 18.6, Math.log10(h)) * smooth(1.35e10, 1.25e10, is.ago);
  const inv = back(V);
  const ground_ = at === 'earth' && h < 4e5 ? overLand(is.ago) : undefined;
  const scene = ground_ && land.scene(ages?.from ?? is.ago);
  // the ground has a sky of its own, and inside a thing there is none
  const open = !(scene && plot && h < 8e4);
  if (open) {
    // near the Sun the stars are where they really are, and only the faint ones between them are not
    const known = smooth(1e20, 3e19, Math.hypot(...fromSun));
    chip.sheet(skySheet, { back: inv, fade: inside * (dark ? 0.8 : 0.5) * (1 - 0.7 * known) });
    const fromGalaxy = from('galaxy');
    around.galaxies(look, fromGalaxy);
    around.stars(look, where.sun, fromSun);
    const spun = after(V, aboutY(-galaxyTurn.shown * Math.PI * 2));
    const local_ = turned(aboutY(galaxyTurn.shown * Math.PI * 2), fromGalaxy);
    sky.disc(
      look,
      spun,
      local_,
      mix(1, at === 'sagittarius-a' ? 0 : dark ? 0.3 : 0.2, smooth(19.8, 17.5, Math.log10(h))),
    );
  }

  // ---- round the Sun
  const E = places.sun.frame;
  const near = h < 1e17 && home;
  const bodies: Body[] = [];
  const list: Name[] = [];
  /** Where each thing is on the page, for the things that are not simply in the middle of their own place. */
  const spots = new Map<string, { v: Vec; r: number } | undefined>();
  if (near && open) {
    const ev = after(V, E);
    const f = turned(back(E), fromSun);
    sky.dust(look, ev, f, sec);
    around.comets(look, E, fromSun);
    const sunR = wide('sun', is.ago);
    const loose = 1 / weight(is.ago);
    sky.paths(look, ev, f, loose, (is.ago < -7.5e9 ? widest(is.ago) : 0) / AU);
    sky.jets(look, V, fromSun, sec);
    round_('sun', look, fromSun);
    const swallowed = (i: number): number =>
      is.ago < -7.5e9 ? smooth(1, 1.03, (PLANETS[i]![1] * loose * AU) / widest(is.ago)) : 1;
    const lit = smooth(4.5679e9, 4.567e9, is.ago);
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
      const there = smooth(born + 3e6, born, is.ago) * swallowed(i);
      if (i !== 2)
        bodies.push({
          id: PLANET_IDS[i]!,
          name: n,
          at: turned(V, add(turned(E, planetAt(i, planetTurn[i]!.shown, loose)), fromSun, -1)),
          r: r * Math.cbrt(there),
          kind: GLOBE[i]!,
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
      there: smooth(4.567e9, 4.55e9, is.ago) * swallowed(2),
    });
    bodies.push({
      id: 'moon',
      name: 'The Moon',
      at: inView('moon'),
      r: 1.7374e6,
      kind: 2,
      wash: inks.matter!,
      there: smooth(4.5e9, 4.4995e9, is.ago) * swallowed(2),
    });
    if (thereIs('comet', is.ago)) {
      const c = inView('comet');
      bodies.push({
        id: 'comet',
        name: 'Halley’s Comet',
        at: c,
        r: cometLong(is.ago),
        kind: 3,
        wash: inks.matter!,
        there: 1,
      });
      comet(look, c, ev, f);
    }
    bodies.sort((a, b) => a.at[2] - b.at[2]);
    const sunAt = bodies.find((b) => b.id === 'sun')!.at;
    for (const b of bodies) {
      if (b.there < 0.02 || (b.id === 'earth' && h < 8e4 && overLand(is.ago))) continue;
      const far = Math.hypot(...b.at);
      const size = (b.r * focal) / Math.max(1, -b.at[2]);
      const least = b.id === 'sun' ? 2.6 : b.id === 'moon' ? 1 : b.kind === 9 || b.kind === 10 ? 2.3 : 1.7;
      const close = far < b.r * 60 && b.kind !== 3;
      if (!close && b.at[2] >= 0) continue;
      if (b.id === 'moon' && h > 6e10) continue;
      const [x, y] = b.at[2] < 0 ? page(b.at) : [mid[0], mid[1]];
      const inFront = b.at[2] < 0;
      // round the Earth the reader brings a lamp, because its night and day are far too quick to look at
      const lamp: Vec = unit([-0.52, 0.55, 0.72]);
      const real = unit(add(sunAt, b.at, -1));
      const own = b.id === at && b.kind !== 3 ? smooth(9.4, 8.6, Math.log10(h)) : 0;
      light = b.kind === 1 ? [0, 0, 1] : unit(add(times(real, 1 - own), lamp, own));
      const r = inFront ? Math.max(size, least) : 9000;
      if (x < -r * 1.3 - 20 || x > W + r * 1.3 + 20 || y < -r * 1.3 - 20 || y > H + r * 1.3 + 20) {
        if (!close) continue;
      }
      const bodyFrame =
        b.id === 'sun' || b.kind === 3 ? after(E, aboutY(sec * 0.05)) : places[b.id as PlaceId].frame;
      chip.same = { ...chip.same, lamp: light };
      const angular = close ? (focal * b.r) / Math.sqrt(Math.max(1, far * far - b.r * b.r)) : r;
      const round = isWorld(b.id) && size > 5 && inFront ? ringsOf(b.id, b.at, light) : undefined;
      if (round) sky.strokes(round.lines[0], round.view, round.eye, b.r, round.fade * b.there, { most: 60 });
      chip.square(ball, {
        kind: b.kind,
        near: close && b.kind !== 1 ? 1 : 0,
        mid: [x, y, close ? Math.min(20000, angular * (far / Math.max(-b.at[2], far * 0.2))) : r],
        c0: times(b.at, 1 / b.r),
        body: after(V, bodyFrame),
        wash: b.wash,
        fade: b.there,
        ...(b.id === 'sun' ? face('sun') : PLAIN),
        ...(b.kind === 4 ? Earth.ground(is.ago) : { heat: 0, wet: 0, frostN: 90, frostS: 90, frostly: 0 }),
      });
      if (round) sky.strokes(round.lines[1], round.view, round.eye, b.r, round.fade * b.there, { most: 60 });
      if (b.id === 'earth' && size > 26 && inFront) {
        const v = speedAt(Math.max(is.ago, 0));
        earth.draw({
          view: V,
          frame: places.earth.frame,
          mid: b.at,
          size: angular,
          ago: Math.max(is.ago, 0),
          soft: clamp(is.running || held ? v * 0.3 : 1, 1, 14),
          states: universe.shows('state'),
          fade: smooth(26, 60, size),
          dt,
        });
      }
      if (b.id === 'earth' && is.ago > MEET - 4e6 && is.ago < MEET + 2e6 && h < 1e9) {
        const e = turned(back(places.earth.frame), from('earth'));
        const eview = after(V, places.earth.frame);
        const u = smooth(MEET + 1.6e6, MEET, is.ago);
        if (is.ago > MEET - 5e4) {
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
              fade: smooth(MEET - 5e4, MEET, is.ago),
              ...PLAIN,
              ...Earth.ground(4.5e9),
            });
        }
        if (is.ago < MEET) {
          const heat = smooth(MEET - 2.4e6, MEET, is.ago);
          sky.strokes(
            ring(sec, heat, e),
            eview,
            e,
            6.371e6,
            smooth(MEET - 4e6, MEET - 2e6, is.ago) * smooth(MEET, MEET - 1e5, is.ago),
            { most: 60 },
          );
        }
      }
      const behind =
        b.id !== 'sun' &&
        b.at[2] < sunAt[2] &&
        Math.hypot(x - page(sunAt)[0], y - page(sunAt)[1]) < (sunR * focal) / -sunAt[2] + 6;
      if (b.there > 0.5 && !behind) spots.set(b.id, { v: b.at, r: b.r });
    }
  } else if (!near && h < 3e22 && (home || h > 3e19)) {
    const v = inView('sun');
    if (v[2] < 0 && is.ago < 4.568e9)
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

  if (ground_ && scene && plot) {
    const [lon, lat] = earth.carried(plot, is.ago);
    // the ground is told by today's east and south, and the Sun by those of that time
    const [e, s] = earth.ways(plot, is.ago);
    const [east, south] = waysAt(lon, lat);
    const p = local(lon, lat);
    const M = after(after(V, places.earth.frame), [e[0], p[0], s[0], e[1], p[1], s[1], e[2], p[2], s[2]]);
    land.cast = stage_.cast;
    footing = M;
    const turn = ages && turnOf(eye.trip?.t ?? 1);
    // on the way to another age it is the hour that was left, then none, and then the one that is there
    const [hour, pace] = turn
      ? [turn.over < 0.5 ? ages!.from : ages!.to, turn.speed]
      : [is.ago, speedAt(is.ago)];
    const light = turnedBy(lightAt(hour, lat, pace), Math.atan2(dot(e, south), dot(e, east)));
    // the Sun lights the ground, and by night and in the rush of years there is one even light
    const plain = unit([-0.52, 0.55, 0.72]);
    const lit = light.hours * smooth(-0.05, 0.12, light.sun[1]) * smooth(9e4, 1.2e4, h);
    chip.same = { ...chip.same, lamp: unit(add(times(plain, 1 - lit), turned(M, light.sun), lit)) };
    const sight: Look = {
      ...{ view: M, high: h, focal, lens: L, page: [W, H], sec, dt, inks },
      at: ground_,
      ...{ ago: is.ago, speed: speedAt(is.ago), light, dark, south: lat < 0 },
      // the leaf makes room for what is inside it
      fade: smooth(3.8e5, 8.2e4, h) * smooth(2.4e-4, 7e-4, (h * H) / focal),
    };
    if (turn && ages) {
      const { stands, over, comes } = turn;
      if (over < 1) land.draw(scene, { ...sight, ago: ages.from, risen: stands });
      const next = over > 0 && other?.scene(ages.to);
      if (next) other!.draw(next, { ...sight, ago: ages.to, fade: sight.fade * over, risen: comes });
    } else land.draw(scene, sight);
    chip.same = { ...chip.same, lamp: [0, 0, 1] };
    if (h < 8e4) list.length = 0;
    // one of each kind that can be gone up to has its name over it
    if (h > 2.5 && h < 60 && !eye.trip && !land.cast.length) {
      const told = new Set<string>();
      const words_ = taken();
      for (const { other, at: v, tall } of land.others(M)) {
        if (!other.made || other.key === land.chosen?.key || told.has(other.name) || v[2] >= -0.5) continue;
        const [on, y] = page(v);
        // over the head, or at the feet where there are words already
        const half = other.name.length * 5.2 + 8;
        // the name of what stands at the side of the page moves in a little
        const x = Math.min(Math.max(on, half), W - half);
        const free = (mid_: number): boolean =>
          !words_.some(
            (b) => x + half > b.x && x - half < b.x + b.w && mid_ + 9 > b.y && mid_ - 9 < b.y + b.h,
          );
        const place_ = [y - 8, y + (tall * focal) / -v[2] + 12].find(free);
        if (place_ === undefined || on < 0 || on > W || y < 0 || y > H) continue;
        told.add(other.name);
        const to = (): void => meetIt(other.key);
        list.push({ key: `other:${other.name}`, text: other.name, x, y: place_, size: 15, rank: 4, to });
      }
    }
  }

  // ---- the other stars that can be gone to
  for (const id of OTHERS) {
    const [low, high] = SIGHT[id];
    const v = inView(id);
    if (at === id && h < 1e18) round_(id, look, from(id));
    if (v[2] >= 0 || is.ago > lives[id].born || h < low || h > high || !(home || isStar(at))) continue;
    if (at === id && h < 1e18) continue;
    const { blue, red } = colour(kelvin(id, is.ago));
    chip.square(ball, { ...DOT, mid: [...page(v), 2.6], wash: inks.warm!, blue, red });
  }

  // ---- the middle of the galaxy
  const heart = from('sagittarius-a');
  const here = at === 'sagittarius-a';
  const lamp0 = chip.same.lamp;
  chip.same = { ...chip.same, lamp: [0, 0, 1] };
  if (here && h < 1e17) {
    const v = inView('sagittarius-a');
    sky.heart(
      look,
      { mid: page(v), off: heart, back: inv },
      gasTime,
      smooth(1.32e10, 1.2e10, is.ago),
      inside * (dark ? 0.8 : 0.5),
    );
    for (const s of sky.swarm(look, heart, 2026 - is.ago)) {
      const p = turned(V, add(s.at, heart, -1));
      if (h < 2.5e15) {
        const n = nameAt(s.name, s.name, p, 0, s.name === 'S2' ? 6 : 2);
        if (n) list.push({ ...n, size: 14 });
      }
    }
  }
  chip.same = { ...chip.same, lamp: lamp0! };

  // ---- a planet of another star, with its star on the side that it always shows to it
  if (at === 'exoplanet' && h < 1e17) far_(from('exoplanet'));
  else if (h > 6e16 && h < 4e19 && (home || at === 'exoplanet') && thereIs('exoplanet', is.ago)) {
    const v = inView('exoplanet');
    if (v[2] < 0) chip.square(ball, { ...DOT, mid: [...page(v), 1.9], wash: inks.warm!, red: 1 });
  }

  if (at === 'white-dwarf' && !earlier(at) && h < 1e15) {
    const v = turned(V, add(turned(places[at].frame, mateOf()), from(at), -1));
    // not while it is behind the one that is held
    const [middle, rim] = [inView(at), wide(at, is.ago) / h];
    const clear = dot(unit(v), unit(middle)) < Math.sqrt(Math.max(0, 1 - rim * rim)) || v[2] > middle[2];
    const n = clear && is.ago < lives[at].born && nameAt('sirius', 'Sirius', v, bright(is.ago)[0], 5);
    if (n) list.push(n);
  }

  // ---- everything in space that has a name and is found here
  for (const l of here_) {
    const id = l.holds;
    const inside = near && (!id || isHome(id)) && id !== 'solar-system';
    const s = inside ? spots.get(l.id) : id && thereIs(id, is.ago) ? { v: inView(id), r: 0 } : undefined;
    const n = s && nameAt(l.id, id ? called(id) : l.name, s.v, s.r, l.rank, id && (() => universe.visit(id)));
    if (n) list.push(n);
  }

  // ---- and everything on the ground of what is held
  said = undefined;
  const { frame: lies, radius } = eye.place;
  if (radius && h < 47 * radius && !(at === 'earth' && h < 8e4 && overLand(is.ago))) {
    const seen = view(dt);
    const e = turned(back(lies), from(at));
    const lines: number[] = [];
    for (const g of guests) {
      const s = g.show(seen);
      list.push(...(s.names ?? []));
      said ??= s.heading;
      for (const l of s.strokes ?? []) {
        const [a, b] = [local(...l.from), local(...l.to)];
        if (Math.min(dot(a, e), dot(b, e)) < radius) continue;
        const d = add(b, a, -1);
        const long = Math.max(1e-9, Math.hypot(...d));
        const heat = l.pen === undefined ? -1 : l.pen === 'hi' ? 2 : l.pen;
        lines.push(...times(add(a, b), 0.5), ...times(d, 1 / long), long / 2, l.wide, l.dark, heat);
      }
    }
    sky.onGround(lines, after(V, lies), e, radius);
  }

  const depths = at === 'earth' && h < 10 && overLand(is.ago) ? depthsHere() : undefined;
  const below = { high: h, focal, turn: eye.turned, middle: mid, page: [W, H], sec, dt, dark } as const;
  const low = !!depths && h < 1 && depths.shows(h, focal, H);
  if (!low) depths?.ahead(below);
  if (low || deep) {
    engraver!.begin(W, H, sharp, sec);
    small.style.visibility = low ? '' : 'hidden';
    deep = low;
  }
  if (low) {
    // inside a leaf nothing in the sky has a name
    list.length = 0;
    engraver!.surface = surfaceOf(dark);
    depths.show(below);
    for (const w of depths.said)
      if (w.ink > 0.4)
        list.push({
          ...{ key: `in:${w.name}`, text: w.name, x: w.x, y: w.y },
          ...(w.measure ? { face: 'italic', size: 15, rank: 2 } : { size: 17, rank: 3 }),
        });
  }
  const told = toldOf();
  // what is told of has its name on the page once
  shown = [...list.filter((n) => !told.some((t) => t.text === n.text)), ...told];
  const boxes = taken();
  // on a phone the page shows through behind the words at the top, for as far down as they go
  if (phone) {
    const words_ = [...document.querySelectorAll('#here > :not([hidden]):not(:empty)')];
    const foot = Math.max(...words_.map((x) => x.getBoundingClientRect().bottom)) - corner[1];
    $('#labels').style.setProperty('--said', `${Math.round(foot)}px`);
  }
  names.draw(shown, boxes, {
    w: W,
    h: H,
    dpr: sharp,
    ink: words.ink,
    paper: words.paper,
    hi: words.hi,
    dark,
    dt,
  });
  tape.draw({
    line,
    ago: is.ago,
    first: youngest(),
    last: BANG,
    speed: speedAt,
    marks: marksHere(),
    ink: words.ink,
    muted: words.ink,
    hi: words.hi,
    dpr: Math.min(devicePixelRatio || 1, 2),
  });
}
/** The ways of the ground as the eye has them, while there is ground under it. */
let footing: Mat | undefined;
/** What the guide is telling of has its name over it, with a line that leads to it. */
function toldOf(): Name[] {
  const { now } = stage_;
  if (!now || eye.trip) return [];
  const seen = view();
  const low = seen.place === 'earth' && seen.high < 5e4;
  return now.points.flatMap((id): Name[] => {
    const actor = now.players.find((p) => p.id === id);
    const stands = actor && footing && land.actor(id, footing);
    if (actor && !(stands && stands.at[2] < -0.5)) return [];
    const at = actor ? undefined : universe.where(id, seen.year);
    // from close by, a point that is known to a street or two is nowhere to be shown
    const put = !low && at && eye.place.id === 'earth' ? seen.put(...at) : undefined;
    const own = shown.find((n) => n.key === id);
    const [x, y] = stands ? page(stands.at) : put ? [put.x, put.y] : own ? [own.x, own.y] : [-1, -1];
    if (x < 0 || y < 0 || x > W || y > H || (put && put.face <= 0)) return [];
    const kind = actor && land.named(actor.form);
    const text = actor ? (actor.name ?? kind ?? '') : (universe.asset(id)?.name ?? '');
    const half = text.length * 5 + 12;
    const over = { x: clamp(x, half, W - half), y: y - LEAD - 10 };
    return text ? [{ key: `told:${id}`, text, ...over, size: 16, rank: 1e3, told: [x, y - 3] }] : [];
  });
}
const marksHere = (): { at: number; name: string }[] => [];

// ------------------------------------------------------------------------------------------------------------- the words
const write = (q: string, text: string): void => {
  const el = $(q);
  if (el.textContent !== text) el.textContent = text;
};
let acted = 0;
/** What stands in the universe for what was picked: a subject and a rule are seen in something that they are about. */
const seenOf = (picked: string | undefined): string | undefined => {
  const own = ofMind(picked);
  return own === undefined ? picked : placeFor(own);
};
/** How well it is known what is on the page. */
const SURE = {
  measured: '',
  drawn: 'This one is an example.',
  unknown: 'Nobody has been able to measure this.',
} as const;
/** What the ground is called from where the eye is. */
function onGround(): { readonly name: string; readonly say: string } | undefined {
  if (eye.place.id !== 'earth' || eye.high > 9e4) return undefined;
  const s = sceneAt(is.ago);
  const level = deep ? depthsHere()?.here : undefined;
  if (s && level) return { name: level.name, say: `${level.say} ${SURE[level.sure]}`.trim() };
  if (s && land.chosen && eye.high < 30) return land.chosen;
  // a drop is only one from close by
  // on a phone the words about the country make room for it once somebody goes on down, or if it has half of the page
  if (eye.high > (land.wet ? 0.04 : 0.9) || !s)
    return s && phone && (H < 480 || eye.high < AROUND * 0.7) && s.say.endsWith(EXAMPLE)
      ? { ...s, say: EXAMPLE }
      : s;
  const own = intoGround(s) ? chain(land.steps, groundHere()!)[0] : undefined;
  return own ?? s.leaf ?? s;
}
/** What was picked, while that is in view. A subject of the mind is seen here in something that it studies. */
function inView(): Asset | undefined {
  const about = seenOf(universe.state.picked);
  return universe.seen.some((x) => x.id === about) ? universe.asset(about!) : undefined;
}
let titled = '';
function heading(): { readonly name: string; readonly say: string } {
  const a = inView();
  const low = onGround();
  if (low) return a && !eye.trip ? { name: a.name, say: a.say ?? '' } : low;
  const { object, picked } = universe.state;
  // on the way to something it is already named, unless the way there leads past other things
  if (eye.trip && (picked === undefined || eye.place.id !== object || eye.trip.to !== object))
    return telling(moment());
  if (said && !eye.trip) return said;
  return a ? { name: a.name, say: a.say ?? '' } : telling(moment());
}
platesFrom(async () => (await import('@hkp/assets/plates')).default as unknown as Plates);

// ------------------------------------------------------------------------------------- what stands beside the universe
/** The page says where it wants to go, and the universe takes the reader there. */
const side = new SidePage($('#open'), {
  go: (id, t) => {
    goTo(id, { page: universe.state.page ?? null, ...(t !== undefined && { year: NOW - t }) });
  },
  page: (page) => universe.go({ page }),
  read: plainPage,
  here: () => {
    const open = withNow();
    return readable(open) ? { name: heading().name, gloss: '', open } : undefined;
  },
  find: (words) =>
    records
      .search(words)
      .filter((e) => readable(e.id))
      .slice(0, 30)
      .map((e) => ({
        name: e.name,
        gloss: records.tags[e.tags?.[0] ?? '']?.name ?? 'in the universe',
        open: e.id,
      })),
});
/** Whether there is a page about something. One that nobody has written is made from its record. */
const readable = (id: string): boolean => side.has(id) || plainPage(id) !== undefined;
universe.pages((id) => !side.stays && readable(id));
side.onchange = () => {
  // there may be no page by the name that was in a link
  universe.moved({ page: side.opened ?? null }, undefined, !!eye.trip);
  // a page about a subject moves the mind to it
  const about = side.opened ? mindOf(side.opened) : undefined;
  const bound = universe.mind.bound?.object ?? universe.state.mind.object;
  const spot = about && inMind(about) !== bound ? universe.mind.spot(inMind(about)) : undefined;
  if (spot) universe.mind.leave({ object: spot.object, at: spot.at, across: spot.across });
};
universe.watch(
  (s) => s.page,
  (page) => {
    // a plate, a lesson and the lists of them are pages of the site, and the rest stands beside the universe
    const own = page && pageAt(page);
    if (!own) {
      side.turn(page);
      return;
    }
    universe.moved({ page: null }, undefined, !!eye.trip);
    site.open(own);
  },
);
/** The pages, and the bar at the top that leads to them from anywhere. */
const site = new Site($('#open'), {
  surface: turnSurface,
  turned: (view) => {
    delete $('#open').dataset.opens;
    if (!view) keepAddress();
  },
  more: (words) =>
    records
      .search(words)
      .slice(0, 6)
      .map((e) => ({
        title: e.name,
        sub: records.tags[e.tags?.[0] ?? '']?.name ?? '',
        go: () => {
          site.close();
          goTo(e.id);
        },
      })),
});
/** How many times the universe was drawn. */
let drawn = 0;
/** The universe as a stage for the guide, and the guide itself. Without it everything else is as it was. */
const stage_ = new UniverseStage({
  get land() {
    return land;
  },
  heading,
  get busy() {
    return !!eye.trip || (eye.place.id === 'earth' && eye.high < LOW && land.behind > 0);
  },
  get moving() {
    return !!eye.trip;
  },
  get drawn() {
    return drawn;
  },
  day: (year, lat) => NOW - forenoon(waking(NOW - year, lat)),
});
const guide = new Guide({
  ...{ root: $('#guide'), stage: stage_ },
  nameOf: (id) => universe.asset(id)?.name,
  open: (id) => universe.go({ page: id }),
});
$('#ask').addEventListener('click', () => {
  site.close();
  guide.open();
});
// whoever takes the view, the date or a link into their own hands has the universe to themselves
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons) guide.yield();
});
canvas.addEventListener('wheel', () => guide.yield(), { passive: true });
$('#tape').addEventListener('pointerdown', () => guide.yield());
$('#run').addEventListener('click', () => guide.yield());
universe.onstep(() => guide.yield());
/** What the reader is with: what they picked, whoever they go along with, or else what is held. */
const withNow = (): string => seenOf(universe.state.picked) ?? universe.state.track ?? recorded(eye.place.id);
/** The two other sides of what the reader is with. Only the one that is not on the page is offered. */
$('#here .to-rule').addEventListener('click', () => turnTo('rule'));
$('#here .to-mind').addEventListener('click', () => turnTo('idea'));
/** The way down to the ground, and from there to the same piece of land long ago, and back to the year that one came from. */
const LONG_AGO = 6.62e7;
const cameFrom = (): number => (left && left.of === plot && left.ago < 1.2e5 ? left.ago : NOW - 1752);
$('#here .down').addEventListener('click', () => {
  if (onGround()) {
    fall(is.ago > 1.2e5 ? cameFrom() : LONG_AGO, undefined, plot);
    // where a village draws the eye already, that is the one to come down to
  } else fall(is.ago, undefined, eye.high < 3e4 && land.homely ? plot : landing(is.ago));
});
/** From so many degrees off the land one goes down to the open sea, and not to the shore. */
const OPEN = 4.5;
/** The land that is nearest to the middle of the view, or the sea if that is wide, or else Philadelphia. */
function landing(t: number): (Spot & { readonly sea?: true }) | undefined {
  const [lon, lat] = below();
  for (let r = 0; r < 60; r += 1.5) {
    if (r === OPEN && Math.abs(lat) < 88) {
      const here = earth.crust(lon, lat, t);
      if (here) return { ...here, sea: true };
    }
    for (let k = 0; k < (r ? 12 : 1); k++) {
      const a = (k / 12) * 2 * Math.PI;
      const y = lat + r * Math.sin(a);
      if (Math.abs(y) > 88) continue;
      const x = lon + (r * Math.cos(a)) / Math.max(Math.cos(y * RAD), 0.1);
      if (t < 1.2e5 && !land.dry(x, y, t)) continue;
      const spot = earth.crust(((x + 540) % 360) - 180, y, t);
      if (spot && (t < 1.2e5 || land.dry(spot.lon, spot.lat, t))) return spot;
    }
  }
  return earth.crust(PHILADELPHIA.lon, PHILADELPHIA.lat, 0);
}
/** Whether the way down leads to the sea. It is only asked again once the view or the date has changed enough. */
let asked = { key: '', sea: false };
function toSea(t: number): boolean {
  const key = [...below().map((v) => v.toFixed(1)), t.toPrecision(3)].join();
  if (key !== asked.key) asked = { key, sea: !!landing(t)?.sea };
  return asked.sea;
}
/** Goes up to somebody near the spot, who then stands still, to where all of them is on the page. */
function meetIt(key: string): void {
  land.choose(key);
  const { chosen } = land;
  if (chosen) fall(is.ago, chosen.person ? 1.5 : 3, plot);
}
$('#here .skin').addEventListener('click', () => {
  fall(is.ago, eye.high > INSIDE ? DEEPEST : 1.5, plot);
});
for (const [q, below] of [
  ['#here .into', false],
  ['#here .dig', true],
] as const)
  $(q).addEventListener('click', () => {
    land.below = below;
    land.choose(undefined);
    fall(is.ago, eye.high > INSIDE ? DEEPEST : below ? 0.6 : 4e-3, plot);
  });
/** From so close on the eye is inside of a thing, in metres. */
const INSIDE = 2e-3;
/** Inside of a thing the way is long, with much to see on it, so there one can stay where one is. Near its end that is no use. */
const canStay = (): boolean => {
  const T = eye.trip;
  const goes = !!T && T.from === T.to && !ages && !sweep && eye.high < INSIDE;
  return goes && Math.abs(Math.log(eye.high) - T.high[2]) > 1.5;
};
function stay(): void {
  if (!canStay()) return;
  eye.stay();
  is.running = runNext && is.ago > youngest();
}
$('#stay').addEventListener('click', stay);
$('#here .on').addEventListener('click', () => fall(is.ago, DEEPEST, plot));
$('#here .read').addEventListener('click', () => {
  keepAddress();
  side.open(withNow());
});

// ---------------------------------------------------------------------------------------------------- the two worlds
/** The page that a subject of the mind has. */
const mindPage = (id: string): string | undefined => pageOf(id, (page) => side.has(page));
/** The mind, with its own drawing and its own hands. What is done there by hand never moves the universe. */
const mind = new MindPanel({
  writer: (canvas) => new Names(canvas),
  over: () => document.querySelectorAll('#mini, .divide canvas'),
  read: (id) => {
    const page = mindPage(id);
    if (page) side.open(page);
  },
  touched: () => {
    divide.busy = 'mind';
  },
  turn: (on) => {
    const { picked } = universe.state;
    if (ruleOf(on)) {
      const idea = ideaFor(universe, inMind(on!));
      return idea ? () => universe.visit(idea) : undefined;
    }
    const idea = universe.asset(picked ?? '')?.type === 'idea' ? picked : undefined;
    const rule = ruleFor(idea ?? inMind(on ?? ''));
    return rule ? () => goTo(inMind(rule.id)) : undefined;
  },
});
function turnTo(side_: 'rule' | 'idea'): void {
  const id = withNow();
  if (side_ === 'rule') {
    const rule = ruleFor(id);
    if (rule) goTo(inMind(rule.id));
    return;
  }
  const idea = ideaFor(universe, id);
  if (idea) universe.visit(idea, { ...(universe.state.shown === 'universe' && { shown: 'both' }) });
}
/** The line from the rules to what follows them. */
const tether = new Tether();
/** The line between them. */
const divide = new Divide();
$('#open').append(mind.root, tether.root, divide.root);
stage.addEventListener('pointerdown', () => (divide.busy = 'universe'), true);
stage.addEventListener('wheel', () => (divide.busy = 'universe'), { capture: true, passive: true });
/** Goes to a concept, and both worlds show it, each in its own way. A field or a subject of the mind is `mind:sets`. */
function goTo(id: string, goal: Parameters<typeof universe.visit>[1] = {}): void {
  const own = ofMind(id);
  if (own === undefined) {
    // it was chosen to be seen, so the universe comes back if the mind has the whole page
    universe.visit(id, { ...(universe.state.shown === 'mind' && { shown: 'both' }), ...goal });
    return;
  }
  divide.busy = 'mind';
  const body = bodyFor(universe, own);
  const page = mindPage(own);
  const { opened } = side;
  universe.visit(id, {
    ...(body && { object: body }),
    ...(universe.state.shown === 'universe' && { shown: 'both' }),
    // a page about a subject turns to the one that is chosen
    ...(page && opened && mindOf(opened) && { page }),
    ...goal,
  });
}
mind.view.onchoose = (id, far) => {
  if (id !== undefined && universe.asset(id)?.type === 'idea') universe.visit(id);
  else if (id !== undefined) goTo(inMind(id));
  else if (far) universe.go({ picked: null, mind: { object: MIND, at: [0, 0], across: 1 } });
  else {
    // to touch nothing lets go, and both stay where they are
    universe.mind.moved({ object: MIND });
    universe.pick(null);
  }
};
/** The state says where the mind should be looked at, and this carries the eye there. A link that opens the page is there at once. */
universe.mind.carry(({ object, at, across }) => {
  mind.view.go(
    { on: object === undefined ? mind.view.on : ofMind(object), at, across },
    !!mind.root.hidden || !before,
  );
});
divide.onshare = () => {
  if (divide.shown !== universe.state.shown) universe.go({ shown: divide.shown });
};
universe.watch(
  (s) => s.shown,
  (shown) => divide.show(shown),
);
/** The line begins at the rules, and ends at the thing in the universe that follows them, or at the edge of the universe. */
function drawTether(): void {
  const page = $('#open').getBoundingClientRect();
  const { edge } = mind.view;
  const box = mind.root.getBoundingClientRect();
  const id = withNow();
  const rule = ruleFor(id);
  const follows = rule && inCircle(rule);
  // a subject has no line, unless what is with the reader follows a rule
  const own = isRule(mind.view.on) || mind.view.on === 'mathematics' || mind.view.on === undefined;
  const both = !mind.root.hidden && !stage.style.visibility && edge && !eye.trip && (own || follows);
  const flat = box.y + box.height < page.height - 2 && box.width > page.width - 2;
  const [left, top] = [corner[0] - page.x, corner[1] - page.y];
  // whatever is in the middle of the universe is under the same rules
  let to: [number, number] = [left + (W - is.room.right) / 2, top + (H - is.room.bottom) / 2];
  if (follows) {
    const place = universe.asset(id)?.on === eye.place.id && universe.where(id, NOW - is.ago);
    const mark = place && view().put(...place);
    const { radius } = eye.place;
    const [x, y] = [left, top];
    if (mark) to = [mark.x + x, mark.y + y];
    else if (id === eye.place.id && radius) {
      const [w, h] = [W - is.room.right, H - is.room.bottom];
      const wide = Math.min((radius * focal) / Math.max(1, eye.high), Math.min(w, h) / 2);
      to = flat ? [x + w / 2 - wide, y + h / 2] : [x + w / 2 + wide, y + h / 2];
    }
  }
  tether.draw({
    ...{ w: page.width, h: page.height, dpr: sharp, ink: words.ink, paper: words.paper, hi: words.hi },
    from: both ? [edge[0] + box.x - page.x, edge[1] + box.y - page.y] : undefined,
    to,
    phone: flat,
  });
}
/** Shares the page between the two, beside a page that is open. */
let shared = '';
function share(): void {
  const { width: w, height: h } = $('#open').getBoundingClientRect();
  const { right, bottom } = side.room;
  const stacked = w < 721;
  // there is no room for three on a phone or a tablet, so the page leaves only the one that the reader is busy with
  const tight = stacked ? bottom > h * 0.3 : right > 0 && w - right < 640;
  const alone = tight ? divide.busy : undefined;
  const key = [w, h, right, bottom, divide.share, alone].join();
  if (key === shared) return;
  shared = key;
  const all = { x: 0, y: 0, w: w - right, h: h - (stacked ? bottom : 0) };
  const nothing = { x: 0, y: 0, w: 0, h: 0 };
  const at = divide.set(all, stacked);
  divide.root.hidden = !!alone;
  const m = alone ? (alone === 'mind' ? all : nothing) : at.mind;
  const u = alone ? (alone === 'mind' ? nothing : all) : at.universe;
  mind.place(m, stacked);
  stage.style.visibility = u.w < 2 || u.h < 2 ? 'hidden' : '';
  if (!stage.style.visibility)
    // the page may lie over the universe, which makes room for it by itself
    standIn({ left: 0, top: u.y, right: w - u.x - u.w - (m.w && !stacked ? 0 : right), bottom: 0 });
  $('#open').style.setProperty('--page-right', `${right}px`);
  $('#open').style.setProperty('--mind-right', `${stacked ? 0 : m.w}px`);
  $('#open').style.setProperty('--divide-x', `${stacked ? w - right : u.w}px`);
  $('#open').style.setProperty('--divide-y', `${stacked ? m.h : h}px`);
  $('#open').style.setProperty('--mind-top', `${stacked ? m.h : 0}px`);
}
/** The small map says what was touched, and is told on every frame where the reader is. It keeps nothing itself. */
const map = new MiniMap($('#mini'), {
  ...{ fields: minds, subjects: mathematics, links: leans },
  kinds: kindsAt,
  nearest: nearestTo,
  pick: (id) => {
    // on a page a subject leads to its own page, and everything else is in the universe
    const own = ofMind(id);
    if (site.view && own && subjects.has(own)) {
      site.open(`plates--${own}`);
      return;
    }
    site.close();
    // it goes there at the date that the map shows
    goTo(id, id in places || thereAt(id, is.ago) ? { year: NOW - is.ago } : {});
  },
  date: (ago, atOnce) => {
    site.close();
    is.running = false;
    acted++;
    if (atOnce) {
      if (!eye.trip) is.ago = clamp(ago, youngest(), BANG);
    } else universe.go({ year: NOW - ago, running: false });
  },
  size: (across) => {
    site.close();
    if (eye.trip) return;
    acted++;
    moved = sec;
    eye.zoom((across * focal) / shorter() / eye.want);
  },
});
if (!read(location.hash) || Site.read(location.hash)) is.ago = 0;
/** Which world the thing is in that was chosen last. */
function worldOf(id: string | undefined): Realm | undefined {
  const own = ofMind(id);
  if (own === undefined) return id ? 'matter' : undefined;
  if (isRule(own)) return 'maths';
  return fieldOf(own)?.id === 'mathematics' && own !== 'mathematics' ? 'maths' : 'mind';
}
/** The map lies over both worlds, and it makes room for the page beside them. */
function layMap(): void {
  if (isInside) return;
  const { width, height } = $('#open').getBoundingClientRect();
  const slot = site.slot;
  if (slot) {
    // a page keeps a place for it at its top right
    const full = Math.min(330, width - 16);
    map.room = {
      ...{ where: 'page', full, top: slot.top, foot: 0 },
      right: slot.right,
      rest: Math.min(slot.rest, full),
    };
    return;
  }
  const w = width - side.room.right;
  const narrow = width < 721;
  const low = narrow && H < 400 && height < 720;
  $('#open').classList.toggle('low', low);
  // at the bottom right, and between the two worlds when both are there
  const here = $('#universe').getBoundingClientRect();
  const all = $('#open').getBoundingClientRect();
  const beside = here.width > 2 && here.width < w - 40;
  const above = here.height > 2 && here.height < height - 40;
  const full = Math.min(beside ? 292 : 330, w - 16);
  // it rests small wherever at its full size it would cover what the reader looks at
  const rest = phone || w < 1100 ? clamp(height * 0.17, 104, 150) : full;
  // how far the map reaches into the mind. Most of it is on the side of the universe, where there is more room
  const over = beside ? rest * 0.1 : 0;
  $('#open').style.setProperty('--map-over', `${over && over + 10}px`);
  // and how much of the corner of each world it takes when one is below the other, for the words to go round it
  const taken = above && phone ? [rest + 18, rest * 0.465 + 8] : [0, 0];
  $('#open').style.setProperty('--map-corner-w', `${taken[0]}px`);
  $('#open').style.setProperty('--map-corner-h', `${taken[1]}px`);
  map.room = {
    ...{ where: 'universe', rest, full },
    right: beside ? Math.min(here.right - all.left + over, w - 14) : w - (phone ? 10 : 22),
    foot: above && phone ? here.top - all.top + rest * 0.465 : height - (phone ? 130 : 106),
  };
}
const lenses = new LensList($('#lens'), (lens) => universe.go({ lens }));

/** This view has an address, and the browser keeps those of the ones before it. So its Back is the only one there is. */
function keepAddress(link = universe.address): void {
  if (site.view) return;
  if (link !== location.hash) history.replaceState(history.state, '', link);
}
universe.onstep((left, came) => {
  const next = side.step();
  keepAddress(left);
  history.pushState(next, '', came);
});
addEventListener('popstate', () => {
  const page = Site.read(location.hash);
  if (page) {
    site.open(page, true);
    return;
  }
  site.close(true);
  universe.follow(location.hash || '#earth', true);
  side.came();
});

/** A rule that is not about the universe lies outside the circle on the small map, and is mathematics like any other. */
const onChart = (id: string): string => {
  const rule = isRule(id.slice(5)) ? ruleOf(id.slice(5)) : undefined;
  return rule && !inCircle(rule) ? inMind('mathematics') : id;
};
/** What is on the page when the Earth is so near that it is the ground, or something that lives there, or what that is made of. */
function nearType(across: number): string | undefined {
  if (
    (eye.trip && eye.trip.to !== 'earth') ||
    eye.place.id !== 'earth' ||
    (universe.state.picked ?? 'earth') !== 'earth'
  )
    return undefined;
  if (across > 2e5) return undefined;
  if (across > 3e-3) return 'lands';
  return across > 1e-7 ? 'cells' : 'particles';
}
function tell(dt = 0): void {
  const { id } = eye.place;
  const out: PlaceId = eye.high > 7e22 ? 'universe' : eye.high > 2e18 && id !== 'galaxy' ? 'galaxy' : id;
  layMap();
  const held = thereIs(id, is.ago) ? out : id;
  const reads = site.view;
  if ($('#open').dataset.opens) return;
  const across = (eye.high * shorter()) / focal;
  if (!isInside)
    map.show({
      // what is held stays chosen, even while the view opens wide because it has not been made yet
      at: (reads
        ? [inMind(reads.subject ?? ''), inMind(fieldOf(reads.subject ?? '')?.id ?? '')]
        : [
            universe.state.picked ?? '',
            universe.state.track ?? '',
            eye.trip ? eye.trip.to : held,
            ...(divide.want > 0 && mind.view.on
              ? [inMind(mind.view.on), inMind(fieldOf(mind.view.on)?.id ?? '')]
              : []),
          ]
      ).map(onChart),
      across,
      on: reads ? undefined : nearType(across),
      world: reads
        ? (worldOf(reads.subject && inMind(reads.subject)) ?? 'mind')
        : (worldOf(universe.state.picked) ?? 'matter'),
      ...(divide.want > 0 &&
        !reads && {
          thought: { at: onMap(mind.view.look.x, mind.view.look.y), wide: 1 / mind.view.look.m },
        }),
      // what is known on a page is known today
      ago: reads ? 0 : is.ago,
      say: sayWhen(is.ago, sweep ? is.ago / 50 : Math.max(speedAt(is.ago), is.ago / 200)),
      dark,
      dt,
    });
  side.show({ ago: is.ago, dark, dt });
  share();
  if (makeRoom()) resize();
  const w = heading();
  write('#here h2', w.name);
  if (titled !== `${w.name} ${W}`) {
    titled = `${w.name} ${W}`;
    // a word that is too long to end before the eye begins below it
    const h2 = $('#here h2');
    h2.classList.remove('long');
    h2.classList.toggle('long', phone && h2.scrollWidth > h2.clientWidth + 1);
  }
  write('#here .say', eye.trip ? '' : w.say);
  const id_ = withNow();
  $('#here .read').hidden = !!eye.trip || side.opened === id_ || !readable(id_);
  const idea = ideaFor(universe, id_);
  // the ground has no other sides of its own
  const ground = !!onGround() && !inView();
  $('#here .to-rule').hidden = !!eye.trip || ground || ruleFor(id_)?.id === mind.view.on || !ruleFor(id_);
  $('#here .to-mind').hidden = !!eye.trip || ground || !idea || idea === universe.state.picked;
  write(
    '#here .touch',
    acted > 2 || eye.trip
      ? ''
      : phone
        ? 'Drag to turn it. Pinch to come closer. Drag the line below to move through time.'
        : 'Drag to turn it. Scroll to come closer. Drag the line below to move through time.',
  );
  const v = speedAt(Math.max(is.ago, youngest()));
  write('#date b', sayWhen(is.ago, sweep ? Math.max(v, is.ago / 50) : v));
  write('#date span', saySpeed(v));
  const way = $('#here .down');
  // whoever looks at one thing down there has other ways to turn
  const low_ = onGround();
  way.hidden =
    eye.place.id !== 'earth' ||
    !!eye.trip ||
    is.ago > FIRST_LAND ||
    !land.ready ||
    // face to face with somebody there is only the way on and the way back
    (!!low_ && !!land.chosen && eye.high < 5) ||
    // and from inside of a thing there is no way across to another age
    (!!low_ && (!!inView() || eye.high < INSIDE)) ||
    // half of a phone has no room for it
    (!!low_ && phone && H < 480) ||
    (!!low_ && is.ago < 1.2e5 && (plot?.plate ?? -1) < 0);
  const then = sayWhen(cameFrom(), 1);
  write(
    '#here .down',
    low_
      ? is.ago > 1.2e5
        ? `The same spot ${then.endsWith('ago') ? '' : 'in '}${then}`
        : 'The same spot 66 million years ago'
      : way.hidden || !toSea(is.ago)
        ? 'Go down to the ground'
        : 'Go down to the water',
  );
  $('#here .into').hidden =
    !low_ ||
    !!eye.trip ||
    eye.high > 90 ||
    !!(land.chosen && eye.high < 5) ||
    land.wet ||
    !land.scene(is.ago)?.leaf;
  // whoever has gone up again chooses anew
  if (eye.high > 120 && !eye.trip) land.below = false;
  const under = groundHere();
  const [inside, dug] = [eye.high < INSIDE, intoGround(land.scene(is.ago))];
  $('#stay').hidden = !canStay();
  $('#here .on').hidden = !low_ || !!eye.trip || !inside || eye.high < DEEPEST * 3;
  // from inside of one there is no way across to the other
  const { chosen } = land;
  if (inside && (dug || chosen)) $('#here .into').hidden = true;
  $('#here .skin').hidden = !low_ || !!eye.trip || !chosen || eye.high > 30;
  if (chosen) write('#here .skin', inside ? 'Come back up' : `Go into the ${COATS[chosen.made]}`);
  $('#here .dig').hidden = !low_ || !!eye.trip || eye.high > 90 || !under || !!chosen || (inside && !dug);
  write('#here .into', inside ? 'Come back up to the leaf' : 'Go into the leaf');
  if (under) write('#here .dig', `${inside ? 'Come back up to' : 'Go into'} the ${GROUNDS[under]}`);
  write('#run', is.running ? 'Hold time' : 'Let time run');
  // inside of a leaf or a stone there is nothing to choose between
  const looking = is.ago < 1e6 && id === 'earth' && eye.high < 3e8 && !eye.trip && !inside;
  lenses.show(looking ? universe.offered : [], universe.state.lens);
  $('#tape').setAttribute('aria-valuetext', $('#date b').textContent ?? '');
}

// ----------------------------------------------------------------------------------------------------------- the journeys
interface Going {
  readonly ago?: number | undefined;
  readonly high?: number | undefined;
  readonly view?: Mat | undefined;
  readonly run?: boolean | undefined;
  readonly seconds?: number | undefined;
  /** The spot stays the same, and only the age is another one. */
  readonly ages?: boolean | undefined;
}
/** All the way from here to the leaf over a spot, at a date, or as close as one can come to it. */
function fall(when: number, close = Math.min(eye.high, AROUND), to = plot): void {
  if (!to || !land.ready) return;
  // whoever comes down finds a morning in summer, and whoever is there already keeps the hour
  const stays = when === is.ago && !!onGround() && eye.high < 2e3 && when > 1e-6;
  const ago = stays ? when : morning(when, earth.carried(to, when)[1]);
  const high =
    land.leafy(to, ago) || (stays && (groundHere() || land.chosen)) ? close : Math.max(close, STANDING);
  // what is a sea today has no plate, and a plate may not have been there yet
  if (ago > 1.2e5 && to.plate < 0) return;
  const ages_ = to === plot && !!onGround() && Math.abs(ago - is.ago) > 100;
  bound = to;
  const [lon, lat] = earth.carried(to, ago);
  falls = true;
  universe.visit('earth', { year: NOW - ago });
  falls = false;
  go_('earth', {
    ...{ ago, high, run: true, ages: ages_ },
    view: facing(places.earth, lon * RAD, lat * RAD),
    seconds:
      (ages_ ? TURNS : 3) +
      1.04 *
        Math.abs(
          tight(Math.log(eye.high > 2e4 ? Math.max(eye.high, 1e7) : eye.high)) - tight(Math.log(high)),
        ),
  });
}
let runNext = false;
/** Whoever falls to the ground has a way of their own, and is not carried there. */
let falls = false;
/** The universe says where it should be, and this carries the eye there. What it leaves open is as suits what is gone to. */
universe.carry(({ object, across, year, at, running }) => {
  if (falls) return;
  const id = (object ?? eye.trip?.to ?? eye.place.id) as PlaceId;
  const stays = object === undefined;
  const high = across !== undefined ? (across * focal) / shorter() : stays ? eye.high : undefined;
  const ago = year === undefined ? undefined : NOW - year;
  const lands = id === 'earth' && at && high !== undefined && high < SEASONS;
  go_(id, {
    ago: lands && ago !== undefined ? waking(ago, at[1]) : ago,
    high,
    view:
      at && places[id].radius ? facing(places[id], at[0] * RAD, at[1] * RAD) : stays ? eye.view : undefined,
    run: running,
  });
});
/** Looking past what is held at the star that it belongs with, as they will be at that date, so that both are on the page. */
function pastIt(id: PlaceId, ago: number): Mat | undefined {
  const look = ([x, , z]: Vec, aside: number, above: number): Mat =>
    facing(places[id], Math.atan2(-z, x) + Math.PI + aside, above);
  if (id === 'white-dwarf') return look(mateOf(ago, siriusTurn.years(ago)), 0.29, 0.1);
  if (id === 'comet') return look(times(cometAt(ago, rounds(ago)), -1), 0.3, 0.42);
  return undefined;
}
function go_(id: PlaceId, how: Going = {}): void {
  const to = how.ago ?? fitting(id, is.ago);
  meet(id, to);
  place();
  eye.stand = standing(id, to);
  const look = how.view ?? pastIt(id, to);
  eye.round = eye.nod = 0;
  // only whoever falls has a piece of land that they are bound for
  if (!how.seconds) bound = undefined;
  [stride, waited] = [1, 0];
  eye.go(id, where, {
    high: how.high ?? eye.stand,
    ...(look && { view: look }),
    ...(how.seconds && { seconds: how.seconds }),
    soon:
      !!how.seconds ||
      (id === 'earth' && eye.place.id === id && (how.high ?? eye.stand) < LOW && eye.high > LOW),
  });
  sweep = Math.abs(to - is.ago) > 1e-6 ? { from: is.ago, to } : undefined;
  ages = undefined;
  if (how.ages) setOut(to);
  is.running = false;
  runNext = how.run ?? true;
  acted++;
  if (!still.matches) return;
  [is.ago, sweep] = [to, undefined];
  ahead();
  step(0);
}
/** Nobody can tell from higher than this what season it is, in metres. */
const SEASONS = 4e4;
/** Whoever comes down by hand while time runs comes out of heights where days fly past, so they have not chosen an hour either. */
function arise(h0: number): void {
  if (eye.place.id !== 'earth' || !plot || is.ago < 1e-6) return;
  if (is.running) {
    if (paceAt(h0) > HURRIED && paceAt(eye.high) <= HURRIED) is.ago = forenoon(is.ago);
  } else if (h0 > SEASONS && eye.high <= SEASONS && !universe.state.track)
    is.ago = waking(is.ago, below()[1]);
}
/** The moment to arrive at, when none was asked for: the same one, unless there would be nothing there to see. */
function fitting(id: PlaceId, t: number): number {
  if (id === 'solar-system') return t > 4.6e9 || t < 4.3e9 ? 4.5681e9 : t;
  if (id === 'sun') return t > 4.55e9 || Math.abs(t) < 4e9 ? 3e8 : t;
  if (id === 'supergiant') return 1.12e5;
  if (id === 'red-dwarf') return 1e8;
  if (id === 'neutron-star') return 1700;
  // the last swelling, just before its outer layers come off
  if (id === 'white-dwarf') return 1.262e8;
  if (id === 'comet') return t > 2300 || t < -1e3 ? 45 : t;
  if (id === 'black-hole') return 6.8e4;
  if (id === 'earth') return t > 4.49e9 ? START : t < 1 ? 526 : t;
  if (id === 'sagittarius-a') return t > 6e6 || t < 1 ? present() : t;
  if (id === 'moon') return t > 4.49e9 ? 4e9 : t;
  if (id === 'mars') return t > 4.5e9 || t < 3e9 ? 4.2e9 : t;
  if (id === 'venus') return t > 4.4e9 || t < 1 ? START : t;
  if (id === 'jupiter') return t > 4.5e9 || t < 1 ? 260 : t;
  if (id === 'saturn') return t > 4.5e9 || t < 1 ? 1.4e8 : t;
  if (id === 'uranus' || id === 'neptune') return t > 4.5e9 || t < 1 ? START : t;
  if (id === 'mercury') return t > 4.5e9 || t < 1 ? 4.1e9 : t;
  if (id === 'exoplanet') return t > 7.5e9 || t < 1 ? 2e9 : t;
  return t < 1e8 ? (id === 'universe' ? 1.36e10 : 1.3e10) : t;
}
const bend = (x: number): number => Math.asinh(x * 20);
const unbend = (x: number): number => Math.sinh(x) / 20;

// ------------------------------------------------------------------------------------------------------------ the reader
const points = new Map<number, { x: number; y: number; sx: number; sy: number; moved: boolean; t: number }>();
let held = false;
let pinch = 0;
let flick: [number, number] = [0, 0];
/** Where a hand is, from the corner of the part of the page that the universe has. */
const at_ = (e: MouseEvent): [number, number] => [e.clientX - corner[0], e.clientY - corner[1]];
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const [x, y] = at_(e);
  points.set(e.pointerId, { x, y, sx: x, sy: y, moved: false, t: performance.now() });
  eye.spin = [0, 0];
  flick = [0, 0];
  pinch = 0;
});
/** Comes closer to what is under the hand, and not only to the middle. */
function toward(by: number, x: number, y: number): void {
  stay();
  const before = eye.want;
  eye.zoom(by);
  const k = eye.want / before;
  if (eye.place.id === 'earth' && eye.high < 5e7 && k !== 1) {
    pull[0] += (x - mid[0]) * (1 - 1 / k) * k;
    pull[1] += (y - mid[1]) * (1 - 1 / k) * k;
  }
  const at = k < 1 && eye.high < LEADS ? ground(x, y) : undefined;
  if (at) led = { at, sec };
}
/** How much further the ground has to come so that the place under the hand stays there, while the eye catches up. */
const pull: [number, number] = [0, 0];
canvas.addEventListener('pointermove', (e) => {
  const p = points.get(e.pointerId);
  if (!p) return;
  const [x, y] = at_(e);
  const [dx, dy] = [x - p.x, y - p.y];
  if (Math.hypot(x - p.sx, y - p.sy) > 5) p.moved = true;
  if (p.moved) moved = sec;
  if (points.size === 1 && p.moved) {
    stay();
    eye.drag(dx, dy, focal);
    const dt = Math.max(8, performance.now() - p.t);
    flick = [mix(flick[0], (dx / dt) * 1000, 0.4), mix(flick[1], (dy / dt) * 1000, 0.4)];
  }
  [p.x, p.y, p.t] = [x, y, performance.now()];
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
  if (spot && guests.some((g) => g.touch?.(view(), p.x, p.y, spot))) return;
  universe.pick(null);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    acted += 0.1;
    moved = sec;
    toward(
      Math.exp(clamp(e.deltaY * (e.deltaMode ? 24 : 1), -140, 140) * (e.ctrlKey ? 0.012 : 0.0028)),
      ...at_(e),
    );
  },
  { passive: false },
);
/** The longitude and latitude at a point of the page, if there is ground. */
function ground(x: number, y: number): [number, number] | undefined {
  const { id, frame, radius } = eye.place;
  if (!radius || eye.high > 47 * radius) return undefined;
  const d = unit(turned(back(eye.view), [(x - mid[0]) / focal, (mid[1] - y) / focal, -1]));
  const e = eye.from(id, where);
  const b = dot(e, d);
  const q = b * b - dot(e, e) + radius * radius;
  if (q < 0) return undefined;
  const p = turned(back(frame), unit(add(e, d, -b - Math.sqrt(q))));
  return [Math.atan2(-p[2], p[0]) / RAD, Math.asin(clamp(p[1], -1, 1)) / RAD];
}
const timeline = $('#tape');
let tug: { x: number; t: number; v: number; ran: boolean } | undefined;
let glide = 0;
const toTime = (seconds: number): void => {
  is.ago = clamp(line.ago(line.seconds(is.ago) + seconds), youngest(), BANG);
};
timeline.addEventListener('pointerdown', (e) => {
  if (eye.trip) return;
  timeline.setPointerCapture(e.pointerId);
  tug = { x: e.clientX, t: performance.now(), v: 0, ran: is.running };
  is.running = false;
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
  is.running = tug.ran;
  tug = undefined;
  held = false;
};
timeline.addEventListener('pointerup', letGo);
timeline.addEventListener('pointercancel', letGo);
$('#run').addEventListener('click', () => {
  glide = 0;
  if (!is.running && is.ago <= youngest() + 1e-9) {
    // from the end there is only the way back, so it begins again where this view has something to tell
    const id = eye.place.id;
    is.ago =
      eye.high > 7e22
        ? BANG
        : eye.high > 2e18
          ? 1.36e10
          : id === 'earth'
            ? universe.state.lens === 'everything'
              ? BANG
              : FIRST_STATE
            : id === 'comet'
              ? 2300
              : isHome(id) || isStar(id)
                ? isStar(id)
                  ? lives[id].born + thing(id)!.began * 0.02
                  : 4.6e9 * 1.02
                : 60;
  }
  is.running = !is.running;
});
if (isInside) {
  root.dataset.inside = '';
  const inside: Inside = {
    ...{ universe, line, youngest, nearest: nearestTo, kinds: kindsAt, thereAt, plain: plainPage },
    now: () => {
      const { name, say } = heading();
      const across = (eye.high * shorter()) / focal;
      return {
        ago: is.ago,
        say: sayWhen(is.ago, sweep ? Math.max(speedAt(is.ago), is.ago / 50) : speedAt(is.ago)),
        speed: saySpeed(speedAt(Math.max(is.ago, youngest()))),
        ...{ running: is.running, going: !!eye.trip, across, object: eye.trip?.to ?? eye.place.id },
        ...{ with: withNow(), name, told: say, type: nearType(across) },
      };
    },
    speedAt: (ago) => speedAt(ago),
    goTo: (id, year) => goTo(id, year === undefined ? {} : { year }),
    date: (ago, atOnce) => {
      is.running = false;
      glide = 0;
      acted++;
      if (atOnce) {
        if (!eye.trip) is.ago = clamp(ago, youngest(), BANG);
      } else universe.go({ year: NOW - ago, running: false });
    },
    nudge: (seconds) => {
      if (eye.trip) return;
      acted++;
      toTime(seconds);
    },
    run: (on) => {
      if (on === undefined) $('#run').click();
      else is.running = on;
    },
    scale: (across) => {
      if (eye.trip) return;
      acted++;
      moved = sec;
      eye.zoom((across * focal) / shorter() / eye.want);
    },
    cover: (right) => {
      if (Math.abs(right - beside) < 0.5) return;
      beside = right;
      resize();
    },
    asset: (id) => universe.asset(id),
    seen: () => universe.seen,
    surface: (on) => {
      root.dataset.surface = on ? 'board' : 'paper';
    },
    ontouch: undefined,
  };
  for (const its of ['pointerdown', 'wheel'])
    addEventListener(its, () => inside.ontouch?.(), { capture: true, passive: true });
  window.inside = inside;
}
addEventListener('keydown', (e) => {
  if (!eye.trip && !site.view) {
    const by = { ArrowLeft: [0.09, 0], ArrowRight: [-0.09, 0], ArrowUp: [0, 0.09], ArrowDown: [0, -0.09] }[
      e.key
    ];
    if (document.activeElement === timeline && (e.key === 'ArrowLeft' || e.key === 'ArrowRight'))
      toTime(e.key === 'ArrowLeft' ? 0.5 : -0.5);
    else if (by)
      eye.turn(-by[0]! * Math.min(1, eye.high / 1e7 || 1), -by[1]! * Math.min(1, eye.high / 1e7 || 1));
    else if (e.key === '+' || e.key === '=') toward(0.75, ...mid);
    else if (e.key === '-') toward(1.33, ...mid);
    else if (e.key === ' ' && document.activeElement?.tagName !== 'BUTTON') $('#run').click();
    else return;
    e.preventDefault();
  }
});

// --------------------------------------------------------------------------------------------------------------- the beat
let before = 0;
let beats = 0;
let resting = 0;
let stopped = false;
const took: number[] = [];
function step(dt: number): void {
  sec += dt;
  if (resting > 0.5) return;
  if (!eye.trip) eye.follow(standing(eye.place.id, is.ago), closest(eye.place.id, is.ago));
  if (eye.trip) {
    place();
    const u = eye.step(going(dt), where);
    if (sweep) {
      // on the way down to the ground the date comes first
      const k = ages ? turnOf(u).years : eye.trip?.soon ? smooth(0, 0.3, u) : smooth(0.12, 0.9, u);
      is.ago = u >= 1 ? sweep.to : unbend(mix(bend(sweep.from), bend(sweep.to), k));
    }
    if (ages && plot && u < 1) ride(plot, [ages.off[0] * (1 - u), ages.off[1] * (1 - u)]);
    if (u >= 1) {
      arrived();
      sweep = undefined;
      is.running = runNext && is.ago > youngest();
    }
  } else {
    const h0 = eye.high;
    eye.step(dt, where);
    arise(h0);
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
  drawn++;
  guide.step(dt);
  mind.step(dt);
  if (divide.step(dt)) share();
  rule();
  if (
    is.running &&
    !eye.trip &&
    (stopped || eye.place.id !== 'earth' || eye.high > 3e8 || earth.loaded(is.ago))
  ) {
    is.ago = Math.max(youngest(), is.ago - (speedAt(is.ago) * dt) / (1 + (eye.behind / 0.8) ** 2));
    if (is.ago <= youngest()) is.running = false;
  }
  if (glide) {
    toTime(glide * dt);
    glide *= Math.exp(-dt * 3);
    if (Math.abs(glide) < 0.02) glide = 0;
  }
  if (is.ago < youngest()) is.ago = Math.min(youngest(), is.ago - Math.min(-1e-9, is.ago * dt * 3));
  galaxyTurn.step(dt, 0.1);
  for (const [i, p] of planetTurn.entries()) p.step(dt, 0.5 / (1 + i * 0.32));
  moonTurn.step(dt, 0.12);
  pairTurn.step(dt, 0.05);
  siriusTurn.step(dt, 0.1);
  cometTurn.step(dt, 1.2);
  // the gas round the hole keeps going at least slowly, and never too fast to follow
  const crossing = HOLE / 2 / 2.998e8 / 3.15576e7;
  gasTime += clamp(is.running ? (speedAt(is.ago) / crossing) * dt : 0, 5 * dt, 26 * dt);
  place();
}
function frame(t: number): void {
  if (stopped) return;
  const dt = Math.min(0.05, Math.max(0.001, (t - before) / 1000));
  if (before) took.push(t - before);
  before = t;
  step(dt);
  settle(dt);
  // under a page that covers it the universe rests
  resting = site.view ? resting + dt : 0;
  if (resting > 0.5) {
    tell(dt);
    requestAnimationFrame(frame);
    return;
  }
  if (!stage.style.visibility) draw(dt);
  const opened = side.opened && mindOf(side.opened);
  mind.draw({
    dark,
    dpr: sharp,
    dt,
    ink: words.ink,
    paper: words.paper,
    opened,
    notes: notesIn(universe, records),
  });
  drawTether();
  divide.draw(dark);
  tell(dt);
  // at rest the address says where this is, so that it can be sent to somebody or come back to
  if (acted && beats++ % 40 === 0 && !eye.trip && !is.running) keepAddress();
  if (took.length > 90) {
    const m = took.splice(0).sort((a, b) => a - b)[45]!;
    if (m > 27 && sharp > 1) sharp = Math.max(1, sharp - 0.25);
  }
  requestAnimationFrame(frame);
}
place();
guests.push(nations(earth));
for (const g of guests) g.wake?.(world);
eye.high = 6e7;
eye.stand = standing('earth', START);
eye.settle();
rule();
earth.wake();
void Promise.all(
  ['400 16px "TS Caps"', 'italic 400 14px "TS Small"', '400 17px "TS Small"', '400 30px "TS Display"'].map(
    (f) => document.fonts.load(f),
  ),
).then(() => {
  place();
  // a link can lead anywhere, and without one it begins today, with the map
  // a link that says nothing of a view is only a name, and both worlds show what it is for
  const whole = !!read(location.hash)?.year;
  const first = Site.read(location.hash);
  const led = !first && universe.follow(location.hash, true);
  if (first) {
    // the page is what was asked for, so the universe waits behind it
    $('#open').dataset.opens = 'true';
    site.open(first, true);
  }
  // the page begins with the universe alone, and the mind is opened from the eye
  if (!whole) universe.moved({ shown: 'universe' }, undefined, !!eye.trip);
  if (!led) {
    go_('earth', { ago: 0 });
    acted = 0;
  }
  // pages had an address of their own before the universe did
  const url = new URL(location.href);
  const page = url.searchParams.get('read');
  if (page) {
    url.searchParams.delete('read');
    history.replaceState(null, '', url);
    universe.moved({ page }, undefined, !!eye.trip);
  }
  side.came();
  requestAnimationFrame(frame);
});
/** For looking at a moment without waiting for it. */
Object.assign(window, {
  universe: {
    is: universe,
    map,
    side,
    eye,
    earth,
    get land() {
      return land;
    },
    /** The ground of the other age, for whoever goes from one to the next. */
    get other() {
      return other;
    },
    mind,
    divide,
    site,
    guide,
    stage: stage_,
    goTo,
    go: go_,
    stand: standIn,
    stop: () => {
      stopped = land.whole = true;
    },
    /** Lets it go on by itself again. */
    on: () => {
      stopped = land.whole = false;
      requestAnimationFrame(frame);
    },
    /** One picture of how it is now. */
    look: () => {
      draw(1);
      tell(1);
    },
    async at(
      id: PlaceId,
      high: number,
      when: number,
      o: { along?: number; above?: number; lens?: string; lon?: number; lat?: number; run?: number } = {},
    ) {
      await land.came;
      stopped = land.whole = true;
      universe.go({ lens: o.lens ?? 'everything' });
      eye.trip = undefined;
      sweep = undefined;
      eye.place = places[id];
      eye.off = [0, 0, 0];
      is.ago = when;
      eye.stand = standing(id, is.ago);
      eye.high = eye.want = high || eye.stand;
      eye.settle();
      const p = places[id];
      eye.view = facing(
        p,
        o.lon === undefined ? (o.along ?? p.from[0]) : (o.lon * Math.PI) / 180,
        o.lat === undefined ? (o.above ?? p.from[1]) : (o.lat * Math.PI) / 180,
      );
      is.ago = when;
      acted = 9;
      is.running = false;
      for (let i = 0; i < 4; i++) {
        settle(1);
        step(1 / 30);
      }
      settle(1);
      draw(1);
      for (let i = 0; i < 100 && id === 'earth' && !earth.loaded(is.ago); i++)
        await new Promise((r) => setTimeout(r, 100));
      // from close by the coasts come square by square
      for (let i = 0; i < 2 || (i < 100 && id === 'earth' && earth.behind); i++) {
        draw(1);
        await new Promise((r) => setTimeout(r, 30));
      }
      is.running = true;
      for (let i = 0; i < (o.run ?? 0) * 30; i++) {
        step(1 / 30);
        settle(1 / 30);
      }
      const v = speedAt(is.ago);
      is.ago = o.run ? is.ago : when;
      settle(1);
      // whoever comes down to the ground is taken to a good spot near by
      if (id === 'earth' && eye.high < LOW) {
        const goal = { ago: is.ago, high: eye.high, tip: eye.tip, focal, lens: lens() };
        do {
          land.expect(goal, eye.high);
          await new Promise((r) => setTimeout(r, 4));
        } while (land.floor);
        draw(1);
      }
      // how high the eye goes follows from the ground, so what can be seen is only known once that is there
      for (let i = 0; i < 3; i++) {
        await land.grown();
        draw(1);
      }
      for (let i = 0; i < 90; i++) tell(1 / 30);
      is.running = false;
      return { ago: is.ago, speed: v, high: eye.high };
    },
    /** Lets so many seconds go by without drawing them. */
    step(dt: number): void {
      step(dt);
      settle(dt);
    },
    /** The names that are on the page. */
    shown: () => shown,
    /** Takes the reader to the end of a journey at once, and lets some more seconds go by there. */
    arrive(more = 0): void {
      for (let i = 0; i < 3000 && eye.trip; i++) step(1 / 30);
      for (let i = 0; i < 30 + more * 30; i++) {
        step(1 / 30);
        settle(1 / 30);
      }
    },
    /** Lets time run from a moment, without drawing it, and says what is seen every other second. */
    play(id: PlaceId, from: number, most = 600): string[] {
      stopped = true;
      eye.trip = undefined;
      eye.place = places[id];
      is.ago = from;
      eye.stand = standing(id, is.ago);
      eye.high = eye.stand;
      eye.settle();
      is.running = true;
      const out: string[] = [];
      let t = 0;
      for (; t < most && is.running; t += 1 / 30) {
        step(1 / 30);
        settle(1 / 30);
        if (Math.floor(t / 2) !== Math.floor((t - 1 / 30) / 2))
          out.push(
            `${t.toFixed(0)}s ${sayWhen(is.ago, speedAt(is.ago))} ${eye.high.toExponential(1)} ${heading().name}: ${heading().say}`,
          );
      }
      return [...out, `${t.toFixed(0)}s end`];
    },
    seconds: (a: number, b: number) => line.seconds(a) - line.seconds(b),
    speedAt: (ago: number) => speedAt(ago),
    state: () => ({
      ago: is.ago,
      high: eye.high,
      place: eye.place.id,
      trip: eye.trip?.t,
      running: is.running,
      sharp,
      speed: speedAt(is.ago),
    }),
  },
});
