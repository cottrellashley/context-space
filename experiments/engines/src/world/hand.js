// The reader's hand on the world. It takes hold of the ground and moves it, goes closer to the spot under the pointer, and turns and
// tilts the view. It only ever changes the event that the view is at; everything else follows from that.
import { apart, beside } from './event.js';

const WHEEL = 0.0042, PINCH = 0.014, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = (d) => ((((d + 540) % 360) + 360) % 360) - 180;
export class Hand {
  /** `touched` is called whenever the reader takes over from a flight. */
  constructor(U, M, canvas, touched = () => {}, names = null) {
    Object.assign(this, { U, M, canvas, hold: null, near: null, zoom: 0, at: [0, 0], keys: new Set(), speed: [0, 0] });
    const place = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, take = () => { if (M.route || M.playing) touched(!!M.route); M.stop(); for (const k of Object.keys(M.drift)) M.drift[k] = 0; };
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button > 2) return; canvas.setPointerCapture(e.pointerId); const played = M.playing; take(); M.playing = played; this.at = place(e); this.zoom = 0; const b = U.brink(), turn = e.button === 2 || e.shiftKey || e.ctrlKey || e.altKey || this.at[1] < b.sky + 2;
      this.hold = { turn, from: this.at, x: this.at[0], y: this.at[1], spot: turn ? null : U.under(this.at[0], Math.max(b.most, this.at[1])), t: performance.now() }; this.speed = [0, 0]; this.down = { at: this.at, t: performance.now() }; canvas.style.cursor = 'grabbing';
    });
    canvas.addEventListener('pointermove', (e) => { this.at = place(e); if (this.hold) this.hold.t = performance.now(); else if (names) canvas.style.cursor = names.point(...this.at) ? 'pointer' : 'grab'; });
    const leave = () => { if (!this.hold) return; if (!this.hold.turn && performance.now() - this.hold.t < 70) { M.drift.x = this.speed[0]; M.drift.z = this.speed[1]; } this.hold = null; canvas.style.cursor = 'grab'; };
    // a short press without moving is a click on what lies there
    canvas.addEventListener('pointerup', (e) => { const d = this.down, at = place(e); leave(); if (names && d && e.button === 0 && performance.now() - d.t < 450 && Math.hypot(at[0] - d.at[0], at[1] - d.at[1]) < 5) { const a = names.point(...at); if (a) names.choose(a); } }); canvas.addEventListener('pointerleave', () => { if (names) names.over = null; }); canvas.addEventListener('pointercancel', leave); canvas.addEventListener('contextmenu', (e) => e.preventDefault()); canvas.style.cursor = 'grab'; canvas.style.touchAction = 'none';
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault(); const played = M.playing; if (M.route) take(); M.playing = played; this.at = place(e); const d = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY; this.zoom = clamp(this.zoom + clamp(d, -140, 140) * (e.ctrlKey ? PINCH : WHEEL), -3.2, 3.2); this.near = U.under(this.at[0], Math.max(U.brink().most, this.at[1]));
    }, { passive: false });
    canvas.addEventListener('dblclick', (e) => { const at = place(e), s = U.under(...at); if (s) M.go({ lon: s.lon, lat: s.lat, scale: Math.max(U.least(s), U.event.scale / 3.5) }); });
    addEventListener('keydown', (e) => { if (e.metaKey || /INPUT|TEXTAREA/.test(e.target.tagName)) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (MOVES[k]) { if (M.route) take(); this.keys.add(k); e.preventDefault(); } });
    addEventListener('keyup', (e) => this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key)); addEventListener('blur', () => this.keys.clear());
  }
  /** Shifts the view until a spot of the ground lies under a point of the picture again. */
  keep(e, spot, x, y) {
    for (let i = 0; i < 4; i++) { const now = this.U.under(x, y, e); if (!now) break; const b = { ...e, lon: wrap(e.lon + wrap(spot.lon - now.lon)), lat: clamp(e.lat + spot.lat - now.lat, -84, 84) }; let [u, v] = apart(e, b); const l = Math.hypot(u, v), most = e.scale * 0.6; if (l < e.scale * 1e-5) break; if (l > most) { u *= most / l; v *= most / l; } e = beside(e, u, v); }
    return e;
  }
  step(dt) {
    const { U, M, hold: H } = this, was = U.event; let e = was; if (M.route) { this.zoom = 0; return; }
    for (const k of this.keys) for (const [what, by] of Object.entries(MOVES[k])) M.drift[what] = by * (what === 'x' || what === 'z' ? e.scale : 1);
    let zooms = false; if (Math.abs(this.zoom) > 5e-4) { const part = this.zoom * (1 - Math.exp(-dt * 11)); this.zoom -= part; const to = clamp(e.scale * Math.exp(part), Math.min(e.scale, U.least(e)), 2.6e7); zooms = to !== e.scale; if (!zooms) this.zoom = 0; e = { ...e, scale: to }; } else this.zoom = 0;
    if (H?.turn) { const [x, y] = this.at; e = { ...e, turn: e.turn - (x - H.x) * 0.16, rise: clamp(e.rise + (y - H.y) * 0.13, 1, 89) }; H.x = x; H.y = y; }
    else if (H?.spot || (zooms && this.near)) e = this.keep(e, H?.spot ?? this.near, this.at[0], Math.max(U.brink(e).most, this.at[1]));
    // nobody has built what one would see from close by here: the view rises until there is something to see
    const least = U.least(e); if (e.scale < least * 0.98 && !H) e = { ...e, scale: Math.min(least, e.scale * Math.exp(dt * 2.5)) };
    if (H && !H.turn) { const [u, v] = apart(was, e), k = Math.min(1, dt * 22); this.speed[0] += (u / dt - this.speed[0]) * k; this.speed[1] += (v / dt - this.speed[1]) * k; }
    U.event = e;
  }
}
const MOVES = { ArrowLeft: { x: -0.7 }, ArrowRight: { x: 0.7 }, ArrowUp: { z: -0.7 }, ArrowDown: { z: 0.7 }, a: { x: -0.7 }, d: { x: 0.7 }, w: { z: -0.7 }, s: { z: 0.7 }, '+': { zoom: -1.3 }, '=': { zoom: -1.3 }, '-': { zoom: 1.3 }, q: { turn: -45 }, e: { turn: 45 }, r: { rise: 22 }, f: { rise: -22 } };
