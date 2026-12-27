// One of the two towers: a square of 63.4 m with bevelled corners, 59 columns of aluminium on each side, and between them narrow windows.
export default function (b, { detail, high, mast = false }) {
  const A = 31.7, C = 2.1, near = detail === 1, some = detail >= 0.5, floors = 110, story = high / floors, ring = (r, c) => [[-r + c, -r], [r - c, -r], [r, -r + c], [r, r - c], [r - c, r], [-r + c, r], [-r, r - c], [-r, -r + c]];
  const dark = [0.035, 0.04, 0.045], metal = [0.3, 0.31, 0.315], mixed = [0.17, 0.178, 0.184], tech = [0.1, 0.103, 0.105];
  if (!some) { b.prism(ring(A, C), 0, high, mixed, { lid: 'concrete' }); if (detail > 0.05) for (const f of [7, 41, 75, 108]) b.prism(ring(A + 0.15, C), f * story, (f + 2) * story, tech, { lid: tech }); }
  else {
    b.prism(ring(A - 0.35, C), 0, high, dark, { lid: 'concrete' }); const n = near ? 59 : 30, w = near ? 0.24 : 0.5, step = (2 * (A - C)) / (n - 1);
    for (let s = 0; s < 4; s++) b.put([0, 0, 0], s * 90, () => {
      // columns: three of them come out of each one at the foot
      for (let i = 0; i < n; i++) { const x = -(A - C) + i * step, y = near ? 21 : 18; b.box([x - w, y, A - 0.4], [x + w, high, A], metal, 'dub'); if (near) { const g = Math.min(18, Math.floor(i / 3)), x0 = -(A - C) + (g * 3 + 1) * step; if (i < 57) b.face([[x0 - 0.42, 13, A], [x0 + 0.42, 13, A], [x + w, y, A], [x - w, y, A]], metal); } }
      if (near) for (let g = 0; g < 19; g++) { const x = -(A - C) + (g * 3 + 1) * step; b.box([x - 0.5, 0, A - 0.8], [x + 0.5, 13, A], metal, 'db'); }
      // the edge of each floor
      const m = near ? 1 : 3; for (let f = 6; f < floors; f += m) b.face([[-A + C, f * story - 0.65 * m, A - 0.18], [A - C, f * story - 0.65 * m, A - 0.18], [A - C, f * story + 0.65 * m, A - 0.18], [-A + C, f * story + 0.65 * m, A - 0.18]], near ? [0.2, 0.207, 0.21] : [0.16, 0.166, 0.17]);
      for (const f of [7, 41, 75, 108]) b.face([[-A + C, f * story, A + 0.03], [A - C, f * story, A + 0.03], [A - C, (f + 2) * story, A + 0.03], [-A + C, (f + 2) * story, A + 0.03]], tech);
      b.face([[A - C, 21, A], [A, 21, A - C], [A, high, A - C], [A - C, high, A]], metal); b.face([[-A + C, high - 2.4, A + 0.05], [A - C, high - 2.4, A + 0.05], [A - C, high + 0.6, A + 0.05], [-A + C, high + 0.6, A + 0.05]], metal);
    });
    b.box([-9, high, -9], [9, high + 4, 9], 'concrete');
  }
  if (!mast) b.clear([0, -40], [0, 60], 48); else b.clear([0, -60], [0, 40], 48);
}
