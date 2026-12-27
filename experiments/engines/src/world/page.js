// The page: the world, the reader's hand on it, and under it the line of time and a few words. It holds no state of its own. What it
// shows is the event that the world is at, and what it does is to ask for another one.
import { Budget } from './budget.js';
import { NOW, metres } from './event.js';
import { Hand } from './hand.js';
import { Line, named } from './line.js';
import { trial } from './measure.js';
import { Move } from './move.js';
import { universe } from './open.js';

const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search), view = $('view'), canvas = $('world'), wait = $('wait'), told = $('told');
const ROME = q.get('rome') !== null; // until it is drawn as well as New York is
export const EVENTS = {
  'New York in|1660': { when: 1660, lon: -74.0113, lat: 40.7052, scale: 1500, turn: 20, rise: 14 }, '|1890': { when: 1890, lon: -74.004, lat: 40.7105, scale: 2600, turn: 22, rise: 17 }, '|today': { when: NOW - 1, lon: -74.0085, lat: 40.7085, scale: 2300, turn: 28, rise: 13 },
  ...(ROME ? { 'Rome in|100 BC': { when: -99, lon: 12.4902, lat: 41.8932, scale: 1500, turn: -24, rise: 24 }, '|AD 300': { when: 300, lon: 12.4902, lat: 41.8932, scale: 1500, turn: -24, rise: 24 } } : {}), '|the whole Earth': { lon: -28, lat: 36, scale: 1.35e7, turn: 0, rise: 90 },
};
const length = (m) => (m < 950 ? `${Math.round(m / 10) * 10} m` : m < 9500 ? `${(m / 1000).toFixed(1).replace('.0', '')} km` : `${Number((m / 1000).toPrecision(2)).toLocaleString('en')} km`);
const css = (k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim(), size = () => [Math.max(320, view.clientWidth), Math.max(200, view.clientHeight)];
const pen = () => ({ ink: css('--ink'), soft: css('--soft'), paper: css('--paper'), mark: css('--hi'), dark: '#0e0e10', years: '13px "TS Small", Georgia, serif', moment: 'italic 13.5px "TS Small", Georgia, serif', date: '16px "TS Roman", Georgia, serif' });

async function start() {
  const adapter = await navigator.gpu?.requestAdapter().catch(() => null); // one thing beyond what every chip must have is needed: draws whose number of things and whose first thing the chip itself sets
  if (!adapter) { wait.textContent = 'This trial needs a browser that can use the graphics chip through WebGPU: Chrome or Edge, Safari 26, or Firefox on Windows or a Mac.'; return; }
  if (!adapter.features.has('indirect-first-instance')) { wait.textContent = 'The graphics chip of this computer, or the way this browser uses it, lacks something that this trial needs. Another browser may have it.'; return; }
  await Promise.all(['13px "TS Small"', 'italic 13px "TS Small"', '16px "TS Roman"', 'italic 16px "TS Roman"', '20px "TS Caps"'].map((f) => document.fonts.load(f).catch(() => {})));
  const most = Math.max(1, Math.min(2, devicePixelRatio || 1)), U = await universe({ places: ROME ? ['new-york', 'rome'] : ['new-york'], canvas, size: size(), dpr: Math.min(1.25, most), shadows: q.get('shadow') !== '0' }), M = new Move(U), B = new Budget(U, { most, start: 1.25 });
  const line = new Line(U, M, $('line'), pen()), hand = new Hand(U, M, canvas, () => { intro = false; }); Object.assign(globalThis, { world: { U, M, B, line, hand, EVENTS } });
  for (const p of U.places) fetch(new URL(`./world/${p.name}/moments.json`, location.href)).then((r) => (r.ok ? r.json() : [])).then((m) => { line.moments[p.name] = m; line.stale = true; }).catch(() => {});
  let intro = q.get('at') === null, last = 0, running = false, look = 0, ink = 0, board = 0, shown = '';
  U.event = { ...EVENTS['|the whole Earth'], when: 1660, ...(q.get('at') ? Object.values(EVENTS)[+q.get('at')] : null) };
  const fit = () => { const s = size(); U.resize(...s, B.now); line.size(innerWidth, Math.min(2, devicePixelRatio || 1)); }; fit(); addEventListener('resize', fit);

  // the words below the picture
  const go = $('go'), does = $('do'), word = (text, run, to = does) => { const b = document.createElement('button'); b.textContent = text; b.addEventListener('click', () => { intro = false; run(b); b.blur(); }); to.append(b); return b; };
  for (const [name, e] of Object.entries(EVENTS)) { const [before, text] = name.split('|'); if (before) { const i = document.createElement('span'); i.textContent = before; go.append(i); } word(text, () => { M.playing = false; M.go(e); }, go); }
  const play = word('let time run', () => { if (M.route) M.stop(); if (!M.playing && U.event.when > NOW - 1.5) U.event = { ...U.event, when: U.pace.shares(U.event)?.first ?? U.event.when }; M.playing = !M.playing; });
  const inks = word('draw it in ink', () => { look = look ? 0 : 1; inks.textContent = look ? 'show it as it was' : 'draw it in ink'; blackboard.hidden = !look; if (!look && board) blackboard.click(); });
  const blackboard = word('on the blackboard', () => { board = board ? 0 : 1; blackboard.textContent = board ? 'on paper' : 'on the blackboard'; document.documentElement.dataset.surface = board ? 'board' : 'paper'; line.look = pen(); line.stale = true; }); blackboard.hidden = true; inks.hidden = q.get('ink') === null; // until its strokes lie on the things themselves
  const speed = (more = {}) => trial({ U, M, B, told, fit, hold: (on) => { measuring = on; }, ...more }); word('measure the speed', () => speed()); let measuring = false;
  word('sources', async () => { const all = (await Promise.all(['earth', ...U.places.map((p) => p.name)].map((f) => fetch(new URL(`./world/${f}/sources.json`, location.href)).then((r) => (r.ok ? r.json() : [])).catch(() => [])))).flat(); told.innerHTML = ''; for (const s of all) { const p = document.createElement('p'), a = document.createElement('a'); a.textContent = s.who; a.href = s.link; a.target = '_blank'; a.rel = 'noopener'; p.append(`${s.what}: `, a, s.terms ? `, ${s.terms}.` : '.'); told.append(p); } const shut = document.createElement('button'); shut.textContent = 'close'; shut.addEventListener('click', () => { told.hidden = true; }); told.append(shut); told.hidden = false; });
  addEventListener('keydown', (e) => { if (e.key === ' ' && !/BUTTON|INPUT/.test(e.target.tagName)) { e.preventDefault(); play.click(); } if (e.key === 'Escape') { M.stop(); M.playing = false; intro = false; } });
  const say = () => {
    const e = U.event, near = U.places.map((p) => ({ p, m: metres(p, e) })).sort((a, b) => a.m - b.m)[0], here = near.m < Math.max(30000, e.scale * 0.5) && e.scale < 4e5 ? near.p.title : e.scale > 5e6 ? 'The Earth' : 'On the way', t = `${here}|in ${named(e.when)}, ${length(e.scale)} from top to bottom`;
    if (t !== shown) { shown = t; const [a, b] = t.split('|'); $('here').children[0].textContent = a; $('here').children[1].textContent = b; } const w = M.playing ? 'hold time' : 'let time run'; if (play.textContent !== w) play.textContent = w;
  };
  /** One picture: the hand, the way, what to load, and then the drawing. */
  const step = (dt, drawn = true) => {
    hand.step(dt); const next = M.step(dt); if (M.playing) { const p = U.pace.shares(U.event)?.place, end = p ? Math.min(NOW - 0.6, p.years[1]) : NOW - 0.6; if (U.event.when >= end) { U.event = { ...U.event, when: end }; M.playing = false; } }
    line.step(dt); U.u.now.value += dt; U.place(); U.prepare(dt, next); ink += (look - ink) * Math.min(1, dt * 5); U.light.v.ink.value = Math.abs(look - ink) < 0.003 ? look : ink; U.light.v.board.value += (board - U.light.v.board.value) * Math.min(1, dt * 7); say(); if (drawn) U.draw();
  };
  Object.assign(globalThis.world, { step, line, say, speed });
  U.place(); U.prepare(0.016); U.draw(); await U.light.renderer.backend.device.queue.onSubmittedWorkDone(); U.draw(); await U.light.renderer.backend.device.queue.onSubmittedWorkDone(); canvas.classList.add('open'); wait.classList.add('gone'); globalThis.ready = true;
  if (q.get('still') !== null) return; running = true; last = performance.now();
  const frame = (now) => { if (!running) return; requestAnimationFrame(frame); if (measuring) { last = now; return; } const ms = now - last, dt = Math.min(0.05, Math.max(0.001, ms / 1000)); last = now; step(dt); if (B.step(ms)) fit(); }; requestAnimationFrame(frame);
  if (intro) setTimeout(async () => { if (!intro) return; const there = await M.go(EVENTS['New York in|1660'], { rate: 0.8 }); if (there && intro) setTimeout(() => { if (intro) M.playing = true; }, 1800); }, 1500);
}
start().catch((e) => { console.error(e); wait.classList.remove('gone'); wait.textContent = `The world could not open on this computer. ${String(e.message ?? e).slice(0, 200)}`; });
