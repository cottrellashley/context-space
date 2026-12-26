// One star, crossing. Everything drawn follows from three things: how far along the way we are (p), the time, and what the mind is holding.
import { makeDeep } from "./deep.js";
import { DROPPED, THOUGHTS, WORDS } from "./words.js";

const LENGTH = 10, HOLD = 7.45, TAU = Math.PI * 2;
const $ = (q) => document.querySelector(q);
const root = document.documentElement, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a + (b - a) * k;
const ss = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const band = (a, b, c, d, x) => ss(a, b, x) * (1 - ss(c, d, x));
const wrap = (x) => ((x % LENGTH) + LENGTH) % LENGTH;
const dice = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const INKS = {
  board: { ink: [236, 234, 222], paper: [30, 39, 37], warm: [255, 138, 74], mind: [176, 160, 246], cool: [168, 205, 255], pale: [246, 238, 220] },
  paper: { ink: [14, 14, 16], paper: [253, 253, 251], warm: [214, 78, 20], mind: [61, 39, 150], cool: [28, 84, 168], pale: [90, 74, 50] },
};
let inks = INKS.board;
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const blend = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];

const deepCanvas = $("#deep"), inkCanvas = $("#ink"), hand = $("#hand"), c = inkCanvas.getContext("2d");
let deep = null; try { deep = makeDeep(deepCanvas); } catch (e) { console.error(e); }
let W = 0, H = 0, px = 1, F = 1, quality = 1;

const sky = await (await fetch(new URL("../data/sky.json", import.meta.url))).json();
const stars = sky.stars.map(([x, y, z, m, ci], i) => { const d = Math.hypot(x, y, z); return { i, x, y, z, m, ci, d, ux: x / d, uy: y / d, uz: z / d, ox: 0, oy: 0, vx: 0, vy: 0 }; });
const S = Object.fromEntries(Object.entries(sky.named).map(([n, i]) => [n, stars[i]]));
const ORION = Object.values(S), STAR = S.betelgeuse, AWAY = STAR.d;
const HUNTER = [["betelgeuse", "meissa"], ["meissa", "bellatrix"], ["betelgeuse", "bellatrix"], ["betelgeuse", "alnitak"], ["alnitak", "alnilam"], ["alnilam", "mintaka"], ["mintaka", "bellatrix"],
  ["alnitak", "saiph"], ["saiph", "rigel"], ["rigel", "mintaka"], ["betelgeuse", "mu"], ["mu", "xi"], ["xi", "nu"], ["xi", "chi2"], ["nu", "chi1"], ["bellatrix", "pi3"],
  ["pi1", "pi2"], ["pi2", "pi3"], ["pi3", "pi4"], ["pi4", "pi5"], ["pi5", "pi6"], ["alnilam", "sword"], ["sword", "hatysa"]].map(([a, b]) => [S[a], S[b]]);
const BROTHERS = [S.alnitak, S.alnilam, S.mintaka];
const DISTANCES = ["rigel", "bellatrix", "alnilam", "alnitak", "saiph", "mintaka", "hatysa", "meissa"];

/* ---------- where we are, and what is held ---------- */
let p = 0, goal = 0, playing = false, now = 0, last = 0;
let shut = false, lids = 0, vlids = 0, forgot = 0, moved = false, told = 0;
const thoughts = THOUGHTS.map((t) => ({ ...t, hold: 0, glow: 0, X: 0, Y: 0 }));
const held = Object.fromEntries(thoughts.map((t) => [t.id, t]));
const mindful = { x: 0, y: 0 };
let latest = null, dragging = null;

function touchThought(t) { t.hold = 1; latest = t; told = 0; for (const o of thoughts) if (o !== t) o.hold = Math.min(o.hold, 0.12); } // there is only so much attention
function setShut(v) { shut = v; if (!v && moved) { told = 5; moved = false; } if (v) told = 0; }

/* ---------- the camera ---------- */
const NEAR = 1.6; // light years from the star at the start
const cam = { x: 0, y: 0, z: 0, rx: 1, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1 };
function place(q) {
  let tx = 0, ty = 0, tz = AWAY, d = AWAY, yaw = 0, pitch = 0, roll = 0;
  if (q < 2.4) { const s = ss(0, 2.4, q), k = 5.2; d = NEAR + (AWAY - NEAR) * (Math.exp(k * s) - 1) / (Math.exp(k) - 1); }
  else if (q > 8) {
    const out = ss(8.12, 8.75, q), home = ss(9.2, 10, q), far = W < 700 ? 2300 * F / (0.58 * H) : Math.max(2300 * F / (0.8 * W), 1050 * F / (0.52 * H));
    if (W < 700) roll = Math.PI / 2 * out * (1 - ss(9.15, 9.75, q)); // on a phone the long way is up
    d = Math.exp(mix(mix(Math.log(AWAY), Math.log(far), out), Math.log(NEAR), home));
    yaw = 1.36 * out * (1 - ss(9.15, 9.75, q)) + (still ? 0 : 0.05 * Math.sin(now * 0.22) * out * (1 - home)); pitch = 0.2 * out * (1 - ss(9.15, 9.75, q));
    const m = out * (1 - ss(9.1, 9.5, q)); tx = 110 * m; ty = -170 * m; tz = mix(AWAY, W < 700 ? 1000 : 1080, m);
  }
  cam.rc = Math.cos(roll); cam.rs = Math.sin(roll);
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  cam.fx = -sy * cp; cam.fy = -sp; cam.fz = cy * cp; cam.rx = cy; cam.rz = sy;
  cam.ux = -sy * sp; cam.uy = cp; cam.uz = cy * sp;
  cam.x = tx - d * cam.fx; cam.y = ty - d * cam.fy; cam.z = tz - d * cam.fz; cam.d = d;
}
const P = { x: 0, y: 0, w: 0, d: 0 };
function project(x, y, z) {
  const dx = x - cam.x, dy = y - cam.y, dz = z - cam.z, w = dx * cam.fx + dy * cam.fy + dz * cam.fz;
  P.w = w; P.d = Math.hypot(dx, dy, dz);
  if (w <= 0.01) return false;
  const X = (dx * cam.rx + dz * cam.rz) / w * F, Y = -(dx * cam.ux + dy * cam.uy + dz * cam.uz) / w * F;
  P.x = cam.rc * X + cam.rs * Y; P.y = cam.rc * Y - cam.rs * X;
  return true;
}

/* ---------- marks ---------- */
const dot = (x, y, r, col, a) => { c.fillStyle = rgba(col, a); if (r < 0.9) c.fillRect(x - r, y - r, 2 * r, 2 * r); else { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } };
const stroke = (col, a, w) => { c.strokeStyle = rgba(col, a); c.lineWidth = w; };
const seg = (x1, y1, x2, y2) => { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); };
const partline = (a, b, k) => { if (k > 0.01) seg(a.X, a.Y, mix(a.X, b.X, k), mix(a.Y, b.Y, k)); };
const sizeOf = (m) => clamp(4.3 * Math.pow(10, -0.165 * m), 0.4, 9);
const tintOf = (s) => (s.ci > 0.9 ? blend(inks.pale, inks.warm, clamp((s.ci - 0.7) / 0.6)) : s.ci < 0.1 ? inks.cool : blend(inks.cool, inks.pale, clamp((s.ci - 0.1) / 0.5)));

function rays(x, y, r, col, a, seed) { // the points a star has once an eye has had it
  c.strokeStyle = rgba(col, a); const n = 11, turn = still ? 0 : Math.sin(now * 0.9 + seed) * 0.05;
  for (let i = 0; i < n; i++) {
    const k = (i / n) * TAU + Math.sin(seed * 7 + i * 5.1) * 0.22 + turn, long = r * (1.9 + 2.3 * Math.abs(Math.sin(seed * 3 + i * 2.4 + now * (still ? 0 : 0.35))));
    c.lineWidth = Math.max(0.7, r * 0.17); seg(x + Math.cos(k) * r * 1.25, y + Math.sin(k) * r * 1.25, x + Math.cos(k) * long, y + Math.sin(k) * long);
  }
}

function lidPath(open) {
  const hw = W * 0.72, up = open * H * 1.05, down = open * H * 0.9;
  const curve = (h, dir) => { for (let i = 0; i <= 40; i++) { const u = -1 + i / 20, x = cx + u * hw * 1.4 * dir, k = 1 - Math.pow(Math.abs(u), 2.2); c.lineTo(x, cy + H * 0.05 + h * k); } };
  c.beginPath(); curve(-up, 1); curve(down, -1); c.closePath();
}

/* ---------- the parts of the way ---------- */
let cx = 0, cy = 0;

function drawSky(q, mind, lookOnly) {
  const flat = q > 8, apart = ss(8.5, 9.0, q), final = ss(9.2, 9.8, q);
  const fade = mind ? 1 : 1 - ss(3.95, 4.25, q), turn = mind ? 1 : 1 - 2 * ss(3.75, 4.3, q), size = mix(1, 0.8, ss(3.75, 4.3, q) * (mind ? 0 : 1)), colour = mind * (1 - ss(9.5, 9.95, q));
  const openness = mind ? 1 : 1 - lids, memory = mind && q < 8.4 ? forgot * (1 - ss(8, 8.4, q)) : 0;
  for (let i = stars.length - 1; i >= 0; i--) {
    const s = stars[i]; let sx = s.x, sy = s.y, sz = s.z;
    if (flat && apart < 1) { const d = mix(AWAY, Math.min(s.d, 5200), apart); sx = s.ux * d; sy = s.uy * d; sz = s.uz * d; }
    s.seen = false;
    if (!project(sx, sy, sz)) continue;
    let X = P.x * turn * size, Y = P.y * turn * size;
    if (Math.abs(X) > W || Math.abs(Y) > H) { if (!mind || !s.named) continue; }
    let m = s.m;
    if (q < 2.4 || final > 0) { const there = s.m + 5 * Math.log10(P.d / s.d); m = q < 2.4 ? there : mix(s.m, there, final); }
    if (mind && q < 8.6 && m > 4.9 && !s.named) m += 0.6;
    X += cx + s.ox; Y += cy + s.oy; s.X = X; s.Y = Y; s.seen = true;
    if (lookOnly) continue;
    if (s === STAR && (q < 2.4 || q > 9.4) && cam.discR > 5) continue;
    if (m > 6.4) continue;
    let a = clamp((6.6 - m) / 2.2, 0.12, 1) * fade * openness;
    if (mind && !s.named) a *= 1 - memory * 0.97;
    if (mind && s.named) a *= 1 - memory * clamp((m - 1.8) / 3, 0, 0.75);
    if (mind) a *= arrived(q, s); if (mind && !s.named) a *= 1 - 0.5 * band(8.5, 8.9, 9.2, 9.5, q);
    if (a < 0.02) continue;
    const hero = s === STAR && mind ? mix(2.3, 1, ss(8.1, 8.6, q)) : mind && s.named && q < 8.2 ? 1.25 : 1;
    const r = sizeOf(m) * hero, col = colour > 0 ? blend(inks.ink, tintOf(s), colour) : inks.ink, dimmed = s === STAR ? 1 : 1 - 0.55 * held.ember.glow * mind;
    dot(X, Y, r * (1 + 0.35 * memory), col, a * dimmed * (1 - 0.35 * memory));
    if (mind && m < 2.4 && q < 9.2) rays(X, Y, r, col, a * dimmed * 0.85 * (1 - ss(8.1, 8.5, q)), s.i + 1);
  }
}
ORION.forEach((s) => { s.named = true; });
const arrived = (q, s) => (s === STAR ? ss(6.3, 6.5, q) : q >= 7 ? 1 : ss(6.25 + (s.i % 17) * 0.022, 6.5 + (s.i % 17) * 0.026, q));

function drawThread(q) { // the light itself, a thread from the star to us
  const a = band(0.12, 0.4, 3.7, 3.95, q) * (1 - lids * ss(2.3, 2.5, q)); if (a <= 0) return;
  const near = 1, t = still ? 0 : now * 5, drop = H * 0.66;
  let px0 = null, py0 = null;
  for (let i = 0; i <= 240; i++) {
    const w = Math.pow(i / 240, 1.6), depth = near / Math.max(w, 1e-3), amp = W * 0.055 * w * Math.sqrt(w);
    const X = cx + Math.sin(depth * 5.2 + t) * amp * 1.4 + W * 0.36 * w * w, Y = cy + drop * w + Math.cos(depth * 5.2 + t) * amp * 0.5;
    if (px0 !== null && depth < 40) { stroke(inks.ink, a * clamp(0.25 + w), 0.6 + 2.6 * w); seg(px0, py0, X, Y); }
    px0 = X; py0 = Y;
  }
}

const HITS = ["betelgeuse", "rigel", "bellatrix", "alnilam", "alnitak", "saiph", "mintaka", "hatysa", "meissa", "pi3"].map((n) => S[n]);
function eyeAndCells(q) {
  const small = Math.min(W, H), diag = Math.hypot(W, H);
  const pupil = Math.exp(mix(Math.log(diag * 1.15), Math.log(small * 0.17), ss(2.95, 3.85, q))) * mix(1, 0.5, ss(3.9, 4.5, q));
  const eye = q > 2.95 && q < 4.7 ? 1 : 0;
  const zoom = Math.exp(mix(Math.log(15), Math.log(small * 0.8), ss(4.45, 4.95, q))) * mix(1, 0.02, ss(5.1, 5.5, q) ** 1.5);
  const cells = band(4.2, 4.42, 5.2, 5.42, q), grow = zoom / 15;
  const hits = cells > 0 ? HITS.map((s) => [-s.x / s.z * F * 0.8 * grow, s.y / s.z * F * 0.8 * grow, (s === STAR ? 1.1 : clamp(1.15 - s.m * 0.22)) * (1 - lids) * (1 - 0.8 * ss(5.0, 5.3, q)) * (still ? 1 : 0.88 + 0.12 * Math.sin(now * 9 + s.i * 3))]) : [];
  return { pupil, eye, zoom, cells, hits };
}

function drawBeams(q, e) { // from the opening to where each star lands
  const a = band(3.95, 4.25, 4.45, 4.6, q) * (1 - lids); if (a <= 0) return;
  const g = ss(3.95, 4.35, q);
  for (const s of HITS) {
    const X = cx - s.x / s.z * F * 0.8 * g, Y = cy + s.y / s.z * F * 0.8 * g; c.fillStyle = rgba(inks.ink, a * 0.018); 
    const k = Math.atan2(Y - cy, X - cx) + Math.PI / 2, dx = Math.cos(k) * e.pupil, dy = Math.sin(k) * e.pupil;
    if (s !== STAR) { c.beginPath(); c.moveTo(cx - dx, cy - dy); c.lineTo(X, Y); c.lineTo(cx + dx, cy + dy); c.fill(); }
    stroke(inks.ink, a * (s === STAR ? 0.8 : 0.34), 0.8); for (let i = -2; i <= 2; i++) seg(cx + dx * i / 2, cy + dy * i / 2, X, Y);
    dot(X, Y, sizeOf(s.m) * 1.1, inks.ink, a);
  }
}

// retinal: a ring and a tail. The tail is bent at one bond until light arrives.
const TAIL = (() => {
  const pts = []; let x = 0, y = 0, dir = 0; const bend = 6;
  for (let i = 0; i < 10; i++) { pts.push([x, y]); dir = i % 2 ? Math.PI / 6 : -Math.PI / 6; x += Math.cos(dir); y += Math.sin(dir); }
  return { pts, bend };
})();
function drawMolecule(q) {
  const a = band(4.82, 4.94, 5.22, 5.36, q); if (a <= 0) return;
  const struck = ss(5.0, 5.05, q) * (1 - lids > 0.5 ? 1 : 0), small = Math.min(W, H), u = small * 0.052 * mix(0.75, 1, ss(4.72, 4.95, q)) * mix(1, 0.15, ss(5.14, 5.36, q)), wag = still ? 0 : Math.sin(now * 3) * 0.05 + (struck > 0 && struck < 1 ? 0.3 : 0);
  drawMolecule.k = mix(drawMolecule.k ?? 0, struck, still ? 1 : 0.35);
  const phi = (1 - drawMolecule.k) * Math.PI + wag, { pts, bend } = TAIL, b0 = pts[bend - 1], b1 = pts[bend], L = Math.hypot(b1[0] - b0[0], b1[1] - b0[1]), ax = (b1[0] - b0[0]) / L, ay = (b1[1] - b0[1]) / L;
  const at = pts.map(([x, y], i) => { if (i > bend) { const rx = x - b1[0], ry = y - b1[1], al = rx * ax + ry * ay, off = (-rx * ay + ry * ax) * Math.cos(phi); x = b1[0] + ax * al - ay * off; y = b1[1] + ay * al + ax * off; } return [cx + (x - 3.0) * u, cy + (y + 0.25) * u]; });
  const ring = []; for (let i = 0; i < 6; i++) { const k = (i / 6) * TAU + Math.PI / 6; ring.push([at[0][0] - u * 0.87 + Math.cos(k) * u, at[0][1] + u * 0.5 + Math.sin(k) * u * 0.98]); }
  stroke(inks.ink, a, Math.max(1.4, u * 0.11)); c.lineCap = "round";
  ring.forEach((r, i) => { const n = ring[(i + 1) % 6]; seg(...r, ...n); });
  at.forEach((r, i) => { if (i) { const o = at[i - 1]; seg(...o, ...r); if (i % 2 === 0) { const dx = r[0] - o[0], dy = r[1] - o[1], l = Math.hypot(dx, dy) || 1, nx = -dy / l * u * 0.2, ny = dx / l * u * 0.2; seg(o[0] + nx + dx * 0.14, o[1] + ny + dy * 0.14, r[0] + nx - dx * 0.14, r[1] + ny - dy * 0.14); } } });
  for (const [x, y] of [...ring, ...at]) { dot(x, y, u * 0.2, inks.paper, a); stroke(inks.ink, a, 1.3); c.beginPath(); c.arc(x, y, u * 0.2, 0, TAU); c.stroke(); }
  const fly = ss(4.86, 5.0, q); // the last of the light
  if (lids < 0.5 && fly < 1) { stroke(inks.ink, a, 2.6); c.beginPath(); const bx = at[bend][0], by = at[bend][1], reach = small * 0.42 * (1 - fly); for (let i = 0; i <= 60; i++) { const s = i / 60, X = bx + (reach + (s - 0.5) * 130) * 0.5, Y = by - (reach + (s - 0.5) * 130) * 0.87, o = Math.sin(s * 34 - now * 14) * 17 * Math.sin(s * Math.PI); const xx = X + o * 0.87, yy = Y + o * 0.5; i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); }
  if (struck > 0.01) { const g = ss(5.0, 5.18, q); stroke(inks.ink, a * (1 - g), 1.4); for (let i = 0; i < 16; i++) { const k = i / 16 * TAU, r0 = u * (0.8 + g * 4); seg(at[bend][0] + Math.cos(k) * r0, at[bend][1] + Math.sin(k) * r0, at[bend][0] + Math.cos(k) * r0 * 1.35, at[bend][1] + Math.sin(k) * r0 * 1.35); } }
}

const rnd = dice(7);
const FIBRES = Array.from({ length: 190 }, (_, i) => ({ k: (i + rnd() * 0.8) / 190 * TAU, twist: (rnd() - 0.5) * 0.5, rate: 0.25 + rnd() ** 2 * 1.2, off: rnd() * 40, wob: rnd() * 9 }));
function drawNerve(q) { // everything is a click, going the same way
  const a = band(5.2, 5.5, 6.3, 6.75, q); if (a <= 0) return;
  const open = ss(6.0, 6.7, q), hub = Math.hypot(W, H) * 0.62 * open ** 1.4, k = Math.min(W, H) * 0.42, far = Math.hypot(W, H) * 0.62, n = W < 600 ? 110 : 190;
  const along = (f, d, r) => f.k + f.twist * Math.sin(d * 0.8 + f.wob) * 0.45 + 0.16 * d + (q - 5.2) * 0.5;
  c.lineCap = "butt";
  for (let i = 0; i < n; i++) {
    const f = FIBRES[Math.floor(i * 190 / n)]; let started = false; c.beginPath();
    for (let j = 0; j <= 22; j++) { const d = 9 * Math.pow(1 - j / 22, 2.2) + 0.3, r = k / d; if (r < hub) continue; const g = along(f, d), X = cx + Math.cos(g) * r, Y = cy + Math.sin(g) * r; started ? c.lineTo(X, Y) : c.moveTo(X, Y); started = true; if (r > far) break; }
    stroke(blend(inks.ink, inks.mind, open), a * 0.24, 0.8); c.stroke();
    const rate = f.rate * mix(1, 0.22, lids), gap = 1.5 / rate, run = now * (still ? 0 : 1.5) + (q - 5) * 6;
    for (let m = Math.ceil((run + 0.3 - 9 + f.off) / gap - 1); m < (run + f.off) / gap + 9 / gap; m++) {
      const d = m * gap - run - f.off + Math.sin(m * 12.9 + f.wob) * gap * 0.3; if (d < 0.32 || d > 9) continue;
      const r = k / d; if (r < hub || r > far) continue; const g = along(f, d), X = cx + Math.cos(g) * r, Y = cy + Math.sin(g) * r, l = clamp(5.5 / d, 0.8, 9), ex = -Math.sin(g) * l, ey = Math.cos(g) * l;
      stroke(inks.ink, a * clamp(0.35 + 1.2 / d), clamp(2.4 / d, 0.9, 3)); seg(X - ex, Y - ey, X + ex, Y + ey);
    }
  }
}

/* the mind: what comes in at the edge flows to whatever is being attended to */
const rim = (k) => [cx + (k.cos > 0 ? W - cx : cx) * 1.03 * k.cos, cy + H * 0.6 * k.sin];
const FEED = Array.from({ length: 72 }, (_, i) => { const a = (i + rnd() * 0.7) / 72 * TAU; return { cos: Math.cos(a), sin: Math.sin(a), a, swirl: 0.35 + rnd() * 0.3, off: rnd(), rate: 0.6 + rnd() }; });
const MOTES = Array.from({ length: 420 }, (_, i) => ({ f: FEED[Math.floor(rnd() * 72)], off: rnd(), pace: 0.07 + rnd() * 0.06, pick: rnd(), side: rnd(), live: true, was: 1 }));
const curveAt = (f, tx, ty, s) => { const [x0, y0] = rim(f), dx = tx - x0, dy = ty - y0, mx = x0 + dx * 0.45 - dy * f.swirl, my = y0 + dy * 0.45 + dx * f.swirl, u = 1 - s; return [u * u * x0 + 2 * u * s * mx + s * s * tx, u * u * y0 + 2 * u * s * my + s * s * ty]; };
const WEIGHTED = ORION.flatMap((s) => Array(Math.max(1, Math.round(9 - s.m * 2))).fill(s));

function drawFeed(q) {
  const a = band(6.2, 6.8, 8.0, 8.35, q); if (a <= 0) return;
  const tx = cx + mindful.x, ty = cy + mindful.y;
  for (const f of FEED) {
    stroke(inks.mind, a * 0.30, 0.8); c.beginPath(); for (let j = 0; j <= 20; j++) { const [X, Y] = curveAt(f, tx, ty, j / 20 * 0.93); j ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke();
    for (let m = 0; m < 3; m++) { // clicks, arriving through the edge
      const s = ((now * (still ? 0 : 0.055) * f.rate + f.off + m / 3) % 1) * 0.34; if (lids > 0.5 && (m || f.off > 0.12)) continue;
      const [X, Y] = curveAt(f, tx, ty, s), [X2, Y2] = curveAt(f, tx, ty, s + 0.01), l = Math.hypot(X2 - X, Y2 - Y) || 1, h = 4.5 * (1 - s * 2.4), ex = -(Y2 - Y) / l * h, ey = (X2 - X) / l * h;
      stroke(inks.ink, a * (1 - s / 0.34) * 0.9, 1.5); seg(X - ex, Y - ey, X + ex, Y + ey);
    }
  }
  const lining = held.hunter.glow > 0.4 ? HUNTER : null, hull = held.canoe.glow > 0.4;
  for (const m of MOTES) { // and what the mind makes of them
    const s = still ? m.off : (now * m.pace + m.off) % 1; if (s < m.was) m.live = lids < 0.5; m.was = s; if (!m.live) continue;
    let t = WEIGHTED[Math.floor(m.pick * WEIGHTED.length)], X1 = t.X, Y1 = t.Y;
    if (lining && m.side > 0.5) { const [u, v] = lining[Math.floor(m.pick * lining.length)]; X1 = mix(u.X, v.X, m.off); Y1 = mix(u.Y, v.Y, m.off); }
    else if (hull && m.side > 0.5) [X1, Y1] = hullAt(m.pick, m.off > 0.5 ? 1 : -1);
    const e = Math.pow(s, 0.8), [X, Y] = curveAt(m.f, X1, Y1, e), col = blend(inks.ink, tintOf(t), ss(0.3, 0.75, s));
    dot(X, Y, mix(1.5, 0.85, s), col, a * Math.sin(Math.PI * clamp(s * 1.02)) * 0.95);
  }
}

function hullAt(s, side) { const A = S.betelgeuse, B = S.rigel, dx = B.X - A.X, dy = B.Y - A.Y, w = 0.155 * Math.sin(Math.PI * s) * (side > 0 ? 1.15 : 0.85) * side, over = 1.06, k = 0.5 + (s - 0.5) * over; return [A.X + dx * k - dy * w, A.Y + dy * k + dx * w]; }

function drawFigures(q, mind) {
  if (!mind) return;
  const stay = q > 8 ? 1 - ss(9.1, 9.35, q) : 1, h = q > 8 ? Math.max(held.hunter.glow, ss(8.02, 8.3, q)) * stay : held.hunter.glow, k = held.canoe.glow * (q > 8 ? 1 - ss(8, 8.2, q) : 1);
  c.lineCap = "round";
  if (h > 0.01) HUNTER.forEach(([a, b], i) => { if (!a.seen || !b.seen) return; stroke(blend(inks.mind, inks.ink, 0.35), 0.95 * Math.min(1, h * 1.6), 1.6); partline(a, b, clamp(h * 1.9 - i * 0.035)); });
  if (k > 0.01) {
    const col = blend(inks.mind, inks.ink, 0.35); stroke(col, k, 1.8);
    for (const side of [-1, 1]) { c.beginPath(); for (let i = 0; i <= 44 * clamp(k * 1.7); i++) { const [X, Y] = hullAt(i / 44, side); i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); }
    stroke(col, k * 0.6, 0.9); for (let i = 5; i < 40 * clamp(k * 1.4); i += 1) { const [X, Y] = hullAt(i / 44, 1), [x, y] = hullAt(i / 44, -1), l = 0.13 + 0.07 * Math.sin(i * 2.1); seg(X, Y, mix(X, x, l), mix(Y, y, l)); seg(x, y, mix(x, X, l * 0.8), mix(y, Y, l * 0.8)); }
    BROTHERS.forEach((s) => { stroke(col, k, 1.5); const r = 6.5; c.beginPath(); c.arc(s.X, s.Y, r + 3, 0, TAU * clamp(k * 1.4)); c.stroke(); });
    const f = S.sword, a = S.alnitak, L = Math.hypot(S.rigel.X - S.betelgeuse.X, S.rigel.Y - S.betelgeuse.Y) * 0.05; stroke(col, k, 1.1); c.beginPath(); c.moveTo(a.X, a.Y); c.quadraticCurveTo(mix(a.X, f.X, 0.3) - L * 1.6, mix(a.Y, f.Y, 0.6), f.X, f.Y - L * 0.4); c.stroke();
    stroke(col, k, 1.6); c.beginPath(); c.moveTo(f.X - L * 1.3, f.Y); c.quadraticCurveTo(f.X, f.Y - L, f.X + L * 1.2, f.Y + L * 0.5); c.moveTo(f.X - L * 1.3, f.Y); c.quadraticCurveTo(f.X, f.Y + L, f.X + L * 1.2, f.Y - L * 0.5); c.stroke();
  }
}

/* small drawings of the thoughts */
const ICONS = {
  ember(a, t) { const g = t.glow, col = inks.warm; c.beginPath(); for (let i = 0; i <= 26; i++) { const k = i / 26 * TAU, r = 17 + 3.4 * Math.sin(k * 3 + 1) + 2 * Math.sin(k * 5); i ? c.lineTo(Math.cos(k) * r * 1.15, Math.sin(k) * r * 0.86) : c.moveTo(Math.cos(k) * r * 1.15, Math.sin(k) * r * 0.86); } c.closePath(); c.fillStyle = rgba(blend(inks.paper, col, 0.35 + 0.4 * g), a); c.fill(); stroke(inks.ink, a, 1.3); c.stroke(); c.save(); c.clip(); for (let i = -9; i < 10; i++) { stroke(blend(inks.ink, col, 0.35), a * 0.8, 0.7 + 0.9 * (0.5 + 0.5 * Math.sin(i * 1.7 + now * (still ? 0 : 0.8)))); c.beginPath(); for (let j = -11; j <= 11; j++) { const X = j * 2, Y = i * 3.4 + 3 * Math.sin(j * 0.35 + i) ; j > -11 ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.stroke(); } c.restore(); },
  hunter(a) { stroke(inks.ink, a, 1.5); const s = [[-9, -14], [8, -12], [-4, 1], [0, 0], [4, -1], [-8, 17], [10, 15], [-1, -20], [-17, -22], [-13, -29], [19, -12], [20, -20], [18, -4]]; for (const [i, j] of [[0, 1], [0, 2], [2, 3], [3, 4], [4, 1], [2, 5], [4, 6], [5, 6], [0, 7], [7, 1], [0, 8], [8, 9], [1, 10], [11, 10], [10, 12]]) seg(...s[i], ...s[j]); for (const [x, y] of s) dot(x, y, 2, inks.ink, a); },
  canoe(a) { stroke(inks.ink, a, 1.5); const bob = still ? 0 : Math.sin(now * 1.1) * 1.2; c.save(); c.translate(0, bob); c.beginPath(); c.moveTo(-27, -5); c.quadraticCurveTo(0, 22, 27, -5); c.quadraticCurveTo(0, 7, -27, -5); c.fillStyle = rgba(inks.paper, a); c.fill(); c.stroke(); stroke(inks.ink, a * 0.8, 0.9); for (let i = -17; i < 18; i += 3) seg(i, 4.5 - i * i * 0.012, i - 2, 8 - i * i * 0.017); for (const x of [-10, 0, 10]) { stroke(inks.ink, a, 1.4); c.beginPath(); c.arc(x, -13, 3.6, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(x - 4.5, 0); c.quadraticCurveTo(x, -13, x + 4.5, 0); c.stroke(); } c.restore(); stroke(inks.ink, a * 0.6, 0.9); for (const y of [14, 18]) { c.beginPath(); for (let x = -24; x <= 24; x += 2) { const Y = y + 1.5 * Math.sin(x * 0.5 + y + now * (still ? 0 : 1.6)); x > -24 ? c.lineTo(x, Y) : c.moveTo(x, Y); } c.stroke(); } },
  far(a) { stroke(inks.ink, a, 1.3); c.beginPath(); c.ellipse(0, 15, 15, 4.5, 0, 0, TAU); c.stroke(); const k = still ? 0.4 : now * 0.7; seg(-15, 15, 0, -22); seg(15, 15, 0, -22); dot(0, -22, 3, inks.warm, a); dot(Math.cos(k) * 15, 15 + Math.sin(k) * 4.5, 3, inks.ink, a); c.setLineDash([2, 3]); seg(0, -17, 0, 14); c.setLineDash([]); },
};
function drawThoughts(q) {
  const a = band(6.75, 7.05, 7.9, 8.1, q);
  for (const t of thoughts) {
    if (a > 0) { // the thread by which a thought hangs on what called it up
      const e = t.glow, ex = cx + t.X, ey = cy + t.Y, dx = STAR.ox - t.X, dy = STAR.oy - t.Y;
      if (e > 0.03) { stroke(inks.mind, a * e * 0.9, 1.4); c.beginPath(); c.moveTo(ex + dx * 0.16, ey + dy * 0.16); c.quadraticCurveTo(ex + dx * 0.5 - dy * 0.12, ey + dy * 0.5 + dx * 0.12, ex + dx * 0.95, ey + dy * 0.95); c.stroke(); }
      c.save(); c.translate(ex, ey); const z = (W < 600 ? 0.92 : 1.2) * (1 + 0.22 * e); c.scale(z, z); ICONS[t.id](a * (0.62 + 0.38 * e), t); c.restore();
    }
    t.el.style.transform = `translate(${cx + t.X}px,${cy + t.Y}px)`; t.el.style.opacity = a; t.el.style.pointerEvents = a > 0.5 ? "auto" : "none"; t.el.tabIndex = a > 0.5 ? 0 : -1; t.el.ariaHidden = a > 0.5 ? "false" : "true";
  }
}

function drawMeasure(q) { // the triangle, and the distances it gives
  const a = band(8.12, 8.4, 9.2, 9.45, q); if (a <= 0) return;
  const lines = ss(8.4, 8.7, q); if (!project(0, 0, 0)) return;
  const EX = cx + P.x, EY = cy + P.y, r = 13;
  stroke(inks.ink, a, 1.2); c.beginPath(); c.ellipse(EX, EY, r * 0.55, r, 0, 0, TAU); c.stroke();
  const k = still ? 1 : now * 0.8; dot(EX, EY, 2.6, inks.pale, a); dot(EX + Math.cos(k) * r * 0.55, EY + Math.sin(k) * r, 3, inks.cool, a);
  for (const n of DISTANCES) { const s = S[n]; if (s.seen) { stroke(inks.ink, a * 0.26, 0.8); seg(EX, EY, mix(EX, s.X, lines), mix(EY, s.Y, lines)); } }
  if (STAR.seen) { stroke(inks.warm, a, 1.3); for (const d of [-1, 1]) seg(EX, EY + d * r, mix(EX, STAR.X, lines), mix(EY + d * r, STAR.Y, lines)); }
  const t = band(8.75, 8.95, 9.15, 9.3, q); if (t <= 0) return;
  c.font = `400 ${W < 600 ? 13 : 15}px "TS Caps", "TS Small", Georgia, serif`; c.textBaseline = "middle"; c.lineJoin = "round";
  const say = (x, y, text, align = "left", col = inks.ink) => { c.textAlign = align; c.strokeStyle = rgba(inks.paper, t); c.lineWidth = 5; c.strokeText(text, x, y); c.fillStyle = rgba(col, t); c.fillText(text, x, y); };
  const tall = W < 700, name = (n) => `${n[0].toUpperCase()}${n.slice(1)} ${Math.round(S[n].d)}`;
  if (tall) { say(EX - 20, EY, "Us", "right"); say(STAR.X - 13, STAR.Y, name("betelgeuse"), "right", inks.warm); for (const n of ["rigel", "bellatrix"]) if (S[n].seen) say(S[n].X + 12, S[n].Y, name(n)); if (S.alnilam.seen) say(S.alnilam.X - 12, S.alnilam.Y, name("alnilam"), "right"); return; }
  say(EX, EY - r - 12, "Us", "center"); say(STAR.X, STAR.Y - 34, name("betelgeuse"), "center", inks.warm);
  for (const n of ["rigel", "alnilam", "bellatrix", "saiph", "meissa"]) { const s = S[n]; if (s.seen) say(s.X, s.Y + (n === "meissa" ? -15 : 17), name(n), "center"); }
}

function drawLids(q) {
  if (lids < 0.01 || q < 2.4 || q > 3.95) return;
  const a = 1 - ss(3.6, 3.9, q), open = 1 - lids; c.save(); c.globalAlpha = a;
  c.save(); c.beginPath(); c.rect(0, 0, W, H); const inner = new Path2D();
  const hw = W * 0.72, edge = (h, u) => [cx + u * hw * 1.4, cy + H * 0.05 + h * (1 - Math.pow(Math.abs(u), 2.2)) + H * 0.02 * (1 - u * u)];
  const up = -open * H * 1.05, down = open * H * 0.9; for (let i = 0; i <= 40; i++) { const pt = edge(up, -1 + i / 20); i ? inner.lineTo(...pt) : inner.moveTo(...pt); } for (let i = 40; i >= 0; i--) inner.lineTo(...edge(down, -1 + i / 20)); inner.closePath();
  const outer = new Path2D(); outer.rect(-9, -9, W + 18, H + 18); outer.addPath(inner); c.clip(outer, "evenodd");
  c.fillStyle = rgba(inks.paper, 1); c.fillRect(0, 0, W, H);
  for (let j = 1; j < 34; j++) for (const dir of [-1, 1]) { stroke(inks.ink, 0.30 * Math.exp(-j * 0.075), 1); c.beginPath(); for (let i = 0; i <= 40; i++) { const u = -1 + i / 20, [x, y] = edge(dir < 0 ? up : down, u), o = dir * (j * 9 + j * j * 0.22) * (1 - 0.25 * u * u) + Math.sin(u * 7 + j) * 1.6; i ? c.lineTo(x, y + o) : c.moveTo(x, y + o); } c.stroke(); }
  c.restore(); stroke(inks.ink, 0.9, 1.8); c.stroke(inner);
  const L = clamp(W * 0.05, 20, 46); for (let i = 3; i < 38; i++) { const u = -1 + i / 20, [x, y] = edge(down, u); stroke(inks.ink, 0.8, 1.2); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + u * L * 0.3, y + L * 0.7, x + u * L * 1.1, y + L * (0.75 + 0.12 * Math.sin(i * 3))); c.stroke(); }
  c.restore();
}

/* ---------- one frame ---------- */
function draw() {
  const q = wrap(p), mind = q > 6.2 ? 1 : 0;
  const narrow = W < 700, shift = narrow ? 0.34 : 0.45, aside = Math.max(band(1.6, 2.4, 3.0, 3.5, q), band(6.3, 6.6, narrow ? 8.1 : 9.3, narrow ? 8.6 : 9.8, q));
  const baseY = narrow ? 0.40 : 0.46, up = band(6.3, 6.7, 8.1, 8.6, q);
  cx = W * mix(0.5, shift, aside); cy = H * mix(baseY, narrow ? 0.335 : 0.40, Math.max(up, band(1.6, 2.4, 3.0, 3.5, q)));
  F = narrow ? Math.min(W * 1.95, H * 1.0) : Math.min(W * 1.6, H * 1.12);
  place(q); const e = eyeAndCells(q);
  const R0 = Math.min(W * 0.36, H * 0.30); cam.discR = q < 2.4 || q > 9.2 ? R0 * NEAR / cam.d : 0;
  const ember = held.ember.glow * band(6.9, 7.1, 7.85, 8.05, q), colour = q > 9 ? 1 - ss(9.5, 9.97, q) : 0;
  const disc = ember > 0.02 ? [mix(4, Math.min(W, H) * 0.075, ember), 1, ember, 0.9] : [cam.discR > 3 ? cam.discR : 0, colour, ss(3, 6, cam.discR), 1];
  if (deep) deep.draw({ w: W, h: H, px: deepPx, cx, cy, t: still ? 3 : now, star: disc, eye: [e.pupil, e.eye * (1 - ss(4.2, 4.4, q)), 1 - 0.55 * lids], cells: [e.zoom, e.cells, ss(4.75, 4.95, q), 0.6 + 0.4 * lids], hits: e.hits, ink: inks.ink.map((v) => v / 255), paper: inks.paper.map((v) => v / 255), warm: inks.warm.map((v) => v / 255) });
  c.setTransform(px, 0, 0, px, 0, 0); c.clearRect(0, 0, W, H);
  if (q < 4.3 || mind) {
    c.save(); if (e.eye && !mind) { c.beginPath(); c.arc(cx, cy, e.pupil, 0, TAU); c.clip(); }
    drawThread(q); if (mind) { drawSky(q, mind, true); drawFeed(q); drawFigures(q, mind); drawMeasure(q); } drawSky(q, mind); c.restore();
  }
  drawLids(q); drawBeams(q, e); drawMolecule(q); drawNerve(q); drawThoughts(q);
  c.drawImage(hush, 0, 0, W, H);
}

function live(dt) {
  const q = wrap(p); let t = 0;
  vlids += ((shut ? 1 : 0) - lids) * 170 * dt - vlids * 22 * dt; lids = clamp(lids + vlids * dt);
  forgot += ((lids > 0.5 ? 1 : 0) - forgot) * (lids > 0.5 ? 0.55 : 5) * dt;
  for (const h of thoughts) {
    const kx = W < 700 ? h.nx * W * 0.5 + (0.5 * W - cx) : h.x * Math.min(W * 0.44, 520) + (0.02 * W), ky = W < 700 ? h.ny * H * 0.34 : h.y * H * 0.46;
    const sway = still ? 0 : 1; h.X = kx * (1 - 0.1 * h.glow) + Math.sin(now * 0.31 + h.x * 9) * 5 * sway; h.Y = ky * (1 - 0.1 * h.glow) + Math.cos(now * 0.27 + h.y * 7) * 5 * sway;
    h.hold = Math.max(0, h.hold - dt / 15); const want = h.hold > 0.25 ? 1 : h.hold > 0.12 ? h.hold * 4 : 0; h.glow += (want - h.glow) * 3.2 * dt; if (h.glow > 0.3 && (!t || h.glow > t.glow)) t = h;
  }
  if (latest && latest.hold <= 0.12) latest = null;
  const whole = t && (t.id === "hunter" || t.id === "canoe"), gx = whole ? F * 0.085 : 0, gy = whole ? F * 0.15 : 0; mindful.x += (gx - mindful.x) * 1.6 * dt; mindful.y += (gy - mindful.y) * 1.6 * dt;
  const free = lids > 0.5 && q > 6.6 && q < 8;
  for (const s of ORION) {
    let wx = 0, wy = 0, k = 90, b = 9;
    if (free) { k = 3; b = 2.4; wx = s.hx ?? 0; wy = s.hy ?? 0; if (!still) { wx += Math.sin(now * 0.6 + s.i * 2.1) * 9 * forgot; wy += Math.cos(now * 0.5 + s.i * 1.3) * 9 * forgot; } } else if (dragging !== s) { s.hx = 0; s.hy = 0; }
    if (dragging === s) { wx = s.hx * (free ? 1 : 0.16); wy = s.hy * (free ? 1 : 0.16); k = 260; b = 26; }
    s.vx += ((wx - s.ox) * k - s.vx * b) * dt; s.vy += ((wy - s.oy) * k - s.vy * b) * dt; s.ox += s.vx * dt; s.oy += s.vy * dt;
  }
  told = Math.max(0, told - dt);
}

/* ---------- words, the line and the controls ---------- */
const say = { h: $("#say h1"), p: $("#say p"), hint: $("#say .hint"), box: $("#say"), key: "" };
const put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
function speak() {
  const q = wrap(p); let w = WORDS[0]; for (const o of WORDS.slice(1)) if (q >= o.at && q < WORDS[0].at) w = o;
  let title = w.title, text = w.text, hint = w.hint || ""; const s = lids > 0.5 && q >= 2.42 && q < 8;
  if (s && w.shut) { text = w.shut; hint = w.shutHint || ""; }
  if (title === "year") { const y = Math.round(clamp(cam.d - NEAR, 0, AWAY)); title = `The year ${2026 - Math.round(AWAY) + y}`; text = text.replace("{years}", y); }
  if (w.title === "The mind") { if (told > 0) { text = DROPPED; hint = ""; } else if (latest && !s) { title = latest.name; text = latest.text; hint = latest.hint || ""; } }
  const key = w.title + (w.title === "year" ? "" : text); put(say.h, title); put(say.p, text); put(say.hint, hint); say.hint.hidden = !hint;
  if (key !== say.key) { say.key = key; say.box.classList.remove("new"); void say.box.offsetWidth; say.box.classList.add("new"); }
  $("#lid").hidden = !(q >= 2.42 && q < 8); put($("#lid"), shut ? "Open the eye" : "Close the eye"); if ($("#lid").hidden && shut) setShut(false);
  put($("#play"), playing ? "Stop here" : q > 0.15 ? "Go on" : "Go with the light");
}
const line = $("#line"), svg = $("#line svg"), PLACES = [[0, "star"], [2.5, "eye"], [5.25, "nerve"], [6.5, "mind"], [8.1, "reason"], [9.75, "star"]];
function rule() {
  const w = line.clientWidth, X = (q) => q / LENGTH * w; svg.setAttribute("viewBox", `0 0 ${w} 50`);
  svg.innerHTML = `<path d="M0 14H${X(4.98)}" stroke="var(--ink)" fill="none"/><path d="M${X(6.3)} 14H${w}" stroke="var(--mind)" fill="none" stroke-width="1.4"/><path d="M${X(4.98)} 14H${X(6.3)}" stroke="var(--ink)" stroke-dasharray="1.5 4" fill="none"/>` +
    PLACES.map(([q, n], i) => `<path d="M${X(q)} 10v8" stroke="var(--ink)"/><text x="${i === PLACES.length - 1 ? w : X(q)}" y="34" text-anchor="${i === 0 ? "start" : i === PLACES.length - 1 ? "end" : "middle"}">${n}</text>`).join("") + `<circle r="6" cy="14" fill="var(--hi)" stroke="var(--ink)"/>`;
}
const mark = () => { const q = wrap(p); svg.lastChild.setAttribute("cx", q / LENGTH * line.clientWidth); line.setAttribute("aria-valuenow", Math.round(q * 10)); };

for (const t of thoughts) { const b = document.createElement("button"); b.textContent = t.name; b.addEventListener("click", () => touchThought(t)); $("#thoughts").append(b); t.el = b; }
$("#play").addEventListener("click", () => { playing = !playing; if (playing && Math.abs(wrap(goal) - HOLD) < 0.1) goal += 0.12; });
$("#lid").addEventListener("click", () => setShut(!shut));
$("#surface").addEventListener("click", () => { root.dataset.surface = root.dataset.surface === "board" ? "paper" : "board"; try { localStorage.setItem("ts.surface.v1", root.dataset.surface); } catch (e) { /* kept for this visit only */ } surface(); });
function surface() { inks = INKS[root.dataset.surface] || INKS.board; $("meta[name=theme-color]").content = rgba(inks.paper, 1); if (W) quiet(); }
const travel = (d) => { playing = false; goal += clamp(d, -0.6, 0.6); };
addEventListener("wheel", (e) => { e.preventDefault(); travel(e.deltaY * (e.deltaMode ? 0.03 : 0.0011)); }, { passive: false });
const key = (e) => { const d = { ArrowDown: 0.1, ArrowRight: 0.1, PageDown: 0.5, ArrowUp: -0.1, ArrowLeft: -0.1, PageUp: -0.5 }[e.key]; if (d) { travel(d); e.preventDefault(); } };
hand.addEventListener("keydown", key); line.addEventListener("keydown", key);
let from = null;
hand.addEventListener("pointerdown", (e) => {
  hand.setPointerCapture(e.pointerId); const q = wrap(p); from = { y: e.clientY, x: e.clientX, v: 0 }; dragging = null;
  if (q > 6.7 && q < 7.95) { let best = 34; for (const s of ORION) { if (s.m > 3.5) continue; const d = Math.hypot(s.X - e.clientX, s.Y - e.clientY); if (d < best) { best = d; dragging = s; } } if (dragging) { from.hx = dragging.ox; from.hy = dragging.oy; dragging.hx = from.hx; dragging.hy = from.hy; } }
});
hand.addEventListener("pointermove", (e) => {
  if (!from) return;
  if (dragging) { dragging.hx = from.hx + e.clientX - from.x; dragging.hy = from.hy + e.clientY - from.y; if (lids > 0.5 && Math.hypot(dragging.hx, dragging.hy) > 25) moved = true; return; }
  const d = (from.y - e.clientY) / H * 2.1; from.y = e.clientY; from.v = d; travel(d);
});
const lift = () => { if (from && !dragging) goal += clamp(from.v * 5, -0.5, 0.5); from = null; dragging = null; };
hand.addEventListener("pointerup", lift); hand.addEventListener("pointercancel", lift);
let sliding = false; const slide = (e) => { const b = line.getBoundingClientRect(), q = clamp((e.clientX - b.left) / b.width, 0, 0.9999) * LENGTH; playing = false; goal = Math.floor(goal / LENGTH) * LENGTH + q; };
line.addEventListener("pointerdown", (e) => { sliding = true; line.setPointerCapture(e.pointerId); slide(e); }); line.addEventListener("pointermove", (e) => sliding && slide(e)); line.addEventListener("pointerup", () => { sliding = false; }); line.addEventListener("pointercancel", () => { sliding = false; });

let deepPx = 1;
const hush = document.createElement("canvas"); // the page kept clear where there are words
function quiet() {
  const w = hush.width = Math.round(W / 6), h = hush.height = Math.round(H / 6), g = hush.getContext("2d"), im = g.createImageData(w, h), big = W >= 900 && H >= 560, soft = (a, b, x) => 1 - ss(a, b, x);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = (x + 0.5) * 6, Y = (y + 0.5) * 6, u = big ? (X - 140) / 330 : (X - W * 0.4) / (W * 0.95), v = big ? (Y - H + 135) / 165 : (Y - H + 130) / 140;
    const words = soft(0.3, 1.25, Math.hypot(u * u, v * v)), foot = soft(26, 84, H - Y), name = soft(0.3, 1.4, Math.hypot((X - 90) / 150, (Y - 24) / 44)), k = 1 - (1 - words * 0.95) * (1 - foot * 0.9) * (1 - name * 0.9);
    im.data.set([...inks.paper, k * 255], (y * w + x) * 4);
  }
  g.putImageData(im, 0, 0);
}
function size() {
  W = innerWidth; H = innerHeight; px = Math.min(devicePixelRatio || 1, 2); deepPx = Math.min(px, 2) * quality;
  inkCanvas.width = Math.round(W * px); inkCanvas.height = Math.round(H * px); deep?.size(W, H, deepPx); rule(); quiet();
}
addEventListener("resize", size);

let slow = 0;
function step(dt) {
  now += dt; if (playing) { const q = wrap(goal); goal += dt * (q > 6.9 && q < 7.4 ? 0.13 : 0.16); if (q < HOLD && wrap(goal) >= HOLD) { goal = goal - wrap(goal) + HOLD; playing = false; } }
  p += (goal - p) * (1 - Math.exp(-dt * (still ? 60 : 6.5))); for (let i = 0; i < 2; i++) live(dt / 2); draw(); speak(); mark();
}
function frame(t) {
  const raw = (t - last) / 1000; last = t;
  if (raw > 0 && raw < 0.4) { slow = raw > 0.024 ? slow + 1 : Math.max(0, slow - 1); if (slow > 40 && quality > 0.5) { quality -= 0.2; slow = 0; size(); } }
  step(clamp(raw, 0.001, 0.04)); if (!window.crossing.stopped) requestAnimationFrame(frame);
}
surface(); size(); await document.fonts.ready;
const start = Number(new URLSearchParams(location.search).get("at")); if (start > 0 && start < LENGTH) p = goal = start;
// for looking at one moment: crossing.stopped = true, then crossing.show(place, seconds, { shut, thought })
window.crossing = { stopped: new URLSearchParams(location.search).has("stop"), show(q, seconds = 2, o = {}) { p = goal = q; setShut(!!o.shut); draw(); if (o.thought) touchThought(held[o.thought]); for (let i = 0; i < seconds * 30; i++) { now += 1 / 30; for (let j = 0; j < 2; j++) live(1 / 60); } draw(); speak(); mark(); }, get at() { return wrap(p); }, stars: S, get fps() { return quality; } };
requestAnimationFrame(frame);
