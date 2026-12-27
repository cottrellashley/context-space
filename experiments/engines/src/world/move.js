// How the view moves from event to event. A long way is flown at an even pace of change; near its end it slows down. If what lies ahead
// has not come yet, it goes slower, but it never stops.
import { apart, beside, depth, way, year, smooth } from './event.js';

const PUSH = 0.9, AHEAD = [0.35, 0.8, 1.5, 2.5, 4, 6.5]; // how fast it gains speed; how many seconds ahead we look
export class Move {
  constructor(U) { this.U = U; this.route = null; this.s = 0; this.v = 0; this.ready = 1; this.drift = { x: 0, z: 0, zoom: 0, turn: 0, rise: 0, years: 0 }; this.playing = false; this.share = 0.045; this.calm = 0; }
  /** Goes to an event. Resolves when the view is there. A new call takes over from wherever the view is. */
  go(to, { rate = 1 } = {}) { this.done?.(false); const from = { ...this.U.event }; this.route = way(from, { ...from, ...to }); this.s = 0; this.v = Math.min(this.v, 0.3); this.rate = rate; this.playing = false; for (const k of Object.keys(this.drift)) this.drift[k] = 0; return new Promise((ok) => { this.done = ok; }); }
  stop() { this.route = null; this.done?.(false); this.done = null; this.v = 0; }
  /** One step of so many seconds. Gives the events that are likely to come next, for loading. */
  step(dt) {
    const U = this.U, e = U.event, was = this.last?.when ?? e.when; let next = []; // the line of time may have moved the date since the last step
    if (this.route) {
      const r = this.route, left = r.long - this.s, late = U.told.late ?? 0; this.ready += ((late > 14 ? 0.22 : late > 5 ? 0.5 : 1) - this.ready) * Math.min(1, dt * 2.5);
      const want = Math.min(this.rate * this.ready, Math.sqrt(2 * PUSH * Math.max(left, 0)) + 0.02); this.v += Math.max(-PUSH * 2.2 * dt, Math.min(PUSH * dt, want - this.v)); this.s += this.v * dt;
      if (this.s >= r.long) { U.event = r.at(r.long); this.route = null; this.v = 0; const d = this.done; this.done = null; d?.(true); } else U.event = r.at(this.s);
      const end = r.at(r.long); let last = U.event; next = AHEAD.map((t, i) => { const q = r.at(Math.min(r.long, this.s + Math.max(this.v, 0.4) * t)), m = Math.abs(q.when - last.when) + 1; last = q; return [q, 0.95 - i * 0.09, m]; }); next.push([end, 0.4, 3]);
    } else {
      const d = this.drift, fade = Math.exp(-dt * 5.5); let n = d.x || d.z ? beside(e, d.x * dt, d.z * dt) : { ...e };
      n.scale = Math.max(12, Math.min(2.6e7, e.scale * Math.exp(d.zoom * dt))); n.turn = e.turn + d.turn * dt; n.rise = Math.max(1, Math.min(89, e.rise + d.rise * dt)); n.when = e.when + d.years * dt; if (this.playing) n.when += U.pace.speed(e, this.share) * dt * (this.back ? -1 : 1); else if (this.calm > 0) n.when += U.pace.speed(e, (this.share / 4) * Math.min(1, this.calm / 2)) * dt; // a quarter of that when it only goes on by itself
      U.event = n; for (const k of Object.keys(d)) d[k] = Math.abs(d[k]) < 1e-6 ? 0 : d[k] * fade;
      // whatever moved the view, the hand, a key or the line of time: it will go on like that for a moment
      const last = this.last ?? n, q = Math.max(dt, 1e-3), [x, z] = apart(last, n), now = [x / q, z / q, Math.log(n.scale / last.scale) / q, (n.when - last.when) / q], v = (this.pace_ ??= [0, 0, 0, 0]), k = Math.min(1, dt * 14); for (let i = 0; i < 4; i++) v[i] += (now[i] - v[i]) * k;
      const m = (t) => (1 - Math.exp(-5 * t)) / 5; next = [0.4, 1, 2].map((t, i) => [{ ...beside(n, v[0] * m(t), v[1] * m(t)), scale: Math.max(12, n.scale * Math.exp(v[2] * m(t))), when: n.when + v[3] * t }, 0.9 - i * 0.15, Math.abs(v[3]) * t + 1]);
      if (Math.hypot(v[0], v[1]) < n.scale * 0.002 && Math.abs(v[2]) < 0.002 && Math.abs(v[3]) < 0.02) next = [];
    }
    this.last = { ...U.event };
    // how many years pass while a thing comes or goes: so long that nobody sees it jump
    const years = Math.abs(U.event.when - was) / Math.max(dt, 1e-3); U.u.span.value += (years * 0.7 - U.u.span.value) * Math.min(1, dt * 8); return next;
  }
}
export { depth, year, smooth };
