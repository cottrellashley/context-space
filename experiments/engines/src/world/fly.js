// Flies from one event to another. Without `pictures` nothing is drawn: then it runs at its true pace and we measure how long the page
// itself is busy for each picture, how much goes to the chip, and whether anything came too late. With `pictures=12` it draws so many
// along the way.
import { universe } from './open.js';
import { Move } from './move.js';
addEventListener('unhandledrejection', () => { globalThis.done = true; });
const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d), size = [num('w', 1920), num('h', 1080)], wait = (ms) => new Promise((f) => setTimeout(f, ms));
export const EVENTS = {
  ny1660: { when: 1660, lon: -74.0115, lat: 40.7055, scale: 1500, turn: 20, rise: 13 }, ny1890: { when: 1890, lon: -74.004, lat: 40.7105, scale: 2600, turn: 22, rise: 17 }, ny1932: { when: 1932, lon: -73.984, lat: 40.7484, scale: 1500, turn: 200, rise: 14 }, ny2026: { when: 2026, lon: -74.0095, lat: 40.7075, scale: 1700, turn: 30, rise: 10 },
  street: { when: 1905, lon: -73.9897, lat: 40.7411, scale: 120, turn: 28, rise: 9 }, rome100: { when: 100, lon: 12.4922, lat: 41.8902, scale: 700, turn: -30, rise: 17 }, rome300: { when: 300, lon: 12.4922, lat: 41.8902, scale: 2600, turn: 10, rise: 22 }, earth: { when: 1000, lon: -30, lat: 30, scale: 1.3e7, turn: 0, rise: 90 },
};
const legs = (q.get('way') ?? 'ny1890,rome100').split(','), pictures = num('pictures', 0), canvas = document.querySelector('canvas');
const U = await universe({ canvas, size, shadows: q.get('shadow') !== '0', room: { things: num('things', 640), buildings: num('buildings', 420), step: num('step', 1.5e6) } }), M = new Move(U), net = { latency: num('latency', 0), rate: num('rate', 0) }; for (const w of U.ahead.threads) w.postMessage({ net });
U.event = { ...EVENTS[legs[0]] };
const settle = async (most = 600) => { let quiet = 0; for (let i = 0; i < most && quiet < 5; i++) { U.place(); const s = U.prepare(0.2); U.u.now.value += 0.2; quiet = s.missing || s.under || s.waiting || U.earth.places.some((p) => p.stage.includes(1)) ? 0 : quiet + 1; await wait(8); } };
const t0 = performance.now(); await settle(); const filled = Math.round(performance.now() - t0), out = [];
for (let l = 1; l < legs.length; l++) {
  const own = [], sent = [], late = [], miss = []; U.ahead.log.late.length = 0; const f0 = U.ahead.log.fetched, b0 = U.ahead.log.bytes, arrived = M.go(EVENTS[legs[l]], { rate: num('speed', 1) }); let there = false, last = performance.now(), secs = 0, slow = 0; arrived.then(() => { there = true; });
  if (pictures) {
    const long = M.route.long, shots = [], sheet = new OffscreenCanvas(size[0] * 4, size[1] * Math.ceil(pictures / 4)), x = sheet.getContext('2d'), device = U.light.renderer.backend.device; let k = 0, i = 0; const at = [...Array(pictures)].map((_, j) => (long * j) / (pictures - 1));
    while (!there || i < pictures) { const dt = 1 / 30, next = M.step(dt); U.u.now.value += dt; U.place(); U.prepare(dt, next); if (i < pictures && (M.s >= at[i] || there)) { const e = U.event; U.draw(); const im = new Image(); im.src = canvas.toDataURL('image/png'); await im.decode(); x.drawImage(im, (i % 4) * size[0], Math.floor(i / 4) * size[1]); shots.push([Math.round(e.when), Math.round(e.scale), +(U.told.late ?? 0).toFixed(1)]); await device.queue.onSubmittedWorkDone(); i++; globalThis.stage = `picture ${i}`; } await wait(4); if (++k > 6000) break; }
    globalThis.picture = await new Promise(async (ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(await sheet.convertToBlob()); }); out.push({ shots }); continue;
  }
  while (!there) {
    await new Promise((f) => setTimeout(f, Math.max(0, last + 1000 / 60 - performance.now()))); const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now; secs += dt; const a = performance.now(), next = M.step(dt); U.u.now.value += dt; U.place(); const s = U.prepare(dt, next); own.push(performance.now() - a); sent.push(s.sent); late.push(s.late); miss.push(s.missing); if (s.late > 1.5) slow += dt; if (secs > 90) break;
  }
  const sorted = [...own].sort((a, b) => a - b), at = (p) => +sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))].toFixed(2), L = U.ahead.log.late;
  out.push({ way: `${legs[l - 1]} to ${legs[l]}`, seconds: +secs.toFixed(1), pictures: own.length, 'page ms, middle': at(0.5), 'nine of ten': at(0.9), longest: at(1), 'MB to the chip': +(sent.reduce((a, b) => a + b, 0) / 1e6).toFixed(1), 'most in one picture, MB': +(Math.max(...sent) / 1e6).toFixed(2), parcels: U.ahead.log.fetched - f0, 'MB unpacked': +((U.ahead.log.bytes - b0) / 1e6).toFixed(1), 'came late': L.length, 'largest that came late, pixels': +Math.max(0, ...L).toFixed(1), 'seconds with something missing': +slow.toFixed(1), 'pages at the end': [U.told.things, U.told.buildings] });
}
globalThis.told = { filled, held: Math.round(U.chip.held / 1e6) + ' MB', dropped: U.ahead.log.dropped, out }; globalThis.done = true;
