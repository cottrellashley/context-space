// The wall from the East River to the Hudson, where Wall Street runs now: stakes 2.7 m high, two gates, and bastions of stone.
const LINE = [[300, 330], [0, -15], [-85, -92], [-160, 60], [-205, 250]]; // metres east and south of the gate on Broadway
export default function (b, { detail }) {
  const at = [0]; for (let i = 1; i < LINE.length; i++) at.push(at[i - 1] + Math.hypot(LINE[i][0] - LINE[i - 1][0], LINE[i][1] - LINE[i - 1][1])); const long = at.at(-1);
  const spot = (s) => { let i = 0; while (i < at.length - 2 && at[i + 1] < s) i++; const t = (s - at[i]) / (at[i + 1] - at[i]), [a, c] = [LINE[i], LINE[i + 1]]; return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t]; };
  const gates = [[6, 4.5], [at[1], 4]], step = detail === 1 ? 0.42 : detail >= 0.5 ? 4 : detail > 0.05 ? 16 : 60, n = Math.floor(long / step);
  for (let i = 0; i < n; i++) {
    const p = spot(i * step), q = spot((i + 1) * step), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], s = (i + 0.5) * step; if (gates.some(([g, w]) => Math.abs(s - g) < w && detail >= 0.5)) continue; const y = b.ground(...m), h = 2.7 + (detail === 1 ? ((i * 7919) % 13) * 0.018 : 0), d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d), o = [(-d[1] / l) * 0.16, (d[0] / l) * 0.16], w = detail === 1 ? 0.94 : 1, a = [m[0] - (d[0] / 2) * w, m[1] - (d[1] / 2) * w], c = [m[0] + (d[0] / 2) * w, m[1] + (d[1] / 2) * w];
    for (const k of [1, -1]) { const [u, v] = k > 0 ? [a, c] : [c, a]; b.face([[u[0] + o[0] * k, y - 0.6, u[1] + o[1] * k], [v[0] + o[0] * k, y - 0.6, v[1] + o[1] * k], [v[0] + o[0] * k, y + h, v[1] + o[1] * k], [u[0] + o[0] * k, y + h, u[1] + o[1] * k]], detail === 1 && i % 3 === 0 ? 'dark wood' : 'wood'); if (detail === 1) b.face([[u[0] + o[0] * k, y + h, u[1] + o[1] * k], [v[0] + o[0] * k, y + h, v[1] + o[1] * k], [m[0], y + h + 0.42, m[1]]], 'wood'); }
  }
  // two bastions on the side of the country, and the gates
  for (const s of [150, 330]) { const p = spot(s), q = spot(s + 1), d = [q[0] - p[0], q[1] - p[1]], out = [d[1], -d[0]], P = (u, v) => [p[0] + d[0] * u + out[0] * v, p[1] + d[1] * u + out[1] * v], y = b.ground(...p); b.prism([P(-9, 0), P(-7, 9), P(0, 14), P(7, 9), P(9, 0)], y - 1, y + 2.6, 'tuff', { top: 0.92, lid: 'earth' }); }
  if (detail >= 0.5) for (const [g, w] of gates) { const p = spot(g), q = spot(g + 1), t = (Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180) / Math.PI, y = b.ground(...p); b.put([p[0], y, p[1]], t, () => { for (const s of [-1, 1]) b.box([s * w - 0.9, -0.6, -0.9], [s * w + 0.9, 4.6, 0.9], 'brick'); b.box([-w, 3.7, -0.4], [w, 4.4, 0.4], 'dark wood', ''); b.gable([-1, -w - 1], [1, w + 1], 4.6, 5.8, 'tiles', 'dark wood', 0.4); }); }
  for (let i = 0; i + 1 < LINE.length; i++) b.clear(LINE[i], LINE[i + 1], 6);
}
