// Measures how fast the world is on the computer that shows it, always over the same course and at the same size, so that two
// computers can be compared. It takes about a minute.
import { NOW } from './event.js';

const SIZE = [1920, 1080], rest = (ms) => new Promise((f) => setTimeout(f, ms)), next = () => new Promise((f) => requestAnimationFrame(f));
const rank = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0; };
const stills = (rome) => [['A street in New York in 1905', { when: 1905, lon: -73.9897, lat: 40.7411, scale: 120, turn: 28, rise: 9 }], ['New York in 1890', { when: 1890, lon: -74.004, lat: 40.7105, scale: 2600, turn: 22, rise: 17 }], ['New York today', { when: NOW - 1, lon: -74.0085, lat: 40.7085, scale: 2300, turn: 28, rise: 13 }], ...(rome ? [['Rome in AD 300', { when: 300, lon: 12.4902, lat: 41.8932, scale: 1500, turn: -24, rise: 24 }]] : [['New York in 1660', { when: 1660, lon: -74.0113, lat: 40.7052, scale: 1500, turn: 20, rise: 14 }]]), ['The whole Earth', { when: 1890, lon: -28, lat: 36, scale: 1.35e7, turn: 0, rise: 90 }]];
export async function trial({ U, M, B, told, fit, hold, size = SIZE, count = 40, longest = 25 }) {
  const rome = U.places.some((p) => p.name === 'rome'), STILLS = stills(rome);
  const was = { ...U.event }, device = U.light.renderer.backend.device, done = () => device.queue.onSubmittedWorkDone(), info = await navigator.gpu.requestAdapter().then((a) => a?.info).catch(() => null), chip = [info?.vendor, info?.architecture, info?.description].filter(Boolean).join(' ') || 'not told by the browser';
  hold(true); M.stop(); M.playing = false; B.fixed = true; U.resize(...size, 1); told.hidden = false; const say = (t) => { told.innerHTML = '<p></p>'; told.firstChild.textContent = t; }, rows = [];
  const step = (dt, ahead = []) => { U.u.now.value += dt; U.place(); return U.prepare(dt, ahead); };
  const settle = async () => { let quiet = 0; for (let i = 0; i < 700 && quiet < 5; i++) { const s = step(0.1); quiet = s.missing || s.under || s.waiting || U.earth.places.some((p) => p.stage.includes(1)) ? 0 : quiet + 1; await rest(8); } U.draw(); await done(); };
  // how long the chip needs for one picture of a place, with nothing else to do
  for (const [i, [name, e]] of STILLS.entries()) {
    say(`Measuring, ${i + 1} of ${STILLS.length + 3}: ${name}.`); U.event = { ...e }; await settle(); const page = [], one = []; for (let k = 0; k < count; k++) { const a = performance.now(); step(1 / 60); U.draw(); page.push(performance.now() - a); if (k % 2) { await done(); one.push(performance.now() - a); } else await done(); } rows.push([name, `${rank(one, 0.5).toFixed(1)} ms a picture`]); U.numbers = { ...U.numbers, [name]: { page: rank(page, 0.5), all: rank(one, 0.5), worst: rank(one, 1) } };
  }
  // how even it is when everything moves at once
  const course = async (name, drive, i) => {
    say(`Measuring, ${STILLS.length + i} of ${STILLS.length + 3}: ${name}.`); await settle(); const gaps = [], page = []; let last = await next(), late = 0, on = true, secs = 0; while (on && secs < longest) { const now = await next(), ms = now - last; last = now; gaps.push(ms); const dt = Math.min(0.05, ms / 1000); secs += dt; const a = performance.now(), ahead = drive(dt); on = ahead !== null; const s = step(dt, ahead ?? []); if (s.late > 1.5) late += dt; U.draw(); page.push(performance.now() - a); }
    gaps.splice(0, 3); const even = 1000 / (gaps.reduce((a, b) => a + b, 0) / gaps.length); rows.push([name, `${even.toFixed(0)} pictures a second, the longest wait ${rank(gaps, 1).toFixed(0)} ms`]); U.numbers = { ...U.numbers, [name]: { rate: even, nine: rank(gaps, 0.9), ninetynine: rank(gaps, 0.99), longest: rank(gaps, 1), page: rank(page, 0.5), pageLongest: rank(page, 1), late } };
  };
  const fly = (to) => { let there = false, gone = false; return (dt) => { if (!gone) { gone = true; M.go(to, { rate: 1.6 }).then(() => { there = true; }); } const n = M.step(dt); return there ? null : n; }; };
  U.event = { ...STILLS[1][1], when: 1660 }; let t = 0; await course('New York from 1660 to today in eight seconds', (dt) => { t += dt; U.event = { ...U.event, when: 1660 + (NOW - 1 - 1660) * Math.min(1, t / 8) }; M.step(0); U.u.span.value = 45; return t > 8 ? null : [[{ ...U.event, when: U.event.when + 46 }, 0.9, 46]]; }, 1); U.u.span.value = 0;
  const far = rome ? [['From New York to Rome in AD 300', STILLS[3][1]], ['From Rome to a street in New York in 1905', STILLS[0][1]]] : [['From New York today out to the whole Earth', STILLS[4][1]], ['From the whole Earth down to a street in 1905', STILLS[0][1]]];
  for (const [i, [name, to]] of far.entries()) await course(name, fly(to), i + 2);
  const seen = `${chip}; ${navigator.userAgent.replace(/^.*?(Chrome|Firefox|Version)\//, '$1 ').split(' ').slice(0, 2).join(' ')}; screen ${screen.width} by ${screen.height} at ${devicePixelRatio}`; const text = [`Speed at ${size.join(' by ')}: ${seen}`, ...rows.map((r) => r.join(': ')), JSON.stringify(U.numbers, (k, v) => (typeof v === 'number' ? +v.toFixed(2) : v))].join('\n');
  told.innerHTML = '<p></p><table></table><p></p>'; const [a, table, z] = told.children; a.textContent = `This is the speed of the world on this computer, at ${size.join(' by ')}. For an even picture, one has to take less than 16.7 ms.`; for (const [k, v] of rows) { const r = table.insertRow(); r.insertCell().textContent = k; r.insertCell().textContent = v; }
  const copy = document.createElement('button'), shut = document.createElement('button'); copy.textContent = 'copy the result'; shut.textContent = 'close'; z.append(copy, ' ', shut); copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(text); copy.textContent = 'copied'; } catch { const x = document.createElement('textarea'); x.value = text; x.style.cssText = 'width:100%;height:8em'; told.append(x); x.select(); } }); shut.addEventListener('click', () => { told.hidden = true; });
  globalThis.speed = text; U.event = was; M.last = null; B.fixed = false; fit(); hold(false);
}
