// A page to judge the look on. The engine will take its place: the look (look.js, wgsl) and the state (state.js) are what stay.
import { makeLook } from './look.js';
import { state, SPAN, FIRST_SOLIDS } from './state.js';

const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d), $ = (id) => document.getElementById(id);
const canvas = $('c'), bare = q.has('bare');
const B = window.bench = { years: num('m', 2.2) * 1e6, az: num('az', 118), el: num('el', 17), dist: num('d', 15), fov: num('fov', 48), focus: 'Sun', knobs: {}, sharp: num('dpr', 1), run: true, t: 0, drift: true, ink: q.get('look') === 'ink' };
const want = { az: B.az, el: B.el, dist: B.dist, years: B.years }, still = { pace: 0, rest: 0.28, shutter: 0 }; B.want = want;
let from = [0, 0, 0], blend = 1, S = state(B.years, still);
const place = (n) => (n === 'Sun' ? [0, 0, 0] : S.planets.find((p) => p.name === n).pos);
B.target = () => { const a = place(B.focus), f = blend * blend * (3 - 2 * blend); return a.map((x, i) => from[i] + (x - from[i]) * f); };
B.turn = () => (B.focus === 'Sun' ? 0 : S.planets.find((p) => p.name === B.focus).phase);
B.eye = () => { const a = B.az * Math.PI / 180 + B.turn(), e = B.el * Math.PI / 180, t = B.target(); return [t[0] + B.dist * Math.cos(e) * Math.cos(a), t[1] + B.dist * Math.cos(e) * Math.sin(a), t[2] + B.dist * Math.sin(e)]; };
B.look_at = (n, dist) => { if (n === B.focus) return; from = B.target(); const was = B.turn(); B.focus = n; const by = (was - B.turn()) * 180 / Math.PI; B.az += by; want.az += by; blend = 0; want.dist = dist ?? (n === 'Sun' ? 15 : 2.2); };
B.go = (o) => { Object.assign(B, o); Object.assign(want, { az: B.az, el: B.el, dist: B.dist, years: B.years }); if (o.focus) blend = 1; };
const fit = () => { const s = devicePixelRatio * B.sharp; B.look.resize(Math.round(innerWidth * s), Math.round(innerHeight * s), num('share', B.ink ? 0.35 : 0.5)); };
// The two looks of the same disc: as an eye would see it, and drawn. The L key goes from one to the other.
B.draw = (ink) => { B.ink = ink; document.body.classList.toggle('ink', ink); fit(); };
B.reload = async (source) => { B.look = await makeLook(canvas, { share: num('share', 0.5), time: q.has('time'), rays: num('rays', 0.5), source, trouble: fail }); fit(); };

// At rest the date creeps on by an amount that suits the scale, so the planets are seen going round as they did. Whoever follows
// a planet goes round with it.
function paint(dt) {
  B.t += dt; const rest = 0.28 * Math.pow(Math.max(0.3, Math.min(B.dist, 40)) / 15, 1.5);
  const slid = want.years - B.years, step = Math.abs(slid) < 1e-3 ? slid : slid * (1 - Math.exp(-dt * (5 + 3 * Math.max(0, Math.min(4, 4 - Math.log10(Math.abs(slid)))))));
  const on = B.held || want.years >= SPAN[1] ? 0 : dt * rest; want.years += on; B.years += step + on; B.going = { pace: (step + on) / dt, rest, shutter: dt };
  B.shown = { ink: B.ink, exposure: 140 * Math.pow(B.dist / 15, 0.8) * (B.dist > 15 ? Math.pow(B.dist / 15, -0.25) : 1), ...B.knobs };
  S = state(B.years, B.going); B.look.frame(B.years, { eye: B.eye(), target: B.target(), fov: B.fov, turn: B.turn(), quiet: B.quiet }, B.t, B.shown, B.going);
}
// Draws n pictures one after another, however slowly the browser is running the page, and says how long each took.
B.step = async (n = 60, dt = 1 / 60) => { B.run = false; const a = performance.now(); for (let i = 0; i < n; i++) { paint(dt); if (i % 3 === 2) await B.look.dev.queue.onSubmittedWorkDone(); } await B.look.dev.queue.onSubmittedWorkDone(); if (B.look.ready()) canvas.classList.add('on'); words(); return (performance.now() - a) / n; };

const SAY = [
  [0.0, 'The cloud has fallen in. Most of it is in the Sun, and the rest turns round it as a disc of gas and dust.', 'The date is disputed. Some put all of this a million years later.'],
  [0.8, 'Out where it is cold, pebbles gather into a core twenty times as heavy as the Earth. It is the start of Jupiter.'],
  [1.6, 'Jupiter pulls in gas faster and faster, and begins to clear a lane in the disc.'],
  [2.1, 'Jupiter has cleared its lane. Dust piles up at the edges, and new worlds begin there.', 'When it did so is disputed. It may have been one or two million years later.'],
  [2.9, 'The gas near the Sun is running out. A hollow opens in the middle and grows.'],
  [3.9, 'The gas has gone. Young planets, dust and rubble are left, and the Sun shines through.'],
];
const plain = (x) => x.toFixed(1).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
let said = '';
function words() {
  if (bare) return; const m = B.years / 1e6, date = plain((FIRST_SOLIDS.best - B.years) / 1e6) + ' million years ago';
  if (date !== said) { said = date; $('date').textContent = date; const s = SAY.findLast(([a]) => m >= a); $('what').textContent = s[1]; $('or').textContent = s[2] ?? ''; }
  $('dot').style.left = (B.years - SPAN[0]) / (SPAN[1] - SPAN[0]) * 100 + '%'; const w = 2 * B.dist * Math.tan(B.fov * Math.PI / 360);
  B.quiet = ['say', 'scale'].map((i) => { const r = $(i).getBoundingClientRect(); return [(r.left + r.right) / 2 / innerWidth, (r.top + r.bottom) / 2 / innerHeight, r.width / 2 / innerWidth, r.height / 2 / innerHeight]; });
  $('scale').textContent = `${w < 1 ? w.toFixed(2) : w < 10 ? w.toFixed(1) : Math.round(w)} times as far across as the Earth is from the Sun`;
  const v = B.look.vp; if (!v) return; for (const b of names) {
    const p = place(b.id), k = p[0] * v[3] + p[1] * v[7] + p[2] * v[11] + v[15], x = (p[0] * v[0] + p[1] * v[4] + p[2] * v[8] + v[12]) / k, y = (p[0] * v[1] + p[1] * v[5] + p[2] * v[9] + v[13]) / k;
    const there = k > 0 && Math.abs(x) < 1 && Math.abs(y) < 1 && b.id !== B.focus && (b.id === 'Sun' ? B.focus !== 'Sun' : S.planets.find((p) => p.name === b.id).glow > 4e-5 && B.dist < 60 && arcOf(b.id) < 0.02);
    b.hidden = !there; if (there) b.style.transform = `translate(${(x * 0.5 + 0.5) * innerWidth + 8}px, ${(0.5 - y * 0.5) * innerHeight - 30}px)`;
  }
}
const arcOf = (n) => (n === 'Sun' ? 0 : S.planets.find((p) => p.name === n).arc);
const names = bare ? [] : ['Sun', 'Jupiter', 'Saturn'].map((n) => { const b = document.createElement('button'); b.id = n; b.textContent = n === 'Sun' ? 'The Sun' : n; b.addEventListener('click', () => B.look_at(n)); $('names').append(b); return b; });
if (bare) for (const i of ['say', 'scale', 'time']) $(i).hidden = true; if (bare) document.head.append(Object.assign(document.createElement('style'), { textContent: '#say,#scale,#time{display:none}' }));

// Says what went wrong and what to do about it, in place of the picture.
function fail(e) {
  if (e.kind === 'picture' && canvas.classList.contains('on')) return;      // a slip in a picture that is already there is only noted in the console
  const ua = navigator.userAgent, chrome = /Chrome\//.test(ua), mac = /Mac/.test(ua), safari = !chrome && /Safari\//.test(ua), firefox = /Firefox\//.test(ua);
  const settings = chrome ? 'Turn on graphics acceleration under System in the settings of the browser, and start it again.' : 'Open this page in Chrome or Edge.';
  const [title, what] = {
    browser: ['This browser cannot draw this page', (safari && mac ? 'Safari can do it from macOS 26 on. On an older Mac, open this page in Chrome or Edge.' : firefox ? 'Bring Firefox up to date, or open this page in Chrome or Edge.' : 'Open this page in a current Chrome or Edge on a computer.') + ' It draws with WebGPU, which this browser does not have.'],
    address: ['This address is not secure', 'Browsers only let a page use the graphics chip over https. Open the same address with https in front.'],
    chip: ['The browser found no graphics chip to draw with', settings],
    refused: ['The graphics chip was refused to this page', `Close other tabs that draw a lot, and load this page again. If that does not help, ${settings[0].toLowerCase()}${settings.slice(1)}`],
    file: ['A part of this page did not arrive', 'Check the connection, and load the page again.'],
    lost: ['The graphics chip stopped answering', 'Load the page again. If it happens again, close other tabs that draw a lot.'],
    picture: ['The graphics chip could not make this picture', 'This is a fault in the page and not in your computer. The line below says what it was.'],
  }[e.kind] ?? ['Something in this page went wrong', 'This is a fault in the page and not in your computer. The line below says what it was.'];
  $('no').querySelector('h1').textContent = title; $('no-what').textContent = what;
  $('no-why').textContent = e.kind && e.message === e.kind ? '' : String(e.message).split('\n')[0].slice(0, 220);
  $('no').hidden = false; document.body.classList.add('failed'); B.run = false; B.fault = e.kind ?? 'other';
}
try { await B.reload(); } catch (e) { fail(e); throw e; }
for (const [m] of SAY.slice(1)) { const u = document.createElement('u'); u.style.left = (m * 1e6 - SPAN[0]) / (SPAN[1] - SPAN[0]) * 100 + '%'; $('time').append(u); }
addEventListener('resize', fit);
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); B.drift = false; });
canvas.addEventListener('pointermove', (e) => { if (!e.buttons) return; want.az -= e.movementX * 0.18; want.el = Math.max(-88, Math.min(88, want.el + e.movementY * 0.18)); });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); want.dist = Math.max(0.12, Math.min(160, want.dist * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0016))); }, { passive: false });
const slide = (e) => { const r = $('time').getBoundingClientRect(); want.years = SPAN[0] + (SPAN[1] - SPAN[0]) * Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); };
$('time').addEventListener('pointerdown', (e) => { $('time').setPointerCapture(e.pointerId); slide(e); }); $('time').addEventListener('pointermove', (e) => { if (e.buttons) slide(e); });
addEventListener('keydown', (e) => { const d = { ArrowRight: 2e4, ArrowLeft: -2e4 }[e.key]; if (d) want.years = Math.max(SPAN[0], Math.min(SPAN[1], want.years + d * (e.shiftKey ? 5 : 1))); if (e.key === 'Escape') B.look_at('Sun'); if (e.key.toLowerCase() === 'l' && !e.metaKey && !e.ctrlKey) B.draw(!B.ink); });

// The picture gets a little coarser if this computer cannot keep up, and never slower.
let last = performance.now(), slow = 0, seen = 0;
function tick(now) {
  const raw = now - last, dt = Math.min(0.1, raw / 1000); last = now; const f = 1 - Math.exp(-dt * 6);
  if (B.run) {
    if (B.drift) want.az += dt * 0.35; for (const k of ['az', 'el', 'dist']) B[k] = k === 'dist' ? B.dist * Math.pow(want.dist / B.dist, f) : B[k] + (want[k] - B[k]) * f; blend = Math.min(1, blend + dt / 2.6);
    paint(dt); words(); if (B.look.ready()) { canvas.classList.add('on'); if (raw < 200) { slow = slow * 0.96 + raw * 0.04; if (++seen > 90 && slow > 18.5 && B.sharp > 0.45) { B.sharp *= 0.85; fit(); seen = 0; slow = 16; } } }
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
