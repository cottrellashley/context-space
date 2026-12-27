// One picture at one event, for looking at it here.
import { universe } from './open.js';
addEventListener('unhandledrejection', () => { globalThis.done = true; }); addEventListener('error', () => { globalThis.done = true; });
const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d), size = [num('w', 800), num('h', 450)], t0 = performance.now();
const U = await universe({ canvas: document.querySelector('canvas'), size, shadows: q.get('shadow') !== '0' });
Object.assign(U.event, { when: num('t', 1890), lon: num('lon', -74.006), lat: num('lat', 40.7128), scale: num('scale', 3000), turn: num('turn', 20), rise: num('rise', 18) }); U.light.v.ink.value = num('ink', 0); U.light.v.board.value = num('board', 0); U.chip.step = 1e9;
globalThis.stage = 'open'; let quiet = 0; for (let i = 0; i < 900 && quiet < 6; i++) { U.place(); const s = U.prepare(1); U.u.now.value += 1; globalThis.stage = JSON.stringify([i, s, U.earth.places.map((p) => p.stage.join('')), Math.round(performance.now() - t0)]); quiet = s.missing || s.under || s.waiting || U.earth.places.some((p) => p.stage.includes(1)) ? 0 : quiet + 1; await new Promise((f) => setTimeout(f, 20)); }
globalThis.stage += ' drawing'; const t1 = performance.now(); for (let i = 0; i < 2; i++) { U.draw(); await U.light.renderer.backend.device.queue.onSubmittedWorkDone(); } U.draw(); globalThis.picture = document.querySelector('canvas').toDataURL('image/png');
globalThis.told = { load: Math.round(t1 - t0), draw: Math.round(performance.now() - t1), ...U.told, held: Math.round(U.chip.held / 1e6) + ' MB', fetched: U.ahead.log.fetched, stage: U.earth.places.map((p) => p.stage.join('')) }; globalThis.done = true;
