// The things of New York that stand in many places: houses, trees, ships. Each is made here in three grades of detail.
// Metres, y up, the front looks along +z and stands on z = 0. A wall carries where each of its points lies on it, so that dress.js can
// put brick and windows on it; everything else carries a colour.
import { hex, mix, shade, unit } from '../shape.js';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const PLAIN = -1, LEAF = -2, WATER = -3;
export class Kit {
  at = []; no = []; on = []; of = []; ix = [];
  point(p, n, on, of) { this.at.push(...p); this.no.push(...n); this.on.push(...on); this.of.push(...of); return this.at.length / 3 - 1; }
  /** A flat face, seen from the side on which its corners run against the clock. */
  face(pts, c, sort = PLAIN) { const n = unit(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0]))), f = this.at.length / 3; for (const p of pts) this.point(p, n, [0, 0, 0, 0], [sort, ...c]); for (let i = 1; i + 1 < pts.length; i++) this.ix.push(f, f + i, f + i + 1); }
  box([x0, y0, z0], [x1, y1, z1], c) {
    this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c); this.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], c); this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], c);
    this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c); this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], c);
  }
  /** A wall with windows from (x0,z0) to (x1,z1), seen with x0 on the left. `kind` and `story` as in dress.js; `own` tells houses of one row apart. */
  wall([x0, z0], [x1, z1], y0, y1, kind, story, own = 0) {
    const d = [x1 - x0, z1 - z0], l = Math.hypot(...d), n = [-d[1] / l, 0, d[0] / l], f = this.at.length / 3;
    for (const [k, y] of [[0, y0], [1, y0], [1, y1], [0, y1]]) this.point([x0 + d[0] * k, y, z0 + d[1] * k], n, [k * l, y + 1.2, l, y1 + 1.2], [kind, story, own, l > 50 && kind < 3 ? 1 : 0]); // a long wall of bricks is a row of houses, each in its own
    this.ix.push(f, f + 1, f + 2, f, f + 2, f + 3);
  }
  /** Four walls and a flat roof. */
  block([x0, z0], [x1, z1], y0, y1, kind, story, own, roof = [0.1, 0.095, 0.09]) {
    this.wall([x0, z1], [x1, z1], y0, y1, kind, story, own); this.wall([x1, z1], [x1, z0], y0, y1, kind, story, own); this.wall([x1, z0], [x0, z0], y0, y1, kind, story, own); this.wall([x0, z0], [x0, z1], y0, y1, kind, story, own);
    if (roof) this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], roof);
  }
  /** A roof with two slopes on such a block. The ridge runs along x, or along z when `turned`. */
  gable([x0, z0], [x1, z1], y0, y1, c, wallOf, over = 0.35, turned = false) {
    const zm = (z0 + z1) / 2, xm = (x0 + x1) / 2, [kind, story, own] = wallOf;
    const T = (p, n) => { const f = this.at.length / 3; for (const q of p) this.point(q, n, [turned ? q[0] - x0 : q[2] - z0, q[1] + 1.2, 90, 90], [kind, story, own, 0]); this.ix.push(f, f + 1, f + 2); };
    if (turned) { this.face([[x1 + over, y0 - over * 0.8, z1 + over], [x1 + over, y0 - over * 0.8, z0 - over], [xm, y1, z0 - over], [xm, y1, z1 + over]], c); this.face([[x0 - over, y0 - over * 0.8, z0 - over], [x0 - over, y0 - over * 0.8, z1 + over], [xm, y1, z1 + over], [xm, y1, z0 - over]], c); T([[x0, y0, z1], [x1, y0, z1], [xm, y1, z1]], [0, 0, 1]); T([[x1, y0, z0], [x0, y0, z0], [xm, y1, z0]], [0, 0, -1]); }
    else { this.face([[x0 - over, y0 - over * 0.8, z1 + over], [x1 + over, y0 - over * 0.8, z1 + over], [x1 + over, y1, zm], [x0 - over, y1, zm]], c); this.face([[x1 + over, y0 - over * 0.8, z0 - over], [x0 - over, y0 - over * 0.8, z0 - over], [x0 - over, y1, zm], [x1 + over, y1, zm]], c); T([[x1, y0, z1], [x1, y0, z0], [x1, y1, zm]], [1, 0, 0]); T([[x0, y0, z0], [x0, y0, z1], [x0, y1, zm]], [-1, 0, 0]); }
  }
  /** A round body from rings of [height, radius]. */
  round([x, z], rings, sides, c, sort = PLAIN) {
    const f = this.at.length / 3, w = sides + 1;
    rings.forEach(([y, r], k) => { const a = rings[Math.max(0, k - 1)], b = rings[Math.min(rings.length - 1, k + 1)], s = -(b[1] - a[1]) / (b[0] - a[0] || 1e-3); for (let i = 0; i <= sides; i++) { const t = (i / sides) * Math.PI * 2; this.point([x + Math.cos(t) * r, y, z + Math.sin(t) * r], unit([Math.cos(t), s, Math.sin(t)]), [0, 0, 0, 0], [sort, ...c]); } });
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) { const a = f + k * w + i; this.ix.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
  }
  /** A lump with a rough skin, for the crown of a tree. */
  lump([x, y, z], [rx, ry, rz], n, c, seed, rough = 0.22) {
    const f = this.at.length / 3, m = Math.max(3, Math.round(n * 0.6)), bump = (a, b) => 1 + rough * (Math.sin(a * 3 + seed) * Math.sin(b * 4 + seed * 2.1) + 0.55 * Math.sin(a * 7 + seed * 3.3 + b * 5));
    for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = ((i % n) / n) * Math.PI * 2, b = (j / m) * Math.PI, r = j === 0 || j === m ? 1 : bump(a, b), d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; this.point([x + d[0] * rx * r, y + d[1] * ry * r, z + d[2] * rz * r], unit([d[0] / rx, d[1] / ry, d[2] / rz]), [0, 0, 0, 0], [LEAF, ...shade(c, 0.72 + 0.42 * (d[1] * 0.5 + 0.5))]); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = f + j * (n + 1) + i, b = a + n + 1; this.ix.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  arrays() { return { at: new Float32Array(this.at), no: new Float32Array(this.no), on: new Float32Array(this.on), of: new Float32Array(this.of), ix: new Uint32Array(this.ix) }; }
}
const make = (f) => (g) => { const k = new Kit(); f(k, g); return k.arrays(); };
const [slate, shingle, tileRed, tar, wood, dark, stone, white, iron, green] = ['#5b5a5e', '#7b6a58', '#9a5540', '#4a4744', '#7a5b3f', '#2b2724', '#a79c8b', '#e6dfd0', '#4b4a48', '#5d6b45'].map(hex);
const chimney = (K, x, z, y, h = 1.6) => { K.box([x - 0.35, y, z - 0.3], [x + 0.35, y + h, z + 0.3], hex('#8a4c3a')); };
const steps = (K, x, z, w, h, n) => { for (let i = 0; i < n; i++) K.box([x - w / 2, 0, z + (i / n) * h * 1.5], [x + w / 2, h * (1 - i / n), z + ((i + 1) / n) * h * 1.5], stone); };
const row = 7.62;

/** All sorts, in the order in which before.py numbers them. */
export const THINGS = {
  wooden: make((K, g) => { const d = -9.5; K.block([-3.1, d], [3.1, 0], -1, 5, 0, 2.7, 0.2, null); K.gable([-3.1, d], [3.1, 0], 5, 8.4, tileRed, [0, 2.7, 0.2], 0.3, true); if (g > 0.3) { chimney(K, 0.4, d + 0.8, 7.2, 2.2); K.box([-0.55, 0, 0], [0.55, 2.1, 0.06], shade(green, 0.6)); } if (g === 1) { K.box([-1.1, -0.2, 0], [1.1, 0.25, 1.2], wood); K.block([-1.9, d - 3], [1.9, d], -1, 2.6, 0, 2.6, 0.7, shingle); } }),
  farm: make((K, g) => { K.block([-6, -7], [6, 0], -1, 3.4, 0, 2.8, 0.5, null); K.gable([-6, -7], [6, 0], 3.4, 7.2, shingle, [0, 2.8, 0.5]); if (g > 0.3) { chimney(K, -5.2, -3.5, 6, 2.4); chimney(K, 5.2, -3.5, 6, 2.4); } }),
  federal: make((K, g) => { const w = row / 2; K.block([-w, -11.5], [w, 0], -1, 8.6, 1, 3, 0, null); K.gable([-w, -11.5], [w, 0], 8.6, 12, slate, [1, 3, 0], 0.15); if (g > 0.3) { chimney(K, w - 0.5, -5.7, 11, 2.2); for (const x of g === 1 ? [-1.7, 1.7] : []) { K.box([x - 0.7, 9.2, -2.6], [x + 0.7, 10.6, -0.9], white); K.face([[x - 0.45, 9.45, -0.88], [x + 0.45, 9.45, -0.88], [x + 0.45, 10.4, -0.88], [x - 0.45, 10.4, -0.88]], dark); } if (g === 1) steps(K, -2.3, 0, 1.5, 0.9, 4); } }),
  brownstone: make((K, g) => { const w = row / 2; K.block([-w, -15], [w, 0], -1, 13.4, 2, 3.45, 0, tar); if (g > 0.3) { K.box([-w, 12.6, 0], [w, 13.5, 0.55], shade(hex('#4a3626'), 0.9)); chimney(K, w - 0.4, -7, 13.3, 1.5); } if (g === 1) { steps(K, -2.3, 0, 1.7, 1.9, 8); K.box([-3.2, 1.9, 0], [-1.4, 5.1, 0.25], hex('#5a4030')); K.box([-2.75, 1.9, 0.2], [-1.85, 4.5, 0.3], shade(wood, 0.5)); } }),
  tenement: make((K, g) => { const w = row / 2; K.block([-w, -24], [w, 0], -1, 17.6, 1, 3.15, 0, tar); if (g > 0.3) { K.box([-w, 16.6, 0], [w, 17.8, 0.65], hex('#6d5a45')); K.box([-0.8, 17.6, -12], [0.8, 19.8, -9], shade(tar, 1.2)); } if (g === 1) { for (let i = 1; i < 5; i++) { const y = 0.35 + 3.15 * i + 0.6; K.box([-1.9, y, 0], [1.9, y + 0.06, 1.0], iron); for (const x of [-1.9, -0.95, 0, 0.95, 1.85]) K.box([x, y, 0.95], [x + 0.05, y + 0.95, 1.0], iron); K.box([-1.9, y + 0.92, 0.95], [1.9, y + 0.97, 1.0], iron); K.face([[-1.2, y, 0.3], [-1.2, y, 0.7], [1.0, y + 3.15, 0.7], [1.0, y + 3.15, 0.3]], iron); } K.box([-3.6, 0.2, 0], [3.6, 3.2, 0.12], hex('#3d3328')); K.face([[-3.5, 3.1, 0.12], [3.5, 3.1, 0.12], [3.5, 2.6, 1.3], [-3.5, 2.6, 1.3]].reverse(), hex('#7d2f24')); } }),
  loft: make((K, g) => { const w = row; K.block([-w, -27], [w, 0], -1, 20.5, 4, 4.1, 0, tar); if (g > 0.3) { K.box([-w, 19.3, 0], [w, 20.8, 0.8], hex('#b5ab98')); K.box([-2, 20.5, -14], [2, 23.4, -9], shade(tar, 1.3)); } if (g === 1) for (let x = -w; x <= w + 0.1; x += w / 2) K.box([x - 0.25, 0, 0], [x + 0.25, 19.3, 0.28], hex('#b5ab98')); }),
  office: make((K, g) => { const w = row * 1.5; K.block([-w, -27], [w, 0], -1, 46, 3, 3.9, 0, tar); if (g > 0.3) { K.box([-w - 0.5, 44.4, -27.5], [w + 0.5, 46.2, 0.9], hex('#a5967c')); K.box([-w - 0.2, 11, -27.2], [w + 0.2, 11.6, 0.35], hex('#b3a68f')); K.box([-4, 46, -16], [3, 50, -9], shade(stone, 0.8)); } }),
  factory: make((K, g) => { K.block([-22, -30], [22, 0], -1, 14, 1, 4.4, 0, tar); K.round([-15, -24], [[0, 1.9], [34, 1.2]], g === 1 ? 12 : 6, hex('#8a4c3a')); }),
  pier: make((K, g) => { K.box([-14, -2.5, -170], [14, 1.4, 6], shade(wood, 0.55)); K.block([-12.6, -166], [12.6, 0], 1.4, 9.2, 0, 7.8, 0.4, null); K.gable([-12.6, -166], [12.6, 0], 9.2, 12.6, hex('#6e6a63'), [0, 7.8, 0.4], 0.2, true); if (g > 0.3) K.box([-13.6, 1.4, -0.5], [13.6, 14.5, 1.2], hex('#8d8b7c')); }),
  rows: make((K, g) => { const n = g > 0.3 ? 8 : 1, w = 64 / n, r = (i) => (i * 0.618) % 1; for (const s of [1, -1]) for (let i = 0; i < n; i++) { const x = -32 + i * w, h = 8.6 + 3.4 * r(i + (s > 0 ? 0 : 5)); const [z0, z1] = s > 0 ? [9, 22] : [-22, -9]; K.block([x, z0], [x + w - (r(i + 3) > 0.8 ? 1.5 : 0), z1], -4, h, r(i * 3 + s) > 0.62 ? 2 : 1, 3.1, r(i * 5 + s + 2), shade(tar, 0.8 + 0.7 * r(i + 1))); } }),
  flats: make((K, g) => { K.block([-28, 4], [28, 20], -4, 22, 5, 2.95, 0, tar); K.block([-28, -20], [28, -4], -4, 19, 5, 2.95, 0.3, tar); if (g > 0.3) K.block([-9, -4], [9, 4], -4, 20, 5, 2.95, 0.15, tar); }),
  tower: make((K, g) => { K.block([-22, -18], [22, 18], -4, 14, 7, 4, 0, tar); K.block([-14, -13], [14, 13], 14, 100, 7, 3.4, 0, tar); if (g > 0.3) K.block([-7, -6], [7, 6], 100, 106, 7, 6, 0.4, tar); }),
  tree: make((K, g) => { const c = hex('#66793a'); if (g === 1) { K.round([0, 0], [[-0.5, 0.42], [3, 0.27], [7, 0.16]], 7, hex('#5b4a3a')); [[0, 9.2, 0, 3.4, 3], [2.4, 7.6, 0.7, 2.6, 2.2], [-2.2, 7.9, 1.1, 2.7, 2.3], [0.5, 7.4, -2.5, 2.7, 2.2], [-0.9, 10.7, -0.5, 2.3, 2]].forEach(([x, y, z, r, h], i) => K.lump([x, y, z], [r, h, r], 12, shade(c, 0.85 + 0.08 * i), i * 1.7)); } else if (g > 0.3) { K.round([0, 0], [[-0.5, 0.4], [6, 0.2]], 3, hex('#5b4a3a')); K.lump([0.3, 8.6, 0], [4.3, 3.8, 4.1], 9, c, 1, 0.3); } else K.lump([0, 7.6, 0], [4.4, 4.4, 4.4], 5, c, 1, 0.15); }),
  tree2: make((K, g) => { const c = hex('#4c6233'); if (g === 1) { K.round([0, 0], [[-0.5, 0.38], [9, 0.18]], 6, hex('#4d4035')); [[0, 5.6, 0, 3, 2.3], [0.4, 8.6, -0.4, 2.8, 2.5], [-0.3, 11.6, 0.3, 2.2, 2.3], [0, 14, 0, 1.4, 1.9], [1.6, 6.9, 1.5, 2, 1.8]].forEach(([x, y, z, r, h], i) => K.lump([x, y, z], [r, h, r], 11, shade(c, 0.85 + 0.09 * i), i * 2.3)); } else if (g > 0.3) { K.round([0, 0], [[-0.5, 0.36], [5, 0.2]], 3, hex('#4d4035')); K.lump([0, 9, 0], [3.3, 6, 3.3], 8, c, 2, 0.28); } else K.lump([0, 8.6, 0], [3.4, 6, 3.4], 5, c, 2, 0.12); }),
  tank: make((K, g) => { const c = hex('#7c6048'); K.round([0, 0], [[3, 1.75], [6.3, 1.7]], g === 1 ? 16 : 7, c); K.round([0, 0], [[6.3, 1.95], [8, 0.05]], g === 1 ? 16 : 7, shade(c, 0.7)); if (g > 0.3) for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [1.1, 1.1], [-1.1, 1.1]]) K.box([x - 0.08, 0, z - 0.08], [x + 0.08, 3.05, z + 0.08], iron); }),
  sloop: make((K, g) => { hull(K, 17, 5, 2.2, hex('#5d4632'), g); mast(K, 0, 1.5, 17, g); K.face([[0, 2.2, 1.2], [0, 2.6, -8.5], [0.5, 11, -6.5], [0, 15.5, 1.1]], hex('#e8dfc9')); K.face([[0, 3, 9.5], [0, 2.6, 2], [0.3, 13, 1.6]], hex('#efe8d6')); }),
  ship: make((K, g) => { hull(K, 42, 9.5, 5, hex('#4a372a'), g); for (const [z, h] of [[12, 27], [0, 31], [-12, 25]]) { mast(K, z, 4, h, g); [[0.18, 0.4, 8], [0.42, 0.64, 7], [0.66, 0.84, 5.4]].forEach(([a, b, w]) => { const y0 = 5 + (h - 5) * a, y1 = 5 + (h - 5) * b, q = w * 0.86; K.face([[-w, y0, z + 0.7], [w, y0, z + 0.7], [w * 1.02, (y0 + y1) / 2, z + 1.9], [-w * 1.02, (y0 + y1) / 2, z + 1.9]], hex('#e9e0cb')); K.face([[-w * 1.02, (y0 + y1) / 2, z + 1.9], [w * 1.02, (y0 + y1) / 2, z + 1.9], [q, y1, z + 0.5], [-q, y1, z + 0.5]], hex('#efe7d4')); }); } K.face([[0, 6, 30], [0, 6, 14], [0, 20, 13]], hex('#efe7d4')); }),
  steamer: make((K, g) => { hull(K, 46, 11, 2.8, hex('#d9d2c2'), g); K.block([-4.8, -19], [4.8, 15], 2.8, 6.2, 1, 3.3, 0.93, hex('#b9ad96')); K.block([-3.8, -15], [3.8, 10], 6.2, 8.8, 1, 2.6, 0.93, hex('#c8bda6')); K.round([0, 2], [[8.8, 1.1], [16.5, 1.05]], g === 1 ? 14 : 6, hex('#2f2a27')); K.box([-7.2, 0, -5], [-5, 5.5, 4], hex('#c9bfa9')); K.box([5, 0, -5], [7.2, 5.5, 4], hex('#c9bfa9')); }),
  liner: make((K, g) => { hull(K, 250, 28, 14, hex('#26282b'), g); K.block([-12, -92], [12, 78], 14, 22, 1, 2.7, 0.95, hex('#c9bda6')); K.block([-10, -74], [10, 62], 22, 27, 1, 2.6, 0.95, hex('#d3c8b2')); for (const z of [-48, -14, 20, 50]) K.round([0, z], [[27, 4], [45, 3.7]], g === 1 ? 18 : 8, hex('#a34a2c')); }),
  freighter: make((K, g) => { hull(K, 230, 32, 10, hex('#31404a'), g); const r = (i) => (i * 0.618) % 1; for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) K.box([-15 + j * 7.6, 10, -58 + i * 17], [-8 + j * 7.6, 12 + 2.6 * (2 + Math.floor(4 * r(i * 4 + j))), -44 + i * 17], hex(['#8b3b2e', '#3f6072', '#a68a4d', '#5b6f58', '#7d7a74'][Math.floor(5 * r(i * 7 + j * 3))])); K.block([-14, -96], [14, -78], 10, 34, 5, 3, 0.5, white); }),
  wigwam: make((K, g) => { K.lump([0, 0.4, 0], [3, 3.2, 5.5], g === 1 ? 12 : 6, hex('#8a7452'), 3, 0.03); }),
  barn: make((K) => { K.block([-7, -10], [7, 0], -1, 4.6, 0, 9, 0.9, null); K.gable([-7, -10], [7, 0], 4.6, 9.6, shingle, [0, 9, 0.9], 0.4, true); }),
};
function hull(K, long, wide, high, c, g) {
  const n = g === 1 ? 12 : g > 0.3 ? 7 : 4, r = (t) => (t < 0.12 ? 0.62 + 3.1 * t : t > 0.68 ? Math.cos(((t - 0.68) / 0.32) * 1.5) : 1);
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, za = (a - 0.5) * long, zb = (b - 0.5) * long, A = (r(a) * wide) / 2, B = (r(b) * wide) / 2, up = (t) => high * (1 + 0.22 * (2 * t - 0.9) ** 2);
    K.face([[A, up(a), za], [A * 0.8, -1.5, za], [B * 0.8, -1.5, zb], [B, up(b), zb]].reverse(), c); K.face([[-A, up(a), za], [-A * 0.8, -1.5, za], [-B * 0.8, -1.5, zb], [-B, up(b), zb]], c); K.face([[-A, up(a) - 0.3, za], [-B, up(b) - 0.3, zb], [B, up(b) - 0.3, zb], [A, up(a) - 0.3, za]], hex('#a08a68')); }
  K.face([[-r(0) * wide / 2, high * 1.17, -long / 2], [r(0) * wide / 2, high * 1.17, -long / 2], [r(0) * wide * 0.4, -1.5, -long / 2], [-r(0) * wide * 0.4, -1.5, -long / 2]], shade(c, 0.9));
}
function mast(K, z, y0, y1, g) { K.round([0, z], [[y0, 0.28], [y1, 0.12]], g === 1 ? 7 : 3, hex('#6b5238')); }
export const NAMES = Object.keys(THINGS);
