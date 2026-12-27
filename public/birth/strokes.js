// Which strokes a view needs: a tree of tiles over the disc, in ln r and angle, opened as far as the eye can tell lines apart.
const U0 = Math.log(0.07), U1 = Math.log(110), ROWS = 16, COLS = 4, SLIM = 12, TRAVEL = 3, DEEP = 13;
export const MOST_TILES = 4096, LEVELS = DEEP + 1;

// Nothing is opened where there is no dust: closer to the Sun than `from`, or farther out than `to`.
export function tilesFor(cam, eye, height, apart, from = 0, to = 110, flare = 0.3) {
  const out = new Uint32Array(MOST_TILES * 4); let n = 0; const px = cam.ty * 2 / height * (height / 900) * apart, sx = Math.hypot(1, cam.tx), sy = Math.hypot(1, cam.ty);
  const visit = (level, iu, ip) => {
    const long = Math.PI / 2 / 2 ** level, du = long / SLIM, u0 = U0 + iu * ROWS * du; if (u0 > U1 || n >= MOST_TILES) return; const u1 = Math.min(U1, u0 + ROWS * du), r0 = Math.exp(u0), r1 = Math.exp(u1); if (r1 < from || r0 > to) return;
    // a ball round the tile and all that is carried out of it
    const half = (COLS / 2 + TRAVEL / 2 + 1) * long, mid = (ip + 0.5) * COLS * long; let c = [0, 0, 0], R = r1 * 1.05;
    if (half < 1.2) { const rm = (r0 + r1) / 2; c = [rm * Math.cos(mid), rm * Math.sin(mid), 0]; R = Math.hypot((r1 - r0) / 2 + rm * (1 - Math.cos(half)), r1 * Math.sin(half)) + flare * r1 * 0.35; }
    const d = [c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]], z = d[0] * cam.f[0] + d[1] * cam.f[1] + d[2] * cam.f[2], x = Math.abs(d[0] * cam.r[0] + d[1] * cam.r[1] + d[2] * cam.r[2]), y = Math.abs(d[0] * cam.u[0] + d[1] * cam.u[1] + d[2] * cam.u[2]);
    if (z < -R || x - z * cam.tx > R * sx || y - z * cam.ty > R * sy) return;
    const far = Math.hypot(...d), most = du * r1 / (Math.max(far - R, far * 0.02, 1e-6) * px), least = du * r0 * 0.22 / ((far + R) * px);
    if (most > 0.72 && least < 2 && n < MOST_TILES) out.set([level, iu, ip, 0], n++ * 4);
    if (most / 2 > 0.72 && level < DEEP) for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) visit(level + 1, iu * 2 + a, ip * 2 + b);
  };
  for (let i = 0; i < 4; i++) visit(0, i, 0); return { tiles: out, n };
}
// How old the strokes of each level and octave of radius are at a date. The date alone decides it.
export function clocksFor(years) {
  const a = new Float32Array(LEVELS * 12 * 4);
  for (let l = 0; l < LEVELS; l++) for (let k = 0; k < 12; k++) { const life = TRAVEL / (4 * 2 ** l) * 2 ** (1.5 * (k - 3.5)), x = years / life, w = Math.floor(x); a.set([x - w, w % 65536, life, 0], (l * 12 + k) * 4); }
  return a;
}
