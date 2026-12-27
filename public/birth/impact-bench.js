// A page to judge the great impact on, until it is joined to the disc.
import { makeImpact } from './impact.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d), canvas = $('c');
const B = window.bench = { hour: num('h', 0.2), az: num('az', -70), el: num('el', 30), dist: num('d', 9), fov: 38, sharp: 1, run: true, play: true, t: 0, knobs: {} }, want = B.want = { ...B };
const TOUCH = 1.12, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
B.look = await makeImpact(canvas).catch((e) => { $('no').querySelector('h1').textContent = 'This page could not draw'; $('no-what').textContent = 'It needs WebGPU. Open it in Chrome or Edge.'; $('no-why').textContent = e.message; $('no').hidden = false; document.body.classList.add('failed'); throw e; });
const END = B.look.data.hours.at(-1) - 0.3, fit = () => B.look.resize(Math.round(innerWidth * devicePixelRatio * B.sharp), Math.round(innerHeight * devicePixelRatio * B.sharp)); fit(); addEventListener('resize', fit);
const SAY = [
  [0, 'Two young worlds are falling towards each other. One is almost the Earth. The other is about as heavy as Mars.', 'When this happened is disputed. So is whether one blow was enough.'],
  [TOUCH, 'They touch at nine kilometres a second, faster than sound can run through the rock.'],
  [TOUCH + 0.7, 'The smaller world is torn open. Its rock flies on past the Earth as a glowing arm.'],
  [TOUCH + 2.6, 'Most of the arm falls back. The blow has set the Earth spinning, with a day of only a few hours.'],
  [TOUCH + 6, 'The Earth is molten all the way round. What is left in orbit is the stuff of the Moon.'],
];
B.pace = (h) => clamp(0.05 + 0.045 * Math.max(0, h - TOUCH), 0.05, 0.4);
function paint(dt) {
  B.t += dt; if (B.play && want.hour < END) want.hour = Math.min(END, want.hour + B.pace(want.hour) * dt); const was = B.hour; B.hour += (want.hour - B.hour) * (B.play ? 1 : 1 - Math.exp(-dt * 9)); const pace = (B.hour - was) / dt;
  const a = B.az * Math.PI / 180, e = B.el * Math.PI / 180, m = B.look.middle(B.hour); B.look.frame(B.hour, { eye: [m[0] + B.dist * Math.cos(e) * Math.cos(a), m[1] + B.dist * Math.cos(e) * Math.sin(a), m[2] + B.dist * Math.sin(e)], target: m, fov: B.fov, quiet: B.quiet, pace }, B.t, B.knobs);
}
const hm = (h) => { const m = Math.round(Math.abs(h) * 60 / 5) * 5, a = Math.floor(m / 60), b = m % 60; return [a && `${a} hour${a > 1 ? 's' : ''}`, b && `${b} minutes`].filter(Boolean).join(' '); };
let said = '';
function words() {
  const h = B.hour - TOUCH, w = Math.abs(h) < 0.04 ? 'The two worlds touch' : `${hm(h)} ${h < 0 ? 'before' : 'after'} they touch`; if (w !== said) { said = w; $('date').textContent = w[0].toUpperCase() + w.slice(1); const s = SAY.findLast(([a]) => B.hour >= a - 0.01) ?? SAY[0]; $('what').textContent = s[1]; $('or').textContent = s[2] ?? ''; }
  $('dot').style.left = B.hour / END * 100 + '%'; const km = 2 * B.dist * Math.tan(B.fov * Math.PI / 360) * 6371; $('scale').textContent = `${(Math.round(km / 1000) * 1000).toLocaleString('en-GB')} kilometres from top to bottom`;
  B.quiet = ['say', 'scale'].map((i) => { const r = $(i).getBoundingClientRect(); return [(r.left + r.right) / 2 / innerWidth, (r.top + r.bottom) / 2 / innerHeight, r.width / 2 / innerWidth, r.height / 2 / innerHeight]; });
}
B.go = (o) => { Object.assign(B, o); Object.assign(want, { hour: B.hour, az: B.az, el: B.el, dist: B.dist }); };
B.step = async (n = 10, dt = 1 / 60) => { B.run = false; const a = performance.now(); for (let i = 0; i < n; i++) { paint(dt); if (i % 3 === 2) await B.look.dev.queue.onSubmittedWorkDone(); } await B.look.dev.queue.onSubmittedWorkDone(); canvas.classList.add('on'); words(); return (performance.now() - a) / n; };
canvas.addEventListener('pointerdown', (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener('pointermove', (e) => { if (!e.buttons) return; want.az -= e.movementX * 0.2; want.el = clamp(want.el + e.movementY * 0.2, -88, 88); });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); want.dist = clamp(want.dist * Math.exp(clamp(e.deltaY, -60, 60) * 0.0016), 1.8, 60); }, { passive: false });
const slide = (e) => { const r = $('time').getBoundingClientRect(); B.play = false; want.hour = clamp((e.clientX - r.left) / r.width, 0, 1) * END; };
$('time').addEventListener('pointerdown', (e) => { $('time').setPointerCapture(e.pointerId); slide(e); }); $('time').addEventListener('pointermove', (e) => { if (e.buttons) slide(e); });
addEventListener('keydown', (e) => { const d = { ArrowRight: 0.05, ArrowLeft: -0.05 }[e.key]; if (d) { B.play = false; want.hour = clamp(want.hour + d * (e.shiftKey ? 5 : 1), 0, END); } if (e.key === ' ') { e.preventDefault(); if (want.hour >= END) want.hour = B.hour = 0; B.play = !B.play; } });
for (const [h] of SAY.slice(1)) { const u = document.createElement('u'); u.style.left = h / END * 100 + '%'; $('time').append(u); }
let last = performance.now(), slow = 0, seen = 0;
function tick(now) {
  const raw = now - last, dt = clamp(raw / 1000, 0.001, 0.1), f = 1 - Math.exp(-dt * 6); last = now;
  if (B.run) { B.az += (want.az - B.az) * f; B.el += (want.el - B.el) * f; B.dist *= (want.dist / B.dist) ** f; paint(dt); words(); canvas.classList.add('on'); if (raw < 200) { slow = slow * 0.96 + raw * 0.04; if (++seen > 90 && slow > 18.5 && B.sharp > 0.45) { B.sharp *= 0.85; fit(); seen = 0; slow = 16; } } }
  requestAnimationFrame(tick);
}
words(); requestAnimationFrame(tick);
