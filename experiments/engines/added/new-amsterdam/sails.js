// The four sails of the mill, round their axle: laths with cloth over the wide side.
export default function (b, { detail }) {
  b.box([-0.32, -0.32, 3.8], [0.32, 0.32, 4.85], 'dark wood');
  for (let q = 0; q < 4; q++) { const a = (q * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), P = (x, y, z) => [c * x - s * y, s * x + c * y, z + 4.3]; b.bar([P(0, 0, 0.3), P(0, 9.3, 0.3)], 0.3, 'dark wood', 4);
    for (const k of [1, -1]) { const f = [P(0.15, 1.6, 0.5), P(1.75, 1.6, 0.16), P(1.75, 9.1, 0.28), P(0.15, 9.1, 0.4)]; b.face(k > 0 ? f : [...f].reverse(), 'canvas'); }
    if (detail >= 0.5) { for (let i = 0; i <= 12; i++) { const y = 1.6 + (i * 7.5) / 12; b.bar([P(-0.55, y, 0.52), P(1.85, y, 0.22)], 0.07, 'dark wood', 3); } for (const x of [-0.55, 1.8]) b.bar([P(x, 1.6, x < 0 ? 0.52 : 0.22), P(x, 9.1, x < 0 ? 0.52 : 0.3)], 0.09, 'dark wood', 3); } }
}
