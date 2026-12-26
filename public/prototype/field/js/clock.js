// One clock for everything. It is counted in sheets, from 0 (today) to 9 (the Big Bang), and is never on one sheet only: every moment
// between two of them can be reached and held.
import { clamp } from "./camera.js";

export const LAST = 9;
export function makeClock(ago) {
  const c = { t: 0, to: null, v: 0, play: 0 };
  c.push = (d) => { c.play = 0; c.to = clamp((c.to == null ? c.t : c.to) + d, 0, LAST); };
  c.set = (t) => { c.t = clamp(t, 0, LAST); c.to = null; };
  c.tick = (ms, snap) => {
    const was = c.t;
    if (c.play) { c.t = Math.max(0, c.t - ms / 1000 * c.play * (0.55 + 0.9 * Math.min(1, c.t / 6))); if (c.t === 0) c.play = 0; }
    else if (c.to != null) { c.t += (c.to - c.t) * (1 - Math.exp(-ms / 95)); if (Math.abs(c.to - c.t) < 0.0015) { c.t = c.to; c.to = null; } }
    else if (snap && Math.abs(c.t - Math.round(c.t)) > 1e-4) c.to = Math.round(c.t);
    c.v = (c.t - was) / Math.max(1, ms) * 1000; return c.t !== was;
  };
  c.years = (t = c.t) => { const i = Math.min(LAST - 1, Math.floor(t)), u = t - i, a = ago[i], b = ago[i + 1]; return (i === 0 || i >= 7 ? a + (b - a) * u : a * Math.pow(b / a, u)) * 1e9; };
  const round2 = (v) => { const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };
  c.when = (t = c.t) => { const y = c.years(t); if (y < 40) return "Today"; if (y >= 1e9) return (Math.round(y / 1e8) / 10).toFixed(1).replace(/\.0$/, "") + " billion years ago"; if (y >= 1e6) return round2(y / 1e6).toFixed(y < 1e7 ? 1 : 0).replace(/\.0$/, "") + " million years ago"; return round2(y).toLocaleString("en-GB") + " years ago"; };
  return c;
}
