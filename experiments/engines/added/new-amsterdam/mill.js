// A Dutch post mill: a house of boards on one great post, which the miller turned into the wind by the tail.
export default function (b, { detail }) {
  const H = 5.2, near = detail === 1; for (const a of [45, 135]) b.put([0, 0, 0], a, () => { b.box([-3.6, -0.6, -0.2], [3.6, 0.45, 0.2], 'dark wood'); if (detail >= 0.1) for (const s of [-1, 1]) b.bar([[s * 3.3, 0.4, 0], [s * 0.35, 3.3, 0]], 0.36, 'dark wood', 4); }); b.box([-0.42, 0, -0.42], [0.42, H, 0.42], 'dark wood');
  b.box([-2.1, H - 1.4, -3], [2.1, H + 4.6, 3], 'wood', 'du'); b.gable([-2.1, -3], [2.1, 3], H + 4.6, H + 7, 'dark wood', 'wood', 0.3); if (detail < 0.5) return;
  if (near) for (let i = -9; i <= 9; i++) for (const s of [-1, 1]) b.box([s > 0 ? 2.1 : -2.14, H - 1.3, i * 0.31 - 0.025], [s > 0 ? 2.14 : -2.1, H + 4.55, i * 0.31 + 0.025], 'dark wood', '');
  b.box([-0.6, H - 1, -3.05], [0.6, H + 1.1, -2.98], 'dark wood'); b.bar([[-0.5, H - 1.1, -3.1], [-0.5, 0.1, -7.4]], 0.18, 'dark wood', 4); b.bar([[0.5, H - 1.1, -3.1], [0.5, 0.1, -7.4]], 0.18, 'dark wood', 4); for (let i = 1; i < 12; i++) { const t = i / 12; b.box([-0.5, H - 1.15 - (H - 1.2) * t, -3.2 - 4.3 * t], [0.5, H - 1.08 - (H - 1.2) * t, -2.95 - 4.3 * t], 'wood', ''); } b.bar([[0, H - 0.9, -3], [0, 0.9, -9.5]], 0.3, 'dark wood', 4); b.box([-0.35, H + 2.9, 2.9], [0.35, H + 3.6, 4.1], 'dark wood');
}
