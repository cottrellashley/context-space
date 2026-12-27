// From the disc of dust to the young Earth on one line of time, with one eye that goes from the whole Solar System down to a
// single world. The disc and the impact each draw their own; between them the one fades into the other while both are far off.
import { makeLook, openChip } from './look.js';
import { makeImpact } from './impact.js';
import { state, SPAN, FIRST_SOLIDS } from './state.js';
import { loadGrowth, worldsAt } from './growth.js';
import { showFault } from './trouble.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const f = clamp((x - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); }, lerp = (a, b, f) => a + (b - a) * f;
const RE = 6371 / 149597870.7, TOUCH = 1.12, HOUR = 1 / 8766;                      // the Earth's radius in astronomical units; the hour of the touch in the simulation; an hour in years
const EARTH = 0.9;                                                                 // where on its path the Earth stands when it is reached: nobody knows, so it is chosen
// The line of time has three parts: the disc, the small worlds that run together, and the great impact. The middle one covers tens
// of millions of years. It ends with the last year before the impact, and going along that is also going closer, down to the Earth.
const A = 0.34, C = 0.64, RUN = 0.66, NEAR = 0.72;

const discCanvas = $('disc'), nearCanvas = $('c'); let chip, disc, near, grown;
const trouble = (e) => { showFault(e, nearCanvas); B.run = false; B.fault = e.kind ?? 'other'; };
const B = window.bench = { at: +(q.get('at') ?? 0.18), az: 118, el: 17, dist: 15, sharp: 1, run: true, t: 0, knobs: {}, years: 0, hour: 0 }, want = B.want = { at: B.at, az: B.az, el: B.el, dist: B.dist };
try {
  chip = await openChip();
  const grid = { nr: 256, np: 448, nz: 32, na: 32 };                               // under the strokes a coarser dust looks the same
  [grown, disc, near] = await Promise.all([loadGrowth(), makeLook(discCanvas, { dev: chip, trouble, grid, time: q.has('time') }), makeImpact(nearCanvas, { dev: chip })]);
} catch (e) { trouble(e); throw e; }
Object.assign(B, { disc, near, grown }); const END = near.data.hours.at(-1) - 0.3;
const fit = () => { const s = devicePixelRatio * B.sharp, w = Math.round(innerWidth * s), h = Math.round(innerHeight * s); disc.resize(w, h, 0.35); near.resize(w, h); }; fit(); addEventListener('resize', fit);

// What a spot on the line of time means. In the middle part f goes from 0 to 1.
const NEAR_DIST = 9 * RE, HIT = grown.stop * 1e6, FIRST = grown.dates[0] * 1e6, LEFT = 1e5, EARLY = 4e4, LONG = Math.log((HIT - LEFT - FIRST) / EARLY + 1);
const part = (x) => (x - A) / (C - A), hourAt = (x) => clamp((x - C) / (1 - C), 0, 1) ** 1.6 * END, atHour = (h) => C + (h / END) ** (1 / 1.6) * (1 - C);
const beforeAt = (x) => { const f = part(x); return f <= RUN ? HIT - yearsAt(x) : f <= NEAR ? Math.exp(lerp(Math.log(LEFT), 0, (f - RUN) / (NEAR - RUN))) : Math.max(TOUCH * HOUR, Math.exp(Math.log(TOUCH * HOUR) * (f - NEAR) / (1 - NEAR))); };      // years left until they touch
function yearsAt(x) { const f = part(x); return f <= 0 ? lerp(SPAN[0], FIRST, clamp(x / A, 0, 1)) : f <= RUN ? FIRST + EARLY * (Math.exp(f / RUN * LONG) - 1) : HIT - beforeAt(x); }

// The impact was worked out in a frame of its own. This turns the Solar System's frame into it, with the Sun where its light comes from.
const sun = [-0.62, -0.70, 0.36].map((x, _, a) => x / Math.hypot(...a)), up = (() => { const d = sun[2], n = [-sun[0] * d, -sun[1] * d, 1 - sun[2] * d], l = Math.hypot(...n); return n.map((x) => x / l); })();
const side = [up[1] * sun[2] - up[2] * sun[1], up[2] * sun[0] - up[0] * sun[2], up[0] * sun[1] - up[1] * sun[0]], east_ = (a) => [Math.sin(a), -Math.cos(a), 0];       // east: up crossed with the way to the Sun
const into = (v, earth, east) => { const a = -(v[0] * earth[0] + v[1] * earth[1]), b = v[0] * east[0] + v[1] * east[1], c = v[2]; return [0, 1, 2].map((i) => a * sun[i] + b * side[i] + c * up[i]); };

const outOf = (v, earth, east) => { const [a, b, c] = [sun, side, up].map((n) => v[0] * n[0] + v[1] * n[1] + v[2] * n[2]); return [-a * earth[0] + b * east[0], -a * earth[1] + b * east[1], c]; };      // and back

function paint(dt) {
  B.t += dt; const f = 1 - Math.exp(-dt * 6), wasYears = B.years, wasHour = B.hour;
  const rest = 0.28 * Math.pow(clamp(B.dist, 0.3, 40) / 15, 1.5);
  if (!B.held) {      // left alone, the date goes on by itself, at a pace that suits what is seen
    if (want.at < C) { const g = part(want.at); if (g > NEAR) want.at = Math.min(C, want.at + dt * Math.min(rest / beforeAt(want.at), 0.05) / -Math.log(TOUCH * HOUR) * (1 - NEAR) * (C - A)); else { const y = yearsAt(want.at), s = (yearsAt(want.at + 1e-6) - y) * 1e6; want.at += dt * rest / Math.max(s, 1); } }
    else if (want.at < 1) { const h = hourAt(want.at); want.at = Math.min(1, atHour(Math.min(END, h + dt * clamp(0.05 + 0.045 * Math.max(0, h - TOUCH), 0.05, 0.4)))); }
  }
  const slid = want.at - B.at; B.at = Math.abs(slid) < 2e-7 ? want.at : B.at + slid * (1 - Math.exp(-dt * 7)); for (const k of ['az', 'el']) B[k] += (want[k] - B[k]) * f; B.dist *= (want.dist / B.dist) ** f;
  const g = part(B.at), before = B.before = B.at >= C ? 0 : beforeAt(B.at); B.years = yearsAt(Math.min(B.at, C)); B.hour = B.at >= C ? hourAt(B.at) : TOUCH - before / HOUR;
  // the eye comes in to where the small worlds are, and in the last months goes down to the Earth, a power of ten at a time
  const inn = smooth(0, 0.16, g), down = smooth(0.76, 1, g), hold = smooth(0.76, 0.84, g), close = smooth(0.735, 0.78, g), angle = EARTH - 2 * Math.PI * Math.min(before, 1), earth = [Math.cos(angle), Math.sin(angle), 0], east = east_(angle), target = earth.map((x) => x * hold);
  const dist = B.dist / 15 * Math.exp(lerp(lerp(Math.log(15), Math.log(3.3), inn), Math.log(NEAR_DIST), down)), a = B.az * Math.PI / 180, e = Math.min(88, B.el + 24 * inn * (1 - down)) * Math.PI / 180, off = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)].map((x) => x * dist), fov = lerp(48, 38, down); B.scale = 2 * dist * Math.tan(fov * Math.PI / 360);
  const mix = 1 - smooth(Math.log(0.004), Math.log(0.05), Math.log(dist)); B.mix = mix; nearCanvas.style.opacity = mix;
  const worn = SPAN[1] / Math.max(SPAN[1], B.years);                                 // the last dust and rubble grind themselves away, about as fast as the time gone by grows
  if (mix < 1) {
    B.pace = Math.max(Math.abs(B.years - wasYears) / dt, (B.pace ?? 0) * Math.exp(-12 * dt)); const going = { pace: B.pace, rest, shutter: dt };      // a date that stops short lets the strokes settle, and does not snap them
    const S = B.S = state(B.years, going), worlds = g > 0 ? worldsAt(grown, B.years, { fast: S.fast, show: smooth(0, 0.10, g), before, earth: EARTH, close, other: outOf(near.fall(Math.max(0, before / HOUR - TOUCH)), earth, east).map((x, i) => x * RE + earth[i]) }) : null;
    disc.frame(B.years, { eye: off.map((x, i) => x + target[i]), target, fov, quiet: B.quiet, ring: [1, angle, 0.55 * close, close], worlds }, B.t, { ink: true, exposure: 140 * worn * Math.pow(Math.max(dist, 0.5) / 15, 0.8) * (dist > 15 ? Math.pow(dist / 15, -0.25) : 1), ...B.knobs }, going);
  }
  if (mix > 0) { const m = near.middle(B.hour), d = into(off, earth, east).map((x) => x / RE), away = smooth(Math.log(40), Math.log(400), Math.log(dist / RE)); near.frame(B.hour, { eye: d.map((x, i) => x + m[i]), target: m, up, sun, fov, quiet: B.quiet, pace: (B.hour - wasHour) / dt, far: [...into(east.map((x) => -x), earth, east), away] }, B.t, B.knobs); }
}

const SAY = [
  [0.0, 'The cloud has fallen in. Most of it is in the Sun, and the rest turns round it as a disc of gas and dust.', 'The date is disputed. Some put all of this a million years later.'],
  [0.8, 'Out where it is cold, pebbles gather into a core twenty times as heavy as the Earth. It is the start of Jupiter.'],
  [1.6, 'Jupiter pulls in gas faster and faster, and begins to clear a lane in the disc.'],
  [2.1, 'Jupiter has cleared its lane. Dust piles up at the edges, and new worlds begin there.', 'When it did so is disputed. It may have been one or two million years later.'],
  [2.9, 'The gas near the Sun is running out. A hollow opens in the middle and grows.'],
  [3.9, 'The gas has gone. Young planets, dust and rubble are left, and the Sun shines through.'],
].map(([m, ...t]) => [(m * 1e6 - SPAN[0]) / (FIRST - SPAN[0]) * A, ...t]);
const inPart = (f) => A + f * (C - A);
SAY[0][0] = 0; SAY.push([inPart(0.03), 'Small worlds are left round the Sun. Their paths cross, and they run into one another.', 'This is one way it may have gone. The true paths are not known.'],
  [inPart(0.24), (n) => `Each blow leaves fewer worlds, and heavier ones. ${n.replace(/^./, (x) => x.toUpperCase())} are left. The yellow line becomes the Earth.`, 'This is one way it may have gone. The true paths are not known.'],
  [inPart(NEAR), 'Two of the young worlds are falling towards each other. One is almost the Earth. The other is about as heavy as Mars.', 'When this happened is disputed. It may have been more than a hundred million years later.'],
  [atHour(TOUCH), 'They meet at nine kilometres a second, and the rock between them melts.', 'How it happened is disputed. This is the blow that has been worked out most often.'],
  [atHour(TOUCH + 0.7), 'The smaller world is torn open. Its rock flies on past the Earth as a glowing arm.'],
  [atHour(TOUCH + 2.6), 'Much of the arm falls back. The blow has set the Earth spinning fast.'],
  [atHour(TOUCH + 6), 'The Earth is molten all the way round. The Moon will come from what is left in orbit.', 'How soon it did so is disputed. It may have taken hours, or many years.']);
const plain = (x) => x.toFixed(1).replace(/\B(?=(\d{3})+(?!\d))/g, ','), hm = (h) => { const m = Math.round(Math.abs(h) * 12) * 5, a = Math.floor(m / 60), b = m % 60; return [a && `${a} hour${a > 1 ? 's' : ''}`, b && `${b} minutes`].filter(Boolean).join(' '); };
const across = (au) => { const km = au * 149597870.7, th = (x) => x.toLocaleString('en-GB'); if (au > 0.3) return `${au < 10 ? au.toFixed(1) : Math.round(au)} times as far across as the Earth is from the Sun`; if (km > 1.5e6) return `${th(+(km / 1e6).toPrecision(2))} million kilometres from top to bottom`; return `${th(+km.toPrecision(2))} kilometres from top to bottom`; };
let said = '';
const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
function words() {
  const h = B.hour - TOUCH, left = B.before, cap = (t) => t.replace(/^./, (x) => x.toUpperCase()), my = B.years / 1e6;
  const date = B.at >= C || left < 2 * 24 * HOUR ? (B.at >= C && Math.abs(h) < 0.04 ? 'The two worlds touch' : B.at >= C ? cap(`${hm(h)} ${h < 0 ? 'before' : 'after'} they touch`) : `${hm(left / HOUR)} before they touch`) : left < 1.5 ? `${Math.round(left * 365.25)} days before they touch` : `${plain((FIRST_SOLIDS.best - B.years) / 1e6)} million years ago`;
  const s = SAY.findLast(([a]) => B.at >= a - 1e-6) ?? SAY[0], count = grown.ends.filter((e) => e > my).length, what = typeof s[1] === 'function' ? s[1](SMALL[count] ?? String(count)) : s[1]; if (date + what !== said) { said = date + what; $('date').textContent = date; $('what').textContent = what; $('or').textContent = s[2] ?? ''; }
  $('dot').style.left = B.at * 100 + '%'; $('scale').textContent = across(B.scale);
  B.quiet = ['say', 'scale'].map((i) => { const r = $(i).getBoundingClientRect(); return [(r.left + r.right) / 2 / innerWidth, (r.top + r.bottom) / 2 / innerHeight, (r.width / 2 + 10) / innerWidth, (r.height / 2 + 6) / innerHeight]; });
}
B.go = (o) => { Object.assign(B, o); Object.assign(want, { at: B.at, az: B.az, el: B.el, dist: B.dist }); };
B.step = async (n = 20, dt = 1 / 60) => { B.run = false; const a = performance.now(); for (let i = 0; i < n; i++) { paint(dt); if (i % 3 === 2) await chip.queue.onSubmittedWorkDone(); } await chip.queue.onSubmittedWorkDone(); shown(); words(); return (performance.now() - a) / n; };
const shown = () => { if (disc.ready() || B.mix === 1) { discCanvas.classList.add('on'); nearCanvas.classList.add('there'); } };
for (const [x] of SAY.slice(1)) { const u = document.createElement('u'); u.style.left = x * 100 + '%'; $('time').append(u); }
nearCanvas.addEventListener('pointerdown', (e) => nearCanvas.setPointerCapture(e.pointerId));
nearCanvas.addEventListener('pointermove', (e) => { if (!e.buttons) return; want.az -= e.movementX * 0.18; want.el = clamp(want.el + e.movementY * 0.18, -88, 88); });
nearCanvas.addEventListener('wheel', (e) => { e.preventDefault(); want.dist = clamp(want.dist * Math.exp(clamp(e.deltaY, -60, 60) * 0.0016), 3, 160); }, { passive: false });
const slide = (e) => { const r = $('time').getBoundingClientRect(); want.at = clamp((e.clientX - r.left) / r.width, 0, 1); };
$('time').addEventListener('pointerdown', (e) => { $('time').setPointerCapture(e.pointerId); slide(e); }); $('time').addEventListener('pointermove', (e) => { if (e.buttons) slide(e); });
addEventListener('keydown', (e) => { const d = { ArrowRight: 0.004, ArrowLeft: -0.004 }[e.key]; if (d) want.at = clamp(want.at + d * (e.shiftKey ? 5 : 1), 0, 1); if (e.key === ' ') { e.preventDefault(); B.held = !B.held; } });
let last = performance.now(), slow = 0, seen = 0;
function tick(now) {
  const raw = now - last, dt = clamp(raw / 1000, 0.001, 0.1); last = now;
  if (B.run) { paint(dt); words(); shown(); if (raw < 200) { slow = slow * 0.96 + raw * 0.04; if (++seen > 90 && slow > 18.5 && B.sharp > 0.45) { B.sharp *= 0.85; fit(); seen = 0; slow = 16; } } }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
