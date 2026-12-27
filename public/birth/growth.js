// The small worlds that ran together into the Earth and its neighbours. The date goes in, and the lines to draw come out.
const LINE = [1.0, 0.93, 0.78], MARK = [0.97, 0.86, 0.29], TAU = 2 * Math.PI, SWAYS = 7;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const f = clamp((x - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); }, lerp = (a, b, f) => a + (b - a) * f;
export const MOST_LINES = 512;

export async function loadGrowth(url = 'data/growth.json') { const g = await fetch(url).then((r) => { if (!r.ok) throw Object.assign(new Error(`${url} (${r.status})`), { kind: 'file' }); return r.json(); }); g.rows = Float32Array.from(g.rows); return g; }

const eccentric = (M, e) => { let E = M + e * Math.sin(M); for (let k = 0; k < 6; k++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E)); return E; };
// How far along the row of dates a date is. Early dates lie closer together, because more happened then.
export function alongRow(g, my) { const d = g.dates; let lo = 0, hi = d.length - 1; if (my <= d[0]) return 0; if (my >= d[hi]) return hi; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m] <= my) lo = m; else hi = m; } return lo + (my - d[lo]) / (d[hi] - d[lo]); }

// years: after the first solids. fast: 1 while the ages run past, 0 when the date is all but still. show: how strongly it is drawn.
// before: how many years are left until the great blow. earth: where the Earth stands at that moment. other: where the world that hits it is in the last years.
export function worldsAt(g, years, { fast, show, before, earth, close, other }) {
  const out = new Float32Array(MOST_LINES * 16); let n = 0; const my = years / 1e6, x = alongRow(g, my), k = Math.min(g.dates.length - 2, Math.floor(x)), f = x - k, F = g.fields, W = g.worlds, at = (r, j, q) => g.rows[(r * W + j) * F + q], day = Math.round(x);
  const put = (o) => { if (n < MOST_LINES && o.ink > 0.003) out.set([o.a, o.e, o.inc, o.node, o.peri, o.head, o.tail, o.wide, ...o.col, o.ink, o.dot ?? 0, o.flash ?? 0, 0, 0], n++ * 16); };
  const last = smooth(Math.log(3e4), Math.log(3), Math.log(Math.max(before, 1e-9)));             // in the last years the Earth's path is taken as a circle, which the close view goes on from
  const turn = (() => { const j = g.earth, r = g.dates.length - 1; return at(r, j, 3) + at(r, j, 4); })();
  for (let j = 0; j < W; j++) {
    if (my >= g.ends[j] && !(j === g.other && before > 0)) continue; const here = at(k, j, 10) > 0 || at(k + 1, j, 10) > 0 || my < g.ends[j]; if (!here) continue;
    const mass = lerp(at(k, j, 0), at(k + 1, j, 0), f), mine = j === g.earth, own = mine || j === g.other, col = mine ? MARK : LINE, wide = 0.55 + 1.7 * Math.sqrt(mass), come = smooth(0, 1, x / 6);
    if (fast > 0) {
      const a = lerp(at(k, j, 7), at(k + 1, j, 7), f), e = lerp(at(k, j, 8), at(k + 1, j, 8), f) * (mine ? 1 - last : 1), inc = lerp(at(k, j, 9), at(k + 1, j, 9), f) * (own ? 1 - last : 1), many = e * a > 0.004 ? SWAYS : 1;
      for (let q = 0; q < many; q++) put({ a: lerp(a, mine ? 1 : a, last), e, inc, node: (j * 2.4 + q * TAU / many) % TAU, peri: (q * TAU / many * 1.0 + j) % TAU, head: 0, tail: 1, wide: wide * 0.8, col, ink: show * fast * come * (many > 1 ? 0.30 + 0.35 * Math.sqrt(mass) : 0.8) });
    }
    if (fast < 1) {
      let [a, e, inc, node, peri, M] = [1, 2, 3, 4, 5, 6].map((q) => at(day, j, q)); let head;
      if (own && last > 0) { a = lerp(a, 1, last); e *= 1 - last; inc *= 1 - last; }
      if (own && last >= 1) { node = 0; peri = 0; head = earth - TAU * before; if (!mine) { a = Math.hypot(...other); node = Math.atan2(other[1], other[0]) - Math.PI / 2; peri = Math.PI / 2; inc = Math.asin(other[2] / a); head = 0; } }
      else head = eccentric((M + TAU * (years - g.kept[day] * 1e6) / Math.pow(a, 1.5)) % TAU, e);
      const ink = show * (1 - fast) * come, it = { a, e, inc, node, peri, head, wide: wide * 1.5, col }; put({ ...it, tail: 0.42, ink: ink * (own ? 1 - close : 1) }); if (!(mine && close >= 1)) put({ ...it, tail: 0, wide: 0, ink: mine ? ink * (1 - close) : ink, dot: 1.3 + 3.2 * Math.cbrt(mass) * (own ? 1 - 0.5 * close : 1) });
    }
  }
  for (const m of g.meets) {                                                                     // the flash of a meeting opens and fades along the row of dates, whichever way they go
    const d = x - alongRow(g, m[0]); if (d < -0.4 || d > 5 || m[0] >= g.stop - 1e-6) continue; const flash = d < 0 ? 1 + d / 0.4 : 1 - d / 5, r = Math.hypot(m[5], m[6]);
    put({ a: r, e: 0, inc: 0, node: 0, peri: 0, head: Math.atan2(m[6], m[5]), tail: 0, wide: 0.45 + 0.75 * Math.sqrt((m[3] + m[4]) / 1), col: LINE, ink: show, flash: Math.max(0.001, flash) });
  }
  return { list: out, n };
}
