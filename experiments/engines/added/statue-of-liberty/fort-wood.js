// Fort Wood on Bedloe's Island: a wall in the shape of a star with eleven points. Its outline is the one in the city's own map of buildings.
const STAR = [[1.8, -55.7], [10.6, -42], [23.4, -44.1], [21, -28.5], [36.5, -26], [29.8, -12.9], [40.6, 2.9], [25.8, 9.3], [20.6, 33.7], [-4.9, 28.2], [-16.2, 39.2], [-27.2, 22.8], [-41.5, 24.9], [-37.9, 9.9], [-53.3, 6.1], [-45.6, -6], [-54.1, -19.5], [-40.3, -28.4], [-42.7, -42.2], [-31.2, -40.1], [-24.5, -54.7], [-11.9, -46.9]];
export default function (b, { detail }) {
  const H = 6.5, mid = [-7, -8], inner = STAR.map(([x, z]) => [mid[0] + (x - mid[0]) * 0.86, mid[1] + (z - mid[1]) * 0.86]);
  b.prism(STAR, -2, H, 'granite', { top: 0.985, middle: mid, lid: detail < 0.5 ? 'grass' : null }); if (detail < 0.5) return;
  const o = STAR.map(([x, z]) => [mid[0] + (x - mid[0]) * 0.985, mid[1] + (z - mid[1]) * 0.985]), n = STAR.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, [p, q, r, s] = [o[i], o[j], inner[j], inner[i]]; b.face([[p[0], H, p[1]], [q[0], H, q[1]], [r[0], H, r[1]], [s[0], H, s[1]]], 'grass'); b.face([[s[0], H, s[1]], [r[0], H, r[1]], [r[0], 4.4, r[1]], [s[0], 4.4, s[1]]], 'granite'); }
  b.prism(inner, 4.3, 4.4, 'grass'); b.clear([-7, -8], [-7, -8], 62);
}
