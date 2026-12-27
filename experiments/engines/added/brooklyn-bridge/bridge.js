// The Brooklyn Bridge. x runs from Manhattan to Brooklyn, and the spot is the middle of the river, at high water.
const S = 243.15, SIDE = 283.5, W = 25.9, TOP = 84.8, END = S + SIDE; // half the main span, a side span, the width of the deck, the height of the towers
/** How high the roadway is: 41 m over the middle of the river, 27 m at the ends of the cables, then down to the streets. */
const road = (x) => { const a = Math.abs(x); return a <= S ? 41.5 - 5.2 * (a / S) ** 2 : a <= END ? 36.3 - (9.3 * (a - S)) / SIDE : Math.max(9, 27 - ((x < 0 ? 17 : 11) * (a - END - 39)) / (x < 0 ? 440 : 260)); };
const cable = (x) => { const a = Math.abs(x); if (a <= S) return 43.6 + (TOP - 45) * (a / S) ** 2; const t = (a - S) / SIDE; return TOP - 1.4 + (28 - TOP + 1.4) * t - 26 * t * (1 - t); };
export default function (b, { detail }) {
  const near = detail === 1, some = detail >= 0.5, far = detail < 0.05, L = END;
  const tower = (x0, from, to) => b.during(from, to, () => b.put([x0, 0, 0], 0, () => {
    b.prism([[-9, -21.5], [9, -21.5], [9, 21.5], [-9, 21.5]], -6, 34, 'granite', { top: 0.955 }); // the foot in the river
    if (far) { b.box([-8, 34, -20.5], [8, TOP, 20.5], 'granite'); return; }
    // three shafts with two pointed arches between them, for the two roadways
    const a = 6.8, w = 10.29, holes = [[a, a + w, 34, 64.5], [41 - a - w, 41 - a, 34, 64.5]]; b.arches([-7.2, -20.5], [-7.2, 20.5], 34, 82, holes, 'granite', { deep: 14.4, steps: near ? 14 : some ? 8 : 4, gothic: true, both: true });
    b.face([[-7.2, 34, 20.5], [7.2, 34, 20.5], [7.2, 82, 20.5], [-7.2, 82, 20.5]], 'granite'); b.face([[7.2, 34, -20.5], [-7.2, 34, -20.5], [-7.2, 82, -20.5], [7.2, 82, -20.5]], 'granite');
    b.box([-8.4, 80.6, -21.7], [8.4, 82.4, 21.7], 'granite', ''); b.box([-7.9, 82.4, -21.2], [7.9, TOP, 21.2], 'granite'); if (!some) return;
    for (const z of [-17.1, 0, 17.1]) for (const s of [-1, 1]) { b.box([s > 0 ? 7.2 : -8.9, 34, z - 2.1], [s > 0 ? 8.9 : -7.2, 71, z + 2.1], 'granite', 'd'); b.prism([[s * 7.2, z - 2.1], [s * 8.9, z - 2.1], [s * 8.9, z + 2.1], [s * 7.2, z + 2.1]], 71, 76, 'granite', { top: 0.02, middle: [s * 7.2, z], lid: null }); } // buttresses
    b.box([-9.4, 33, -22], [9.4, 34.6, 22], 'granite', ''); if (near) { b.box([-8, 78.6, -21.1], [8, 79.2, 21.1], 'granite', ''); for (const s of [-1, 1]) for (const [p, q] of holes.map(([p, q]) => [p - 20.5, q - 20.5])) b.bar([...Array(13)].map((_, i) => { const u = i / 12, z = p + (q - p) * u, r = (q - p) / 2, R = r * 1.55, c = u < 0.5 ? p + R : q - R; return [s * 7.4, 64.5 + Math.sqrt(Math.max(0, R * R - (z - c) ** 2)), z]; }), 0.9, 'limestone', 4); }
  }));
  tower(S, 0.02, 0.4); tower(-S, 0.15, 0.487); // Brooklyn's was finished in June 1875, Manhattan's in July 1876
  // where the cables end, and the way up from the streets on arches of stone
  for (const s of [-1, 1]) {
    b.during(0.2, 0.52, () => { const [p, q] = [s * END, s * (END + 39)].sort((u, v) => u - v); b.box([p, -2, -18], [q, 25.8, 18], 'granite'); b.box([p - 0.7, 25.8, -18.7], [q + 0.7, 27.4, 18.7], 'granite', ''); if (some) for (const z of [-18, 18]) b.arches(z > 0 ? [p + 7, z + 0.05] : [q - 7, z - 0.05], z > 0 ? [q - 7, z + 0.05] : [p + 7, z - 0.05], 0, 20, [[4, 11, 0, 12], [14, 21, 0, 12]], 'granite', { deep: 2, back: 'shade' }); });
    const long = s < 0 ? 440 : 260, n = far ? 1 : Math.round(long / 12.5); b.during(0.55, 0.96, () => {
      for (let i = 0; i < n; i++) {
        const u = END + 39 + (long * i) / n, v = END + 39 + (long * (i + 1)) / n, h = road(s * (u + v) / 2), g = Math.min(h - 1, b.ground(s * (u + v) / 2, 0) - 1), [p, q] = [s * u, s * v].sort((m, k) => m - k), w = q - p;
        const top = [[p, road(p)], [q, road(q)]]; for (const z of [-15, 15]) { const l = z > 0 ? [p, z] : [q, z], r = z > 0 ? [q, z] : [p, z], arch = some && h - Math.max(0, b.ground(s * (u + v) / 2, 0)) > 7; b.arches(l, r, g, h - 0.6, arch ? [[1.6, w - 1.6, g, h - 2.2 - (w - 3.2) / 2]] : [], 'granite', { deep: 12, steps: near ? 8 : 5, back: 'shade' }); }
        b.face([[p, top[0][1], 15.4], [q, top[1][1], 15.4], [q, top[1][1], -15.4], [p, top[0][1], -15.4]], 'granite'); if (some) for (const z of [-1, 1]) b.bar([[p, top[0][1] + 0.5, z * 15.2], [q, top[1][1] + 0.5, z * 15.2]], 1.2, 'limestone');
      }
    }, ([x]) => (Math.abs(x) - END) / long);
    b.clear([s * (END - 4), 0], [s * (END + 39 + long), 0], 16);
  }
  // four cables, spun from shore to shore in 1877 and 1878
  const lines = far ? [] : detail < 0.5 ? [-12.4, 12.4] : [-12.4, -4.4, 4.4, 12.4], n = near ? 60 : some ? 28 : 12, along = ([x]) => (x + L) / (2 * L);
  b.during(0.556, 0.654, () => { for (const z of lines) for (const [p, q, k] of [[-END, -S, 0.5], [-S, S, 1], [S, END, 0.5]]) { const m = Math.max(3, Math.round(n * k)); b.bar([...Array(m + 1)].map((_, i) => { const x = p + ((q - p) * i) / m; return [x, cable(x), z]; }), near ? 0.55 : some ? 0.75 : 1.5, 'iron', near ? 6 : 4); } }, along);
  // the deck grows from the towers outwards, hung from the cables
  const out = ([x]) => { const a = Math.abs(x); return a < S ? (S - a) / S : (a - S) / SIDE; };
  b.during(0.66, 0.93, () => {
    const m = near ? 52 : some ? 26 : far ? 5 : 10; for (let i = 0; i < m; i++) { const p = -END + (2 * END * i) / m, q = -END + (2 * END * (i + 1)) / m, [y, v] = [road(p), road(q)], t = far ? 5 : 1.1, z = W / 2, c = 'painted steel'; b.face([[p, y, z], [q, v, z], [q, v, -z], [p, y, -z]], 'dark wood'); b.face([[p, y - t, -z], [q, v - t, -z], [q, v - t, z], [p, y - t, z]], c); b.face([[p, y - t, z], [q, v - t, z], [q, v, z], [p, y, z]], c); b.face([[q, v - t, -z], [p, y - t, -z], [p, y, -z], [q, v, -z]], c); }
    if (far) return;
    const step = near ? 4.7 : some ? 14.1 : 60, count = Math.round((2 * END) / step), T = (x) => (Math.abs(x) > 1e-9 ? road(x) : road(0)), high = 5.2;
    for (const z of some ? [-12.7, -4.4, 4.4, 12.7] : [-12.7, 12.7]) {
      const chord = near ? 90 : some ? 40 : 14; for (const h of [high, high * 0.55]) if (h === high || near) b.bar([...Array(chord + 1)].map((_, i) => { const x = -END + (2 * END * i) / chord; return [x, T(x) + h, z]; }), near ? 0.4 : 0.6, 'painted steel');
      if (some) for (let i = 0; i < count; i++) { const p = -END + i * step, q = p + step, e = near ? 0.17 : 0.3; b.bar([[p, T(p), z], [q, T(q) + high, z]], e, 'painted steel', 3); if (near) { b.bar([[p, T(p) + high, z], [q, T(q), z]], e, 'painted steel', 3); b.bar([[p, T(p), z], [p, T(p) + high, z]], e * 1.3, 'painted steel', 3); } }
    }
    if (some) for (const z of [-12.4, -4.4, 4.4, 12.4]) { const d = near ? 4.7 : 14.1; for (let x = -END + d; x < END - 2; x += d) { const [y, t] = [road(x) + 0.5, cable(x)]; if (t - y > 1.5 && Math.abs(Math.abs(x) - S) > 9) b.bar([[x, y, z], [x, t, z]], near ? 0.1 : 0.16, 'iron', 3); } }
  }, out);
  // the stays that fan out from the tops of the towers, and the walk above the traffic
  if (some) b.during(0.78, 0.93, () => { const d = near ? 6.6 : 19.8; for (const x0 of [-S, S]) for (const z of [-12.4, -4.4, 4.4, 12.4]) for (const s of [-1, 1]) for (let r = 12; r < 122; r += d) { const x = x0 + s * r; b.bar([[x0 + s * 6, TOP - 3, z], [x, road(x) + 1, z]], near ? 0.09 : 0.15, 'iron', 3); } }, out);
  if (some) b.during(0.93, 1, () => { const m = near ? 40 : 16; for (let i = 0; i < m; i++) { const p = -END + (2 * END * i) / m, q = -END + (2 * END * (i + 1)) / m; for (const x of [0]) { const [y, v] = [road(p) + 5.4, road(q) + 5.4]; b.face([[p, y, x + 2.4], [q, v, x + 2.4], [q, v, x - 2.4], [p, y, x - 2.4]], 'wood'); b.face([[p, y - 0.3, x - 2.4], [q, v - 0.3, x - 2.4], [q, v - 0.3, x + 2.4], [p, y - 0.3, x + 2.4]], 'dark wood'); } } }, along);
}
