// The line of time. Equal lengths on it are equal amounts of change in what is in view, so a year in which a city was built is long and
// a year in which nothing happened is short. When the view moves, the line shifts to fit what is seen now.
import { NOW } from './event.js';

const REST = 0.3; // how much room a year gets in which nothing changes, against a middling one
export const named = (y) => (y < 1 ? `${Math.ceil(1 - y)} BC` : y < 1000 ? `AD ${Math.floor(y)}` : String(Math.floor(Math.min(y, NOW - 0.01))));
export class Line {
  constructor(U, M, canvas, look) {
    Object.assign(this, { U, M, canvas, look, key: null, cum: null, first: 0, fade: 0, held: null, over: null, c: canvas.getContext('2d'), stale: true, moments: {} });
    const x = (e) => e.clientX - canvas.getBoundingClientRect().left, set = (e) => { this.held = Math.min(1, Math.max(0, (x(e) - this.left) / (this.wide - 2 * this.left))); };
    canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); if (M.route) M.stop(); this.was = M.playing; M.playing = false; set(e); this.stale = true; }); canvas.addEventListener('pointermove', (e) => { this.over = x(e); if (this.held !== null) set(e); this.stale = true; });
    const up = () => { this.held = null; this.stale = true; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('pointerleave', () => { this.over = null; this.stale = true; }); canvas.style.touchAction = 'none'; canvas.style.cursor = 'ew-resize';
  }
  /** What the line should be for what is in view: for each year, where it begins. */
  aim() {
    const f = this.U.pace.shares(this.U.event); if (f && f === this.found) return this.to; this.found = f; let first, n, share = null;
    if (f) { [first] = f.place.years; n = Math.min(f.place.years[1], NOW) - first; share = f.share; } else { first = -100; n = NOW - first; }
    const cum = new Float64Array(n + 1); let mean = 0; if (share) { for (let i = 0; i < n; i++) mean += share[i] ?? 0; mean /= n; } for (let i = 0; i < n; i++) cum[i + 1] = cum[i] + (share && mean > 0 ? Math.sqrt((share[i] ?? 0) / mean) + REST : 1); for (let i = 1; i <= n; i++) cum[i] /= cum[n]; cum[n] = 1;
    return (this.to = { key: f ? f.place.name : '', first, cum });
  }
  at(when) { const t = when - this.first, n = this.cum.length - 1, i = Math.min(n - 1, Math.max(0, Math.floor(t))); return Math.min(1.02, Math.max(-0.02, this.cum[i] + (this.cum[i + 1] - this.cum[i]) * (t - i))); }
  year(p) { let a = 0, b = this.cum.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (this.cum[m] <= p) a = m; else b = m; } return this.first + a + Math.min(0.999, (p - this.cum[a]) / (this.cum[b] - this.cum[a] || 1)); }
  size(w, dpr) { this.wide = w; this.high = 64; this.dpr = dpr; this.left = 28; this.canvas.width = w * dpr; this.canvas.height = this.high * dpr; this.canvas.style.width = w + 'px'; this.canvas.style.height = this.high + 'px'; this.stale = true; }
  step(dt) {
    const to = this.aim(); let moved = false;
    if (this.key !== to.key) { this.fade -= dt * 4; moved = true; if (this.fade <= 0 || this.key === null) { this.key = to.key; this.first = to.first; this.cum = Float64Array.from(to.cum); this.fade = 0; } }
    else { if (this.fade < 1) { this.fade = Math.min(1, this.fade + dt * 3); moved = true; } if (this.held === null) { const k = 1 - Math.exp(-dt * 5); let d = 0; for (let i = 0; i < this.cum.length; i++) { const v = (to.cum[i] - this.cum[i]) * k; this.cum[i] += v; d = Math.max(d, Math.abs(v)); } if (d > 1e-5) moved = true; } }
    if (this.held !== null && this.key === to.key) { const e = this.U.event, want = Math.min(NOW - 0.6, this.year(this.held)); this.U.event = { ...e, when: e.when + (want - e.when) * (1 - Math.exp(-dt * 13)) }; }
    const p = this.at(this.U.event.when) * (this.wide - 2 * this.left); if (moved || this.stale || Math.abs(p - (this.drawn ?? -9)) > 0.2) { this.drawn = p; this.stale = false; this.draw(); }
  }
  draw() {
    const { c, dpr, wide, left, look } = this, W = wide - 2 * left, X = (y) => left + this.at(y) * W, Y = 27, now = X(this.U.event.when), n = this.cum.length - 1, last = this.first + n; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, wide, this.high); c.globalAlpha = Math.max(0, this.fade); c.lineCap = 'butt';
    const line = (x0, y0, x1, y1, w, s) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = w; c.strokeStyle = s; c.stroke(); }; line(left, Y, wide - left, Y, 1, look.ink);
    // the years: as many as there is room for
    const words = [], free = (a, b) => words.every(([p, q]) => b < p || a > q); const label = named(this.U.event.when); c.font = look.date; const w = c.measureText(label).width, a = Math.min(wide - 8 - w, Math.max(8, now - w / 2)); words.push([a - 9, a + w + 9]);
    for (const step of [500, 100, 50, 25, 10, 5, 1]) for (let y = Math.ceil(this.first / step) * step; y <= last; y += step) {
      if (step < 500 && y % (step === 100 ? 500 : step === 50 ? 100 : step === 25 ? 50 : step === 10 ? 50 : step === 5 ? 10 : 5) === 0 && !(step === 10 && y % 50 === 25)) continue; const x = X(y), room = Math.min(Math.abs(X(y + step) - x) || 1e9, Math.abs(x - X(y - step)) || 1e9); if (room < 4.5) continue;
      const long = step >= 100 ? 9 : step >= 50 ? 7.5 : step >= 10 ? 5.5 : step === 5 ? 4 : 2.6; line(x, Y, x, Y + long, step >= 50 ? 1 : 0.7, step >= 10 ? look.ink : look.soft);
      if (step === 1 && room < 60) continue; if (step === 25) continue; c.font = look.years; const t = y === 0 ? 'AD 1' : named(y < 0 ? y + 0.5 : y), l = c.measureText(t).width; if (free(x - l / 2 - 9, x + l / 2 + 9) && x - l / 2 > 2 && x + l / 2 < wide - 2) { words.push([x - l / 2, x + l / 2]); c.fillStyle = step >= 100 ? look.ink : look.soft; c.fillText(t, x - l / 2, Y + 23); }
    }
    // the life of the thing that was chosen, the years in which it was built drawn stronger
    if (this.life) { const [a, b, z] = this.life.map((y) => Math.min(wide - left, Math.max(left, X(y)))); line(a, Y - 1.5, z, Y - 1.5, 3, look.ink); line(a, Y - 2.5, b, Y - 2.5, 5, look.ink); }
    // what happened: the weightiest first, and the one we are at in any case
    const own = this.moments[this.key] ?? [], taken = [], all = own.concat(this.own?.[this.key] ?? []).map((m) => ({ m, x: X(m.when), near: Math.abs(X(m.when) - now) < 7 || (this.over !== null && Math.abs(X(m.when) - this.over) < 5) })).sort((p, q) => q.near - p.near || (q.m.weight ?? 0) - (p.m.weight ?? 0));
    c.font = look.moment; for (const { m, x, near } of all) { line(x, Y - 6, x, Y, near ? 1.4 : 0.8, near ? look.ink : look.soft); const l = c.measureText(m.name).width, p = Math.min(wide - 6 - l, Math.max(6, x - 3)); if (taken.some(([u, v]) => p < v + 14 && p + l > u - 14)) continue; taken.push([p, p + l]); c.fillStyle = near ? look.ink : look.soft; c.fillText(m.name, p, Y - 11); }
    // where we are
    c.fillStyle = look.mark; c.fillRect(a - 5, Y + 9.5, w + 10, 18); line(now, Y - 8, now, Y + 9.5, 2, look.ink); c.font = look.date; c.fillStyle = look.dark ?? look.ink; c.fillText(label, a, Y + 23.5);
    if (this.over !== null && this.held === null) { const y = this.year(Math.min(1, Math.max(0, (this.over - left) / W))), t = named(y); c.font = look.years; const l = c.measureText(t).width, p = Math.min(wide - 4 - l, Math.max(4, this.over - l / 2)); if (Math.abs(this.over - now) > w / 2 + l / 2 + 8) { c.fillStyle = look.paper; c.fillRect(p - 4, Y + 11, l + 8, 15); c.fillStyle = look.ink; c.fillText(t, p, Y + 23); line(this.over, Y - 3, this.over, Y + 9, 1, look.ink); } }
    c.globalAlpha = 1;
  }
}
