// What stands in Rome, made of real parts. `detail` is 1 for close by, 0.5 for some way off and 0.1 for far away.
import { STUFF as M, Shape, chance, hex, mix, shade, slope, unit, wall } from './shape.js';

const TILE = ['#b0583c', '#a64e33', '#bd6a48', '#9d4a33'].map(hex);
const PLASTER = ['#e2d3b4', '#d9c39a', '#cf9f72', '#c98663', '#e8dcc4', '#c7a07a'].map(hex);
const BRICK = ['#a85c40', '#9c5038', '#b56a4a'].map(hex);
const TRAV = hex('#d9cdb4'), WOOD = hex('#5d4330'), DARK = hex('#1d1712'), SHUT = ['#5b3a28', '#6f3b2c', '#4a5444', '#7a5a38'].map(hex);
const pick = (list, r) => list[Math.floor(r() * list.length) % list.length];
const X = [1, 0, 0];

/** A hipped roof over a rectangle, with its eaves out over the walls. */
function hip(S, x0, x1, z0, z1, y, rise, out, c, detail) {
  const [a, b, d, e] = [x0 - out, x1 + out, z0 - out, z1 + out];
  const w = b - a, l = e - d, half = Math.min(w, l) / 2, m = (a + b) / 2, k = (d + e) / 2;
  const R = w >= l ? [[a + half, y + rise, k], [b - half, y + rise, k]] : [[m, y + rise, d + half], [m, y + rise, e - half]];
  const [p, q] = R;
  const P = [[a, y, e], [b, y, e], [b, y, d], [a, y, d]];
  if (w >= l) { slope(S, P[0], P[1], q, p, c, detail); slope(S, P[1], P[2], q, q, c, detail); slope(S, P[2], P[3], p, q, c, detail); slope(S, P[3], P[0], p, p, c, detail); }
  else { slope(S, P[0], P[1], q, q, c, detail); slope(S, P[1], P[2], p, q, c, detail); slope(S, P[2], P[3], p, p, c, detail); slope(S, P[3], P[0], q, p, c, detail); }
  if (detail >= 1) {
    for (const [i, j] of [[p, q], [P[0], w >= l ? p : q], [P[1], q], [P[2], w >= l ? q : p], [P[3], p]]) if (Math.hypot(...i.map((v, n) => v - j[n])) > 0.5) S.tube([[[i[0], i[1] + 0.08, i[2]], 0.17], [[j[0], j[1] + 0.08, j[2]], 0.17]], 5, shade(c, 0.92), M.tile);
    S.face([[a, y - 0.02, d], [b, y - 0.02, d], [b, y - 0.02, e], [a, y - 0.02, e]], shade(WOOD, 1.1), M.wood);
    S.box([a + 0.15, y - 0.22, d + 0.15], [b - 0.15, y - 0.02, e - 0.15], shade(WOOD, 1.2), M.wood, 'ud');
  } else S.face([[a, y, d], [b, y, d], [b, y, e], [a, y, e]], shade(WOOD, 1.1), M.wood);
}

/** A rented block of several storeys, with shops in the street and rows of windows above. */
export function insula(seed, detail, { wide = 21, deep = 16, floors = 4 } = {}) {
  const S = new Shape(), r = chance(seed);
  const low = 4.3, up = 3.25, high = low + (floors - 1) * up + 0.35;
  const body = r() < 0.45 ? [pick(BRICK, r), M.brick] : [pick(PLASTER, r), M.plaster], foot = r() < 0.5 ? [pick(BRICK, r), M.brick] : [shade(body[0], 0.82), body[1]];
  const tile = pick(TILE, r), shut = pick(SHUT, r), [w, d] = [wide / 2, deep / 2];
  const sides = [[[-w, d], X, wide, 1], [[w, d], [0, 0, -1], deep, 0.7], [[w, -d], [-1, 0, 0], wide, 0.4], [[-w, -d], [0, 0, 1], deep, 0.7]];
  sides.forEach(([[x, z], along, long, life], s) => {
    const n = Math.max(3, Math.round(long / 2.9)), cell = long / n;
    const shops = [], door = Math.floor(n / 2);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * cell, isDoor = s === 0 && i === door;
      if (life > 0.5 || i % 2) shops.push(isDoor ? { u0: u - 0.75, u1: u + 0.75, v0: 0.2, v1: 3.1, colour: shade(shut, 0.8), stuff: M.wood, frame: TRAV } : { u0: u - cell * 0.38, u1: u + cell * 0.38, v0: 0.12, v1: 3.25, colour: r() < 0.6 ? DARK : shade(shut, 0.9), stuff: r() < 0.6 ? M.dark : M.wood });
    }
    const a = wall(S, { at: [x, 0, z], along, wide: long, high: low, holes: shops, colour: foot[0], stuff: foot[1], deep: 0.6, detail });
    const wins = [];
    for (let f = 1; f < floors; f++) for (let i = 0; i < n; i++) {
      if (r() < (life > 0.5 ? 0.06 : 0.3)) continue;
      const u = (i + 0.5) * cell, v = (f - 1) * up + 1.05, tall = f === floors - 1 ? 1.15 : 1.5;
      wins.push({ u0: u - 0.5, u1: u + 0.5, v0: v, v1: v + tall, colour: DARK, stuff: M.dark });
    }
    const b = wall(S, { at: [x, low, z], along, wide: long, high: high - low, holes: wins, colour: body[0], stuff: body[1], deep: 0.32, detail });
    if (detail < 1) return;
    // courses of stone between the storeys, sills, shutters, awnings and balconies
    const bar = (P, u0, u1, v0, v1, out, c, m) => {
      const q = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      S.face(q.map(([u, v]) => P(u, v, out)), c, m);
      S.face([P(u0, v1, out), P(u1, v1, out), P(u1, v1, 0), P(u0, v1, 0)], c, m);
      S.face([P(u0, v0, 0), P(u1, v0, 0), P(u1, v0, out), P(u0, v0, out)], shade(c, 0.75), m);
      S.face([P(u0, v0, 0), P(u0, v0, out), P(u0, v1, out), P(u0, v1, 0)], c, m);
      S.face([P(u1, v0, out), P(u1, v0, 0), P(u1, v1, 0), P(u1, v1, out)], c, m);
    };
    bar(a.P, 0, long, low - 0.28, low, 0.16, shade(TRAV, 0.95), M.stone);
    bar(a.P, 0, long, 0, 0.55, 0.05, shade(TRAV, 0.72), M.stone);
    bar(b.P, 0, long, high - low - 0.3, high - low, 0.22, shade(TRAV, 0.95), M.stone);
    for (const h of wins) {
      bar(b.P, h.u0 - 0.1, h.u1 + 0.1, h.v0 - 0.13, h.v0, 0.1, TRAV, M.stone);
      const how = r();
      if (how < 0.55) for (const [u0, u1] of [[h.u0 - 0.52, h.u0 - 0.03], [h.u1 + 0.03, h.u1 + 0.52]]) bar(b.P, u0, u1, h.v0, h.v1, 0.05, shade(shut, 0.9 + r() * 0.3), M.wood);
      else if (how < 0.75) bar(b.P, h.u0 + 0.02, h.u0 + 0.5, h.v0, h.v1, -0.12, shut, M.wood);
      if (how > 0.93) for (let k = 0; k < 3; k++) { const c = pick([hex('#d8cdb2'), hex('#a8543c'), hex('#6d7f8c'), hex('#c9a24e')], r); S.face([b.P(h.u0 - 0.5 + k * 0.62, h.v0 - 0.95, 0.42), b.P(h.u0 + k * 0.62, h.v0 - 0.95, 0.42), b.P(h.u0 + k * 0.62, h.v0 - 0.2, 0.42), b.P(h.u0 - 0.5 + k * 0.62, h.v0 - 0.2, 0.42)], c, M.cloth); }
    }
    for (const h of shops) if (h.stuff === M.dark && r() < 0.5) {
      const c = pick([hex('#b8a27a'), hex('#a8543c'), hex('#c7b590'), hex('#8c6b45')], r), u0 = h.u0 - 0.2, u1 = h.u1 + 0.2, F = [a.P(u0, 3.35, 0.02), a.P(u1, 3.35, 0.02), a.P(u1, 2.55, 1.7), a.P(u0, 2.55, 1.7)];
      S.face([F[3], F[2], F[1], F[0]], c, M.cloth); S.face(F, shade(c, 0.6), M.cloth);
      for (const u of [u0 + 0.08, u1 - 0.08]) S.tube([[a.P(u, 0, 1.62), 0.045], [a.P(u, 2.6, 1.62), 0.045]], 4, WOOD, M.wood);
    } else if (h.stuff === M.dark) bar(a.P, h.u0, h.u1 - 0.8, 0.1, 1.05, -0.1, shade(TRAV, 0.9), M.stone);
    if (s !== 2 && r() < 0.75) {
      const v = 0.02, u0 = cell * (0.3 + Math.floor(r() * 2)), u1 = Math.min(long - 0.6, u0 + cell * (2 + Math.floor(r() * 3)));
      bar(b.P, u0, u1, v - 0.16, v, 1.05, shade(WOOD, 1.25), M.wood);
      for (let u = u0 + 0.15; u < u1; u += 1.45) { S.face([b.P(u, v - 1.1, 0.02), b.P(u + 0.12, v - 1.1, 0.02), b.P(u + 0.12, v - 0.16, 0.95), b.P(u, v - 0.16, 0.95)], WOOD, M.wood); }
      for (let u = u0 + 0.04; u <= u1; u += 0.3) S.tube([[b.P(u, v, 1), 0.024], [b.P(u, v + 0.95, 1), 0.024]], 3, WOOD, M.wood);
      S.tube([[b.P(u0, v + 0.98, 1), 0.05], [b.P(u1, v + 0.98, 1), 0.05]], 4, WOOD, M.wood);
      for (const u of [u0 + 0.03, u1 - 0.03]) S.tube([[b.P(u, v + 0.98, 0), 0.04], [b.P(u, v + 0.98, 1), 0.04]], 4, WOOD, M.wood);
    }
  });
  hip(S, -w, w, -d, d, high, Math.min(wide, deep) * 0.17, 0.75, tile, detail);
  return Object.assign(S.arrays(), { wide, deep, high: high + Math.min(wide, deep) * 0.17 });
}

/** A column with its base and capital. */
function column(S, x, z, y, high, rad, sides, c, detail) {
  if (detail < 1) { S.lathe([x, z], [[y, rad], [y + high, rad * 0.86]], detail < 0.3 ? 4 : 7, c, M.stone, { top: false }); return; }
  S.box([x - rad * 1.35, y, z - rad * 1.35], [x + rad * 1.35, y + rad * 0.4, z + rad * 1.35], c, M.stone, 'd');
  const flutes = sides >= 16 ? (R) => (a) => R * (1 - 0.055 * Math.abs(Math.cos(a * 10))) : (R) => R;
  S.lathe([x, z], [[y + rad * 0.4, rad * 1.28], [y + rad * 0.62, rad * 1.3], [y + rad * 0.72, rad * 1.08], [y + rad * 0.9, rad * 1.16], [y + rad * 1.02, rad]], 14, c, M.stone, { top: false });
  const top = y + high - rad * 2.3;
  S.lathe([x, z], [[y + rad, flutes(rad)], [y + high * 0.4, flutes(rad * 0.985)], [top, flutes(rad * 0.86)]], sides, c, M.stone, { top: false });
  S.lathe([x, z], [[top, rad * 0.86], [top + rad * 0.1, rad * 0.98], [top + rad * 0.2, rad * 0.9], [top + rad * 0.75, (a) => rad * (1.02 + 0.1 * Math.abs(Math.cos(a * 4)))], [top + rad * 0.95, (a) => rad * (0.96 + 0.05 * Math.abs(Math.cos(a * 4)))], [top + rad * 1.5, (a) => rad * (1.18 + 0.16 * Math.abs(Math.sin(a * 4)))], [top + rad * 1.9, (a) => rad * (1.3 + 0.18 * Math.abs(Math.cos(a * 2)))]], 24, c, M.stone, { top: false });
  S.box([x - rad * 1.42, y + high - rad * 0.4, z - rad * 1.42], [x + rad * 1.42, y + high, z + rad * 1.42], c, M.stone);
}

/** A temple on its platform, with steps, columns and a painted gable. */
export function temple(seed, detail, { wide = 22, deep = 34, high = 17 } = {}) {
  const S = new Shape(), r = chance(seed), c = shade(hex('#ddd3bf'), 0.96), red = hex('#9c4632'), blue = hex('#40586e'), tile = pick(TILE, r);
  const [w, d] = [wide / 2, deep / 2], base = high * 0.15, col = high * 0.52, beam = high * 0.1, rise = high - base - col - beam;
  S.box([-w, 0, -d], [w, base, d - 3.2], c, M.stone, 'd');
  if (detail >= 1) { S.box([-w - 0.2, base - 0.35, -d - 0.2], [w + 0.2, base, d - 3.2], c, M.stone, 'd'); S.box([-w - 0.25, 0, -d - 0.25], [w + 0.25, 0.5, d - 3.2], c, M.stone, 'd'); }
  const n = detail < 1 ? 3 : Math.max(6, Math.round(base / 0.2));
  for (let i = 0; i < n; i++) S.box([-w + 1.6, (i * base) / n, d - 3.2], [w - 1.6, ((i + 1) * base) / n, d + 0.4 - (3.6 * i) / n], c, M.stone, 'db');
  for (const s of [-1, 1]) S.box([Math.min(s * w, s * (w - 1.6)), 0, d - 3.2], [Math.max(s * w, s * (w - 1.6)), base, d + 0.3], c, M.stone, 'db');
  const across = 6, along = Math.max(5, Math.round(deep / 3.9)), rad = Math.min(0.72, wide * 0.027), [ex, ez0, ez1] = [w - 1.25, -d + 1.25, d - 4.2];
  const spots = [];
  for (let i = 0; i < across; i++) for (let j = 0; j < along; j++) {
    const x = -ex + (2 * ex * i) / (across - 1), z = ez0 + ((ez1 - ez0) * j) / (along - 1);
    if (i === 0 || i === across - 1 || j === along - 1 || (j === along - 2 && (i === 1 || i === across - 2)) || (j === 0)) spots.push([x, z]);
  }
  for (const [x, z] of spots) column(S, x, z, base, col, rad, 20, c, detail);
  // the room behind the columns, with its great door
  const cx = ex - 2.6, cz0 = ez0 + 2.6, cz1 = ez1 - ((ez1 - ez0) / (along - 1)) * 1.6, room = shade(hex('#d8c8a4'), 0.95);
  const P = [[[-cx, cz1], X, cx * 2], [[cx, cz1], [0, 0, -1], cz1 - cz0], [[cx, cz0], [-1, 0, 0], cx * 2], [[-cx, cz0], [0, 0, 1], cz1 - cz0]];
  P.forEach(([[x, z], a, long], s) => wall(S, { at: [x, base, z], along: a, wide: long, high: col, holes: s ? [] : [{ u0: long / 2 - 1.7, u1: long / 2 + 1.7, v0: 0.05, v1: col * 0.7, colour: hex('#6b4a26'), stuff: M.wood, frame: c }], colour: room, stuff: M.stone, deep: 0.5, detail }));
  // the beam, in three steps, and a band of colour
  const y = base + col, [bx, bz0, bz1] = [ex + rad * 1.1, ez0 - rad * 1.1, ez1 + rad * 1.1];
  S.box([-bx, y, bz0], [bx, y + beam * 0.4, bz1], c, M.stone);
  S.box([-bx - 0.06, y + beam * 0.4, bz0 - 0.06], [bx + 0.06, y + beam * 0.78, bz1 + 0.06], mix(red, c, 0.12), M.plaster, 'ud');
  S.box([-bx - 0.45, y + beam * 0.78, bz0 - 0.45], [bx + 0.45, y + beam, bz1 + 0.45], c, M.stone);
  if (detail >= 1) for (let s = 0; s < 4; s++) { const long = s % 2 ? bz1 - bz0 : bx * 2, k = Math.round(long / 0.62); for (let i = 0; i < k; i++) { const u = -long / 2 + ((i + 0.5) * long) / k, q = 0.16; const m = (bz0 + bz1) / 2; if (s === 0) S.box([u - q, y + beam * 0.62, bz1], [u + q, y + beam * 0.78, bz1 + 0.36], c, M.stone, 'bu'); if (s === 2) S.box([u - q, y + beam * 0.62, bz0 - 0.36], [u + q, y + beam * 0.78, bz0], c, M.stone, 'fu'); if (s === 1) S.box([bx, y + beam * 0.62, m + u - q], [bx + 0.36, y + beam * 0.78, m + u + q], c, M.stone, 'lu'); if (s === 3) S.box([-bx - 0.36, y + beam * 0.62, m + u - q], [-bx, y + beam * 0.78, m + u + q], c, M.stone, 'ru'); } }
  const t = y + beam, e = bx + 0.55, [z0, z1] = [bz0 - 0.55, bz1 + 0.55];
  slope(S, [e, t, z1], [e, t, z0], [0, t + rise, z0], [0, t + rise, z1], tile, detail, 0.6);
  slope(S, [-e, t, z0], [-e, t, z1], [0, t + rise, z1], [0, t + rise, z0], tile, detail, 0.6);
  S.face([[-e, t, z1 - 0.7], [e, t, z1 - 0.7], [0, t + rise * 0.97, z1 - 0.7]], blue, M.plaster);
  S.face([[e, t, z0 + 0.7], [-e, t, z0 + 0.7], [0, t + rise * 0.97, z0 + 0.7]], blue, M.plaster);
  for (const [z, f] of [[z1, 1], [z0, -1]]) for (const s of [-1, 1]) {
    // the raking edge of the gable
    const a = [s * e, t, z], b = [0, t + rise, z], k = 0.42, back = 0.75 * f;
    const q = [[a[0], a[1], a[2]], [b[0], b[1], b[2]], [b[0], b[1] - k, b[2]], [a[0] - s * 0.1, a[1] - 0.02, a[2]]];
    S.face(s * f > 0 ? q : [...q].reverse(), c, M.stone);
    const u = [[a[0], a[1], a[2]], [b[0], b[1] - k, b[2]], [b[0], b[1] - k, b[2] - back], [a[0], a[1], a[2] - back]];
    S.face(s * f > 0 ? u : [...u].reverse(), shade(c, 0.8), M.stone);
  }
  if (detail >= 1) {
    // figures in the gable, and ornaments on its corners
    for (let i = -4; i <= 4; i++) { const h = rise * 0.72 * (1 - Math.abs(i) / 5.2); S.lathe([i * w * 0.17, z1 - 0.45], [[t, 0.26], [t + h * 0.45, 0.32], [t + h * 0.7, 0.24], [t + h * 0.78, 0.1], [t + h * 0.9, 0.16], [t + h, 0.03]], 8, hex('#d9b36a'), M.stone, { top: false }); }
    for (const x of [-e, 0, e]) S.lathe([x, z1 - 0.2], [[t + (x ? 0 : rise) - 0.1, 0.32], [t + (x ? 0 : rise) + 0.5, 0.2], [t + (x ? 0 : rise) + 1, 0.5], [t + (x ? 0 : rise) + 1.6, 0.03]], 8, hex('#c98a3c'), M.stone, { top: false });
  }
  return Object.assign(S.arrays(), { wide, deep, high });
}

/** A house round an open court in front and a garden behind it. */
export function domus(seed, detail, { wide = 15, deep = 19 } = {}) {
  const S = new Shape(), r = chance(seed), [w, d] = [wide / 2, deep / 2], body = pick(PLASTER, r), tile = pick(TILE, r), high = 4.3, dado = hex('#8e3f2e');
  const sides = [[[-w, d], X, wide], [[w, d], [0, 0, -1], deep], [[w, -d], [-1, 0, 0], wide], [[-w, -d], [0, 0, 1], deep]];
  sides.forEach(([[x, z], along, long], s) => {
    const holes = [];
    if (s === 0) {
      holes.push({ u0: long / 2 - 0.8, u1: long / 2 + 0.8, v0: 0.18, v1: 3, colour: hex('#5a3524'), stuff: M.wood, frame: TRAV });
      for (const u of [long * 0.2, long * 0.8]) holes.push({ u0: u - 1.35, u1: u + 1.35, v0: 0.1, v1: 2.8, colour: r() < 0.7 ? DARK : pick(SHUT, r), stuff: M.dark });
    } else for (let i = 1; i < long / 3.6; i++) if (r() < 0.7) holes.push({ u0: i * 3.4 - 0.3, u1: i * 3.4 + 0.3, v0: 2.5, v1: 3.1, colour: DARK, stuff: M.dark });
    const a = wall(S, { at: [x, 0, z], along, wide: long, high, holes, colour: body, stuff: M.plaster, deep: 0.4, detail });
    if (detail >= 1) S.face([a.P(0, 0, 0.03), a.P(long, 0, 0.03), a.P(long, s ? 0.9 : 0.12, 0.03), a.P(0, s ? 0.9 : 0.12, 0.03)], dado, M.plaster);
  });
  // two rings of roof: round the court, and round the garden
  const rise = 1.25, out = 0.55, mid = d - deep * 0.46;
  const rings = [[-w, w, mid, d, -1.7, 1.7, (mid + d) / 2 - 1.5, (mid + d) / 2 + 1.5], [-w, w, -d, mid, -w * 0.55, w * 0.55, (mid - d) / 2 - deep * 0.13, (mid - d) / 2 + deep * 0.13]];
  rings.forEach(([x0, x1, z0, z1, a, b, c, e], k) => {
    const o = [x0 - out, x1 + out, k ? z0 - out : z0, k ? z1 : z1 + out], half = (p, q) => (p + q) / 2;
    const R = [half(o[0], a), half(o[1], b), half(o[2], c), half(o[3], e)], y = high, t = high + rise;
    const O = [[o[0], y, o[3]], [o[1], y, o[3]], [o[1], y, o[2]], [o[0], y, o[2]]], T = [[R[0], t, R[3]], [R[1], t, R[3]], [R[1], t, R[2]], [R[0], t, R[2]]], I = [[a, y, e], [b, y, e], [b, y, c], [a, y, c]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; slope(S, O[i], O[j], T[j], T[i], tile, detail); slope(S, I[j], I[i], T[i], T[j], tile, detail); }
    // the walls of the open space, its floor and its columns
    const floor = k ? hex('#6f7a45') : hex('#cfc4ab');
    S.face([[a, 0.12, e], [b, 0.12, e], [b, 0.12, c], [a, 0.12, c]], floor, k ? M.earth : M.stone);
    const inn = k ? 1.6 : 0.9, wl = shade(k ? hex('#a8503a') : body, 0.9);
    S.face([[a - inn, 0, c - inn], [b + inn, 0, c - inn], [b + inn, high, c - inn], [a - inn, high, c - inn]], wl, M.plaster);
    S.face([[b + inn, 0, e + inn], [a - inn, 0, e + inn], [a - inn, high, e + inn], [b + inn, high, e + inn]], wl, M.plaster);
    S.face([[a - inn, 0, e + inn], [a - inn, 0, c - inn], [a - inn, high, c - inn], [a - inn, high, e + inn]], wl, M.plaster);
    S.face([[b + inn, 0, c - inn], [b + inn, 0, e + inn], [b + inn, high, e + inn], [b + inn, high, c - inn]], wl, M.plaster);
    S.face([[a - inn, 0.1, e + inn], [b + inn, 0.1, e + inn], [b + inn, 0.1, c - inn], [a - inn, 0.1, c - inn]], shade(TRAV, 0.8), M.stone);
    if (detail < 0.4) return;
    const nx = k ? Math.max(2, Math.round((b - a) / 2.1)) : 1, nz = k ? Math.max(1, Math.round((e - c) / 2.1)) : 1;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (i === 0 || i === nx || j === 0 || j === nz) column(S, a + ((b - a) * i) / nx, c + ((e - c) * j) / nz, 0.12, high - 0.25, 0.2, 10, hex('#e6dcc6'), detail < 1 ? detail : 0.9);
    if (!k) S.box([a + 0.5, 0.05, c + 0.5], [b - 0.5, 0.16, e - 0.5], hex('#3f6a70'), M.water, 'd');
    else for (let i = 0; i < 5; i++) blob(S, [a + 0.9 + r() * (b - a - 1.8), 0.7 + r() * 0.7, c + 0.8 + r() * (e - c - 1.6)], [0.7, 0.7 + r() * 0.8, 0.7], detail < 1 ? 14 : 70, detail < 1 ? 0.6 : 0.3, pick([hex('#4d6a33'), hex('#5f7a3c'), hex('#3f5a30')], r), r);
  });
  return Object.assign(S.arrays(), { wide, deep, high: high + rise });
}

/** Leaves over a rounded mass, each a small face turned its own way and lit as part of the whole. */
function blob(S, [x, y, z], [rx, ry, rz], n, size, c, r, { under = 0.25, fill = 0.35, up = 0 } = {}) {
  for (let i = 0; i < n; i++) {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u), l = (1 - fill * r() * r());
    if (u < 0 && r() > under + (1 + u) * 0.5) { i--; continue; }
    const o = [s * Math.cos(a), u, s * Math.sin(a)], p = [x + o[0] * rx * l, y + o[1] * ry * l, z + o[2] * rz * l];
    const n0 = unit([o[0] / rx, o[1] / ry + up, o[2] / rz].map((v) => v)), t = unit([r() - 0.5, (r() - 0.5) * (up ? 2.4 : 1), r() - 0.5]);
    const b = unit([n0[1] * t[2] - n0[2] * t[1], n0[2] * t[0] - n0[0] * t[2], n0[0] * t[1] - n0[1] * t[0]]), k = unit([b[1] * n0[2] - b[2] * n0[1], b[2] * n0[0] - b[0] * n0[2], b[0] * n0[1] - b[1] * n0[0]].map((v, j) => v + n0[j] * (r() - 0.35)));
    const q = size * (0.7 + 0.6 * r()), deep = 0.55 + 0.45 * Math.min(1, (0.5 + 0.5 * u) * 0.8 + 0.35 * l), col = shade(c, deep * (0.8 + 0.4 * r()));
    const at = (f, g) => [p[0] + b[0] * f * q + k[0] * g * q, p[1] + b[1] * f * q + k[1] * g * q, p[2] + b[2] * f * q + k[2] * g * q];
    const first = S.points, nn = unit([n0[0] + (r() - 0.5) * 0.5, n0[1] + (r() - 0.5) * 0.5, n0[2] + (r() - 0.5) * 0.5]);
    for (const [f, g] of [[-0.6, -0.35], [0.6, -0.35], [0.42, 0.45], [-0.42, 0.45]]) S.point(at(f, g), nn, col, M.leaf);
    S.ix.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}
const LEAVES = (detail) => (detail >= 1 ? [1, 1] : detail > 0.3 ? [0.24, 2] : [0.05, 4.2]);
const limb = (S, from, to, r0, r1, bend, r, c, sides) => {
  const line = [];
  for (let i = 0; i <= 4; i++) { const t = i / 4, k = Math.sin(t * Math.PI) * bend; line.push([[from[0] + (to[0] - from[0]) * t + k * (r() - 0.5), from[1] + (to[1] - from[1]) * t + (bend ? k * 0.3 : 0), from[2] + (to[2] - from[2]) * t + k * (r() - 0.5)], r0 + (r1 - r0) * t]); }
  S.tube(line, sides, c, M.bark);
};

export function pine(seed, detail) {
  const S = new Shape(), r = chance(seed), [n, k] = LEAVES(detail), bark = hex('#7a5a44'), leaf = pick([hex('#46602f'), hex('#3f5a2e'), hex('#506a34')], r), sides = detail >= 1 ? 9 : detail > 0.3 ? 5 : 3;
  const fork = 8.2 + r() * 1.4, lean = [(r() - 0.5) * 1.2, (r() - 0.5) * 1.2];
  limb(S, [0, -0.4, 0], [lean[0], fork, lean[1]], 0.42, 0.27, 0.35, r, bark, sides);
  const parts = 8;
  for (let i = 0; i < parts; i++) {
    const a = (i / parts) * Math.PI * 2 + r() * 0.5, far = i ? 2.6 + r() * 2.1 : 0.4, to = [lean[0] + Math.cos(a) * far, 12.2 + r() * 0.9 - far * 0.12, lean[1] + Math.sin(a) * far];
    if (detail > 0.3) limb(S, [lean[0], fork - 0.2 - r(), lean[1]], to, 0.17, 0.05, 0.6, r, bark, detail >= 1 ? 6 : 3);
    blob(S, [to[0], to[1] + 0.75, to[2]], [2.3 + r() * 0.5, 1.05, 2.3 + r() * 0.5], Math.max(3, Math.round(360 * n)), 0.34 * k, shade(leaf, 0.9 + r() * 0.25), r, { under: 0.3, up: 0.25 });
  }
  return Object.assign(S.arrays(), { wide: 11.5, deep: 11.5, high: 14.6 });
}
export function cypress(seed, detail) {
  const S = new Shape(), r = chance(seed), [n, k] = LEAVES(detail), leaf = pick([hex('#2f4a2a'), hex('#36502c')], r);
  limb(S, [0, -0.3, 0], [0, 6, 0], 0.22, 0.1, 0, r, hex('#6b5442'), detail >= 1 ? 7 : 3);
  for (let i = 0; i < 6; i++) { const t = i / 5, w = 1.25 * (1 - t) ** 0.6 + 0.16; blob(S, [(r() - 0.5) * 0.25, 2.4 + t * 9.6, (r() - 0.5) * 0.25], [w, 1.9, w], Math.max(3, Math.round((330 - 190 * t) * n)), 0.26 * k, shade(leaf, 0.9 + r() * 0.2), r, { under: 0.8, up: 0.5 }); }
  return Object.assign(S.arrays(), { wide: 3, deep: 3, high: 14 });
}
function crown(S, r, detail, { trunk, bark, leaf, spread, y0, y1, parts, size, count, thick }) {
  const [n, k] = LEAVES(detail), sides = detail >= 1 ? 9 : detail > 0.3 ? 5 : 3;
  limb(S, [0, -0.3, 0], [(r() - 0.5) * 0.5, trunk, (r() - 0.5) * 0.5], thick, thick * 0.72, 0.4, r, bark, sides);
  for (let i = 0; i < parts; i++) {
    const a = (i / parts) * Math.PI * 2 * 1.618, t = i / (parts - 1), far = spread * (0.62 - 0.55 * t * t) * (0.85 + r() * 0.3), to = [Math.cos(a) * far, y0 + (y1 - y0) * t, Math.sin(a) * far];
    if (detail > 0.3) limb(S, [0, trunk * (0.75 + 0.25 * r()), 0], to, thick * 0.45, thick * 0.1, 0.8, r, bark, detail >= 1 ? 6 : 3);
    const w = spread * (0.42 + 0.12 * r());
    blob(S, to, [w, w * 0.72, w], Math.max(3, Math.round(count * n)), size * k, shade(leaf, 0.85 + 0.3 * r()), r, { under: 0.4 });
  }
}
export function olive(seed, detail) {
  const S = new Shape(), r = chance(seed);
  crown(S, r, detail, { trunk: 1.7, bark: hex('#8a8278'), leaf: pick([hex('#8a987a'), hex('#7f8f6c')], r), spread: 3, y0: 3, y1: 5, parts: 7, size: 0.26, count: 260, thick: 0.34 });
  return Object.assign(S.arrays(), { wide: 6, deep: 6, high: 6 });
}
export function oak(seed, detail) {
  const S = new Shape(), r = chance(seed);
  crown(S, r, detail, { trunk: 5, bark: hex('#6a5b48'), leaf: pick([hex('#667f3a'), hex('#5c7434'), hex('#73863f')], r), spread: 9, y0: 9.5, y1: 22, parts: 13, size: 0.62, count: 300, thick: 0.75 });
  return Object.assign(S.arrays(), { wide: 18, deep: 18, high: 27 });
}
/** A house of clay on woven branches, under a steep thatch. */
export function hut(seed, detail) {
  const S = new Shape(), r = chance(seed), body = shade(hex('#b8a078'), 0.9 + r() * 0.2), thatch = hex('#8b7a55');
  const sides = [[[-4.5, 3], X, 9], [[4.5, 3], [0, 0, -1], 6], [[4.5, -3], [-1, 0, 0], 9], [[-4.5, -3], [0, 0, 1], 6]];
  sides.forEach(([[x, z], along, long], s) => wall(S, { at: [x, 0, z], along, wide: long, high: 2.1, holes: s ? [] : [{ u0: 4, u1: 5.1, v0: 0.05, v1: 1.85, colour: DARK, stuff: M.dark }], colour: body, stuff: M.plaster, deep: 0.25, detail }));
  const c = shade(thatch, 0.9 + 0.2 * r()), o = 0.7;
  const P = [[-4.5 - o, 1.8, 3 + o], [4.5 + o, 1.8, 3 + o], [4.5 + o, 1.8, -3 - o], [-4.5 - o, 1.8, -3 - o]], A = [-2.6, 4.6, 0], B = [2.6, 4.6, 0];
  S.face([P[0], P[1], B, A], c, M.wood); S.face([P[1], P[2], B], c, M.wood); S.face([P[2], P[3], A, B], c, M.wood); S.face([P[3], P[0], A], c, M.wood); S.face([P[3], P[2], P[1], P[0]], shade(c, 0.5), M.wood);
  return Object.assign(S.arrays(), { wide: 9, deep: 6, high: 4.6 });
}

/** Every model that the city needs: several of each sort, so that no street repeats itself. */
export const SORTS = {
  insula: [[1, { wide: 21, deep: 16, floors: 4 }], [2, { wide: 17, deep: 15, floors: 5 }], [3, { wide: 26, deep: 17, floors: 4 }], [4, { wide: 14, deep: 13, floors: 3 }], [5, { wide: 22, deep: 18, floors: 5 }], [6, { wide: 18, deep: 14, floors: 4 }]].map(([s, o]) => (d) => insula(s * 7919, d, o)),
  domus: [1, 2, 3, 4, 5, 6].map((s) => (d) => domus(s * 104729, d, s % 2 ? { wide: 15, deep: 19 } : { wide: 13, deep: 16 })),
  temple: [1, 2].map((s) => (d) => temple(s * 31, d, s === 1 ? {} : { wide: 18, deep: 27, high: 15 })),
  pine: [1, 2, 3].map((s) => (d) => pine(s * 15, d)),
  cypress: [1, 2].map((s) => (d) => cypress(s * 77, d)),
  olive: [1, 2].map((s) => (d) => olive(s * 5, d)),
  oak: [1, 2].map((s) => (d) => oak(s * 9, d)),
  hut: [1, 2].map((s) => (d) => hut(s * 3, d)),
};
