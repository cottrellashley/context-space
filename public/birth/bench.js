import { makeLook } from './look.js';
import { SPAN } from './state.js';

const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d);
const canvas = document.getElementById('c');
const B = window.bench = { years: num('m', 2.2) * 1e6, pace: num('pace', 0.25), az: num('az', 200), el: num('el', 16), dist: num('d', 34), fov: num('fov', 40), target: [0, 0, 0], knobs: {}, dpr: num('dpr', 1), ms: 0, run: true, t: 0 };
const want = { az: B.az, el: B.el, dist: B.dist };
B.eye = () => { const a = B.az * Math.PI / 180, e = B.el * Math.PI / 180, t = B.target; return [t[0] + B.dist * Math.cos(e) * Math.cos(a), t[1] + B.dist * Math.cos(e) * Math.sin(a), t[2] + B.dist * Math.sin(e)]; };
B.go = (o) => { Object.assign(B, o); Object.assign(want, { az: B.az, el: B.el, dist: B.dist }); };
B.reload = async (source) => { B.look = await makeLook(canvas, { share: num('share', 0.5), time: q.has('time'), rays: num('rays', 0.5), grid: { nr: num('nr', 384), np: num('np', 640), nz: num('nz', 40) }, source }); fit(); };
const fit = () => { const s = devicePixelRatio * B.dpr; B.look.resize(Math.round(innerWidth * s), Math.round(innerHeight * s)); };
const paint = (dt) => { B.t += dt; B.years += dt * B.pace; B.look.frame(B.years, { eye: B.eye(), target: B.target, fov: B.fov }, B.t, B.knobs); };
// Draws n pictures one after another, however slowly the browser is running the page, and says how long each took.
B.step = async (n = 60, dt = 1 / 60) => { B.run = false; const a = performance.now(); for (let i = 0; i < n; i++) { paint(dt); if (i % 3 === 2) await B.look.dev.queue.onSubmittedWorkDone(); } await B.look.dev.queue.onSubmittedWorkDone(); B.ms = (performance.now() - a) / n; return B.ms; };
await B.reload(); addEventListener('resize', fit);
canvas.addEventListener('pointerdown', (e) => canvas.setPointerCapture(e.pointerId));
canvas.addEventListener('pointermove', (e) => { if (!e.buttons) return; want.az -= e.movementX * 0.2; want.el = Math.max(-88, Math.min(88, want.el + e.movementY * 0.2)); });
canvas.addEventListener('wheel', (e) => { e.preventDefault(); want.dist = Math.max(0.05, Math.min(300, want.dist * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
addEventListener('keydown', (e) => { const d = { ArrowRight: 2e4, ArrowLeft: -2e4 }[e.key]; if (d) B.years = Math.max(SPAN[0], Math.min(SPAN[1], B.years + d * (e.shiftKey ? 5 : 1))); });
let last = performance.now();
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; const f = 1 - Math.exp(-dt * 7);
  for (const k of ['az', 'el', 'dist']) B[k] += (want[k] - B[k]) * f;
  if (B.run) paint(dt); requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
