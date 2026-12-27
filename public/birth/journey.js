// From the disc of dust to the young Earth on one line of time, with one eye that goes from the whole Solar System down to a
// single world. The disc and the impact each draw their own; between them the one fades into the other while both are far off.
import { makeLook, openChip } from './look.js';
import { makeImpact } from './impact.js';
import { state, SPAN, FIRST_SOLIDS } from './state.js';
import { loadGrowth, worldsAt } from './growth.js';
import { makeGlobe, countAt, place } from './globe.js';
import { choose, acrossAt } from './minute.js';
import { showFault } from './trouble.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const f = clamp((x - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); }, lerp = (a, b, f) => a + (b - a) * f;
const RE = 6371 / 149597870.7, TOUCH = 1.12, HOUR = 1 / 8766;                      // the Earth's radius in astronomical units; the hour of the touch in the simulation; an hour in years
const EARTH = 0.9;                                                                 // where on its path the Earth stands when it is reached: nobody knows, so it is chosen
// The line of time has five parts: the disc, the small worlds that run together, the great impact, the Earth cooling, and the blows that
// marked the Moon. From P to Q the last one stops at a single small blow, and goes down to the ground to watch it by the second. The second one ends with the last year before the impact, and going along that is also going closer, down to the Earth.
const A = 0.20, C = 0.40, D = 0.58, M = 0.65, P = 0.77, Q = 0.91, RUN = 0.66, NEAR = 0.72;

const discCanvas = $('disc'), nearCanvas = $('c'), moonCanvas = $('moon'); let chip, disc, near, moon, grown;
const trouble = (e) => { showFault(e, nearCanvas); B.run = false; B.fault = e.kind ?? 'other'; };
const B = window.bench = { at: +(q.get('at') ?? 0.18), az: 118, el: 17, dist: 15, sharp: 1, run: true, t: 0, knobs: {}, years: 0, hour: 0, view: q.has('storm') ? 1 : 0 }, want = B.want = { at: B.at, az: B.az, el: B.el, dist: B.dist };
try {
  chip = await openChip();
  const grid = { nr: 256, np: 448, nz: 32, na: 32 };                               // under the strokes a coarser dust looks the same
  [grown, disc, near, moon] = await Promise.all([loadGrowth(), makeLook(discCanvas, { dev: chip, trouble, grid, time: q.has('time') }), makeImpact(nearCanvas, { dev: chip }), makeGlobe(moonCanvas, { dev: chip })]);
} catch (e) { trouble(e); throw e; }
Object.assign(B, { disc, near, moon, grown }); const END = near.data.hours.at(-1) - 0.3;
const fit = () => { const s = devicePixelRatio * B.sharp, w = Math.round(innerWidth * s), h = Math.round(innerHeight * s); disc.resize(w, h, 0.35); near.resize(w, h); moon.resize(w, h); }; fit(); addEventListener('resize', fit);

// What a spot on the line of time means. In the middle part f goes from 0 to 1.
const NEAR_DIST = 9 * RE, HIT = grown.stop * 1e6, FIRST = grown.dates[0] * 1e6, LEFT = 1e5, EARLY = 4e4, LONG = Math.log((HIT - LEFT - FIRST) / EARLY + 1);
const part = (x) => (x - A) / (C - A), hourAt = (x) => clamp((x - C) / (D - C), 0, 1) ** 1.6 * END, atHour = (h) => C + (h / END) ** (1 / 1.6) * (D - C);
const beforeAt = (x) => { const f = part(x); return f <= RUN ? HIT - yearsAt(x) : f <= NEAR ? Math.exp(lerp(Math.log(LEFT), 0, (f - RUN) / (NEAR - RUN))) : Math.max(TOUCH * HOUR, Math.exp(Math.log(TOUCH * HOUR) * (f - NEAR) / (1 - NEAR))); };      // years left until they touch
function yearsAt(x) { const f = part(x); return f <= 0 ? lerp(SPAN[0], FIRST, clamp(x / A, 0, 1)) : f <= RUN ? FIRST + EARLY * (Math.exp(f / RUN * LONG) - 1) : HIT - beforeAt(x); }

// After the impact: years since it, at first by powers of ten, and then as a date in billions of years ago.
const STRUCK = (FIRST_SOLIDS.best - HIT) / 1e9, MARKS = 4.35, LAST = 3.05, SOON = END * HOUR, COOL = (STRUCK - MARKS) * 1e9;
const afterAt = (x) => (x <= M ? SOON * (COOL / SOON) ** clamp((x - D) / (M - D), 0, 1) : (STRUCK - agoAt(x)) * 1e9), agoAt = (x) => (x <= M ? STRUCK - afterAt(x) / 1e9 : MARKS - (MARKS - LAST) * (x < P ? (x - M) / (P - M) * CUT : CUT + clamp((x - Q) / (1 - Q), 0, 1) * (1 - CUT)) ** 1.15), atAgo = (g) => { const u = ((MARKS - g) / (MARKS - LAST)) ** (1 / 1.15); return u < CUT ? M + u / CUT * (P - M) : Q + (u - CUT) / (1 - CUT) * (1 - Q); };
const LEFT_AT = (([a, b]) => [2, 3, 4].map((i) => lerp(a[i], b[i], (END - a[0]) / (b[0] - a[0]))))(near.data.left);      // where that lump is when the impact ends
const MOON = 1737.4 / 6371, moonFar = (years) => (Math.hypot(...LEFT_AT) ** 8 + (19 * (years / 130e6) ** (2 / 13)) ** 8) ** (1 / 8);      // how far off the Moon is, in radii of the Earth: at first where the impact leaves a lump, and 19 at 4.35 billion years ago, pushed out by the tides as they weaken

// The impact was worked out in a frame of its own. This turns the Solar System's frame into it, with the Sun where its light comes from.
const sun = [-0.62, -0.70, 0.36].map((x, _, a) => x / Math.hypot(...a)), up = (() => { const d = sun[2], n = [-sun[0] * d, -sun[1] * d, 1 - sun[2] * d], l = Math.hypot(...n); return n.map((x) => x / l); })();
const side = [up[1] * sun[2] - up[2] * sun[1], up[2] * sun[0] - up[0] * sun[2], up[0] * sun[1] - up[1] * sun[0]], east_ = (a) => [Math.sin(a), -Math.cos(a), 0];       // east: up crossed with the way to the Sun
const into = (v, earth, east) => { const a = -(v[0] * earth[0] + v[1] * earth[1]), b = v[0] * east[0] + v[1] * east[1], c = v[2]; return [0, 1, 2].map((i) => a * sun[i] + b * side[i] + c * up[i]); };

const outOf = (v, earth, east) => { const [a, b, c] = [sun, side, up].map((n) => v[0] * n[0] + v[1] * n[1] + v[2] * n[2]); return [-a * earth[0] + b * east[0], -a * earth[1] + b * east[1], c]; };      // and back

// The Earth after the impact, and the Moon beside it. Everything is turned into the Moon's own frame, whose first axis points to the Earth.
const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k), dotp = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, across3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const spin = (v, n, a) => { const c = Math.cos(a), s = Math.sin(a), d = dotp(v, n) * (1 - c), x = across3(n, v); return v.map((q, i) => q * c + x[i] * s + n[i] * d); };
const HOME = (() => { const a = 118 * Math.PI / 180, e = [Math.cos(EARTH), Math.sin(EARTH), 0]; return unit(into([Math.cos(a), Math.sin(a), 0], e, east_(EARTH))); })(), TO_EARTH = (g) => spin(HOME, up, lerp(-0.56, -0.12, g));      // where the Moon stands on its path is chosen, so that both can be seen
// The small blow that is watched from close by: which crater on the list it makes, and how many seconds it is since it fell.
const moonFrame = (home) => { const X = home, Z = unit(add(up, X, -dotp(up, X))), Y = across3(Z, X); return (v) => [dotp(v, X), dotp(v, Y), dotp(v, Z)]; };
const [BLOW, SPOT, TURN] = (() => { const inn = moonFrame(TO_EARTH(1)), a = 118 * Math.PI / 180, e = 17 * Math.PI / 180, light = inn(spin(sun, up, -0.95)), n = choose(moon.data, 3.86, light, inn(into([Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)], [Math.cos(EARTH), Math.sin(EARTH), 0], east_(EARTH)))), c = place(moon.data, n), t = acrossAt(c); return [n, c, Math.atan2(dotp(light, across3(c, t)), dotp(light, t))]; })();
let CUT = 0; const setView = (v) => { B.view = v; CUT = ((MARKS - moon.data.ages[v][BLOW]) / (MARKS - LAST)) ** (1 / 1.15); }; setView(B.view);      // view 0: fewer and fewer blows all the time; 1: most of them in one late storm
const LONGAGO = Math.log(1e12), DOWN = 0.34, UPAGAIN = 0.84;
const secondsAt = (x) => { const f = (x - P) / (Q - P); return f < DOWN ? -3 * Math.exp(LONGAGO * (1 - Math.max(f, 0) / DOWN)) : f < UPAGAIN ? lerp(-3, 63, (f - DOWN) / (UPAGAIN - DOWN)) : 63 * Math.exp(LONGAGO * (f - UPAGAIN) / (1 - UPAGAIN)); };
const atSecond = (s) => P + (Q - P) * lerp(DOWN, UPAGAIN, (s + 3) / 66);
// Turning from one way of looking to another by the shortest way, so that the picture never rolls over.
const facing = (back, up) => { const r = unit(across3(up, back)), u = across3(back, r), m = [r, u, back], t = r[0] + u[1] + back[2], i = r[0] > u[1] ? (r[0] > back[2] ? 0 : 2) : u[1] > back[2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3; if (t > 0) { const s = Math.sqrt(t + 1) * 2; return [(u[2] - back[1]) / s, (back[0] - r[2]) / s, (r[1] - u[0]) / s, s / 4]; } const s = Math.sqrt(1 + m[i][i] - m[j][j] - m[k][k]) * 2, q = [0, 0, 0, (m[j][k] - m[k][j]) / s]; q[i] = s / 4; q[j] = (m[i][j] + m[j][i]) / s; q[k] = (m[i][k] + m[k][i]) / s; return q; };
const between = (a, b, f) => { let c = a.reduce((n, x, i) => n + x * b[i], 0); if (c < 0) { b = b.map((x) => -x); c = -c; } const w = Math.acos(Math.min(1, c)), s = Math.sin(w), g = s < 1e-4 ? [1 - f, f] : [Math.sin((1 - f) * w) / s, Math.sin(f * w) / s], [x, y, z, n] = a.map((v, i) => v * g[0] + b[i] * g[1]); return { back: [2 * (x * z + y * n), 2 * (y * z - x * n), 1 - 2 * (x * x + y * y)], up: [2 * (x * y - z * n), 1 - 2 * (x * x + z * z), 2 * (y * z + x * n)] }; };
function goDown(view, d, fov) {
  const f = (B.at - P) / (Q - P); if (f <= 0 || f >= 1) return [view, d, {}];
  const k = f < DOWN ? smooth(0, DOWN * 0.98, f) : 1 - smooth(UPAGAIN, 1, f), t = acrossAt(SPOT), s = across3(SPOT, t), a = TURN + 2.1 + (B.az - 118) * Math.PI / 180, e = clamp(B.el - 1, 9, 86) * Math.PI / 180, far = Math.hypot(...view.eye), way = unit(view.eye), own = SPOT.map((x, i) => (t[i] * Math.cos(a) + s[i] * Math.sin(a)) * Math.cos(e) + x * Math.sin(e));
  const turn = smooth(0, 0.42, k), dist = Math.exp(lerp(Math.log(far), Math.log(100 / 1737.4 * B.dist / 15), k)), { back: dir, up: over } = between(facing(way, view.up), facing(unit(own), SPOT), turn), target = SPOT.map((x) => x * smooth(0, 0.34, k)), eye = add(target, dir, dist), high = B.high = (Math.hypot(...eye) - 1) * 1737.4, stand = smooth(850, 300, high);
  return [{ ...view, eye, target, up: over, flashes: [], blow: { n: BLOW, t: secondsAt(B.at), wide: smooth(1500, 500, high), close: smooth(420, 150, high), stand, on: high < 880, show: smooth(700, 300, high) } }, dist * MOON, { relief: lerp(2.6, 1.3, stand), lift: 0.006 * 0.1 ** stand }];
}
const homeAt = (years, g) => { const from = unit(LEFT_AT).map((q) => -q), to = TO_EARTH(g), n = across3(from, to), a = Math.atan2(Math.hypot(...n), dotp(from, to)); return spin(from, unit(n), a * smooth(Math.log10(afterAt(D + 0.017)), 3.3, Math.log10(years))); };      // from the lump's place to the chosen one
function paintMoon(off, earth, east, fov, dt) {
  const o = into(off, earth, east), x = B.at, years = B.after = afterAt(x), ago = B.ago = agoAt(x), g = smooth(M - 0.012, M + 0.022, x), home = homeAt(years, g), pos = home.map((q) => -q * moonFar(years)), far = Math.hypot(...o), d = Math.exp(lerp(Math.log(far), Math.log(far / 9 * 4.3 * MOON), g)), eyeWay = o.map((q) => q / far);
  const target = pos.map((q) => q * g), eye = add(target, eyeWay, d), light = spin(sun, up, -0.95 * smooth(M - 0.012, M + 0.022, x)), X = home, Z = unit(add(up, X, -dotp(up, X))), Y = across3(Z, X), inn = (v) => [dotp(v, X), dotp(v, Y), dotp(v, Z)], own = (v) => inn(add(v, pos, -1)).map((q) => q / MOON);
  const lg = Math.log10(years), young = [1 - 0.62 * smooth(3, 5.6, lg) - 0.38 * smooth(5.6, 6.5, lg), smooth(3.4, 6, lg) * 0.75 + 0.25 * smooth(5.8, 6.3, lg) - 0.45 * smooth(6.6, 8, lg), smooth(6.4, 7.4, lg), 0.9 * (1 - smooth(1.5, 5.5, lg))];
  const flashes = []; if (x > M) { const w = 0.006, b = countAt(moon.data, ago, B.view), a = countAt(moon.data, Math.min(4.36, agoAt(x - w)), B.view); for (let n = b - 1; n >= a && flashes.length < 64; n--) if (moon.data.wide[n] > (n > 14500 ? 45 : 110) && ((moon.data.list[n * 4 + 3] >> 8) & 3) !== 2) flashes.push({ n, left: 1 - (x - atAgo(moon.data.ages[B.view][n])) / w }); }
  const [view, dist, knobs] = goDown({ eye: own(eye), target: own(target), up: inn(up), sun: inn(light), fov, quiet: B.quiet, other: [...inn(pos.map((q) => -q)).map((q) => q / MOON), (1 + 0.38 * (1 - smooth(-1.6, 1.2, lg))) / MOON], young, otherUp: inn(unit(add(up, sun, -0.35))), flashes }, d, fov); moon.frame(x > M ? ago : 5, view, B.t, { which: B.view, ...knobs, ...B.knobs }); B.scale = 2 * dist * Math.tan(fov * Math.PI / 360) * RE;
}

function paint(dt) {
  B.t += dt; const f = 1 - Math.exp(-dt * 6), wasYears = B.years, wasHour = B.hour;
  const rest = 0.28 * Math.pow(clamp(B.dist, 0.3, 40) / 15, 1.5);
  if (!B.held) {      // left alone, the date goes on by itself, at a pace that suits what is seen
    if (want.at < C) { const g = part(want.at); if (g > NEAR) want.at = Math.min(C, want.at + dt * Math.min(rest / beforeAt(want.at), 0.05) / -Math.log(TOUCH * HOUR) * (1 - NEAR) * (C - A)); else { const y = yearsAt(want.at), s = (yearsAt(want.at + 1e-6) - y) * 1e6; want.at += dt * rest / Math.max(s, 1); } }
    else if (want.at < D) { const h = hourAt(want.at); want.at = Math.min(D - 1e-6, atHour(Math.min(END, h + dt * clamp(0.05 + 0.045 * Math.max(0, h - TOUCH), 0.05, 0.4)))); }
    else if (want.at >= atSecond(-3.01) && want.at < atSecond(63)) want.at = Math.min(atSecond(63), want.at + dt * 6 / 66 * (UPAGAIN - DOWN) * (Q - P));      // a minute there passes in ten seconds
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
  const seen = B.at < D ? 0 : smooth(D, D + 0.016, B.at); B.seen = seen; moonCanvas.style.opacity = seen; if (seen > 0) paintMoon(off.map((x) => x / RE), earth, east, fov, dt);
  if (mix > 0 && seen < 1) { const m = near.middle(B.hour), d = into(off, earth, east).map((x) => x / RE), away = smooth(Math.log(40), Math.log(400), Math.log(dist / RE)); near.frame(B.hour, { eye: d.map((x, i) => x + m[i]), target: m, up, sun, fov, quiet: B.quiet, pace: B.hurry = Math.max(Math.abs(B.hour - wasHour) / dt, (B.hurry ?? 0) * Math.exp(-6 * dt)), far: [...into(east.map((x) => -x), earth, east), away] }, B.t, B.knobs); }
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
  [atHour(TOUCH + 6), 'The Earth is molten all the way round. A lump a little heavier than the Moon is left in orbit.', 'Whether such a lump would last is disputed. The Moon may also have gathered slowly, out of a ring of rock and vapour.'],
  [D + 0.012, 'The Earth is a ball of molten rock under hot rock vapour, and glows like a small star.'],
  [D + (M - D) * 0.60, 'A skin of dark rock forms, breaks and sinks again. The Moon goes round close by.', 'How long the Earth stayed molten is disputed. It may have been a few million years.'],
  [D + (M - D) * 0.84, 'The rock has set. Steam turns to rain, and the first sea forms.']);
const FIRST_PART = SAY.length;
function sayMoon() {
  const late = B.view === 1, rings = 'The great rings are where they truly lie. The small craters are placed by chance.', ticks = $('time').querySelectorAll('u'); SAY.length = FIRST_PART; SAY.push(
  [M, 'The Moon has a hard crust now. What falls on it from here on leaves marks that last.', rings],
  [atAgo(4.252), 'A blow on the far side leaves the widest ring of all, a quarter of the way round the Moon.', rings],
  ...(late ? [[atAgo(4.19), 'In this older view the great blows go on, no fewer than before.', 'It is disputed. Most now hold that there were [fewer and fewer of them].'], [atAgo(3.99), 'Then a storm of them comes. Nearly half of the great rings are made in two hundred million years.', 'It is disputed. Most now hold that there were [fewer and fewer of them].']]
    : [[atAgo(4.19), 'Great blows go on, but fewer and fewer of them.', 'This is disputed. Many have held that most of them came in [one late storm], 3,900 million years ago.']]),
  [atAgo(late ? 3.875 : 3.925), 'The blow that made the ring of Imbrium, on the side that faces the Earth.', late ? 'It is disputed. Most now hold that there were [fewer and fewer blows].' : 'This is disputed. Many have held that most of the great blows came in [one late storm] at about this time.'],
  [P + 0.004, 'Smaller stones fall far more often. This one is a kilometre wide.', 'It stands for thousands like it. Nobody knows where each of them fell, or when.'],
  [atSecond(0), 'It hits at seventeen kilometres a second. The stone and the rock under it are gone in a flash.', 'Left alone, the minute after it passes in ten seconds.'],
  [atSecond(7), 'The ground is thrown up and out in a thin curtain. The hole opens behind it, until it is more than two kilometres from rim to floor.', 'Left alone, the minute after the blow passes in ten seconds.'],
  [atSecond(50), (n, w) => `The hole has stopped growing. It is ${w} kilometres wide, and all of it was made in less than a minute.`, 'The last of the curtain falls for many minutes more, some of it far away.'],
  [P + (Q - P) * 0.94, 'From far off, the new mark is one among thousands.'],
  [atAgo(3.74), 'Dark lava comes up and fills the low ground. The Moon begins to look as it does now.', 'The outlines of the lava plains are only roughly drawn.']);
  for (const u of ticks) u.remove(); for (const [x] of SAY.slice(1)) { const u = document.createElement('u'); u.style.left = x * 100 + '%'; $('time').append(u); }
}
const plain = (x) => x.toFixed(1).replace(/\B(?=(\d{3})+(?!\d))/g, ','), hm = (h) => { const m = Math.round(Math.abs(h) * 12) * 5, a = Math.floor(m / 60), b = m % 60; return [a && `${a} hour${a > 1 ? 's' : ''}`, b && `${b} minutes`].filter(Boolean).join(' '); };
const across = (au) => { const km = au * 149597870.7, th = (x) => x.toLocaleString('en-GB'); if (au > 0.3) return `${au < 10 ? au.toFixed(1) : Math.round(au)} times as far across as the Earth is from the Sun`; if (km > 1.5e6) return `${th(+(km / 1e6).toPrecision(2))} million kilometres from top to bottom`; return `${th(+km.toPrecision(2))} kilometres from top to bottom`; };
let said = '';
const since = (y) => (y < 0.1 ? `${Math.round(y * 365.25)} days` : y < 1.8 ? `${Math.round(y * 12)} months` : y < 1e3 ? `${+y.toPrecision(1)} years` : `${(+y.toPrecision(1)).toLocaleString('en-GB')} years`);
const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
function words() {
  const h = B.hour - TOUCH, left = B.before, cap = (t) => t.replace(/^./, (x) => x.toUpperCase()), my = B.years / 1e6;
  const fell = B.at > P && B.at < Q ? secondsAt(B.at) : 1e9, f = Math.abs(fell), clock = f < 90 ? [f, 'second'] : f < 5400 ? [f / 60, 'minute'] : [f / 3600, 'hour'], n = Math.round(clock[0]);
  const date = f < 48 * 3600 ? (f < 0.5 ? 'It hits the ground' : `${n} ${clock[1]}${n === 1 ? '' : 's'} ${fell < 0 ? 'before it falls' : 'after it fell'}`) : B.at >= D + 0.004 ? (B.after < 1e6 ? `${cap(since(B.after))} after they touched` : `${plain(B.ago * 1000)} million years ago`) : B.at >= C || left < 2 * 24 * HOUR ? (B.at >= C && Math.abs(h) < 0.04 ? 'The two worlds touch' : B.at >= C ? cap(`${hm(h)} ${h < 0 ? 'before' : 'after'} they touch`) : `${hm(left / HOUR)} before they touch`) : left < 1.5 ? `${Math.round(left * 365.25)} days before they touch` : `${plain((FIRST_SOLIDS.best - B.years) / 1e6)} million years ago`;
  const s = SAY.findLast(([a]) => B.at >= a - 1e-6) ?? SAY[0], count = grown.ends.filter((e) => e > my).length, what = typeof s[1] === 'function' ? s[1](SMALL[count] ?? String(count), Math.round(moon.data.wide[BLOW])) : s[1]; if (date + what !== said) { said = date + what; $('date').textContent = date; $('what').textContent = what; const [a, b, c] = (s[2] ?? '').split(/[[\]]/); $('or').textContent = a; if (b) { const w = document.createElement('button'); w.textContent = b; w.onclick = () => { const g = B.ago; setView(1 - B.view); sayMoon(); want.at = B.at = atAgo(g); said = ''; }; $('or').append(w, c); } }
  $('dot').style.left = B.at * 100 + '%'; $('scale').textContent = across(B.scale);
  B.quiet = ['say', 'scale'].map((i) => { const r = $(i).getBoundingClientRect(); return [(r.left + r.right) / 2 / innerWidth, (r.top + r.bottom) / 2 / innerHeight, (r.width / 2 + 10) / innerWidth, (r.height / 2 + 6) / innerHeight]; });
}
B.go = (o) => { Object.assign(B, o); Object.assign(want, { at: B.at, az: B.az, el: B.el, dist: B.dist }); };
B.step = async (n = 20, dt = 1 / 60) => { B.run = false; const a = performance.now(); for (let i = 0; i < n; i++) { paint(dt); if (i % 3 === 2) await chip.queue.onSubmittedWorkDone(); } await chip.queue.onSubmittedWorkDone(); shown(); words(); return (performance.now() - a) / n; };
const shown = () => { if (disc.ready() || B.mix === 1) { discCanvas.classList.add('on'); nearCanvas.classList.add('there'); moonCanvas.classList.add('there'); } };
sayMoon();
moonCanvas.addEventListener('pointerdown', (e) => moonCanvas.setPointerCapture(e.pointerId));
moonCanvas.addEventListener('pointermove', (e) => { if (!e.buttons) return; want.az -= e.movementX * 0.18; want.el = clamp(want.el + e.movementY * 0.18, -88, 88); });
moonCanvas.addEventListener('wheel', (e) => { e.preventDefault(); want.dist = clamp(want.dist * Math.exp(clamp(e.deltaY, -60, 60) * 0.0016), 3, 160); }, { passive: false });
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
