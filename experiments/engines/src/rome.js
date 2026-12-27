// What all three engines draw: the ground and the things of Rome, and the places to look from.
import { SORTS } from './models.js';
export const q = new URLSearchParams(location.search);
export const SIZE = [+(q.get('w') ?? innerWidth), +(q.get('h') ?? innerHeight)];
export const STEP = 12; // numbers to a record: x y z turn, three scales, model, from, to, its own number, nothing
const get = async (f, As) => new As(await (await fetch('./rome/' + f)).arrayBuffer());
const pic = async (f) => { const b = await createImageBitmap(await (await fetch('./rome/' + f)).blob(), { colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); };
export const models = Object.values(SORTS).flat();
export const isTree = (m) => m >= 14 && m < 23;
const lin = (h) => [16, 8, 0].map((b) => (((Number.parseInt(h.slice(1), 16) >> b) & 255) / 255) ** 2.2);
const TONE = { grass: lin('#8c9a5c'), wood: lin('#5d7040'), field: lin('#b9a868'), town: lin('#b39d7c'), water: lin('#5f7a78'), bank: lin('#a99c78') };
export async function loadRome(year = 100, all = false) {
  const info = await (await fetch('./rome/rome.json')).json(), [FH, FN] = info.fine, [CH, CN] = info.wide;
  const [ground, things, fine, wide, fineW, wideW, fineB, wideB] = await Promise.all([get('ground.bin', Float32Array), get(all ? 'block.bin' : 'city.bin', Float32Array), pic(`fine${year}.png`), pic(`wide${year}.png`), pic('fine-water.png'), pic('wide-water.png'), pic('fine-bank.png'), pic('wide-bank.png')]);
  const F = ground.subarray(0, FN * FN), C = ground.subarray(FN * FN);
  const at = (G, H, N, x, z) => { const u = ((x + H) / (2 * H)) * (N - 1), v = ((z + H) / (2 * H)) * (N - 1), i = Math.min(N - 2, Math.max(0, Math.floor(u))), j = Math.min(N - 2, Math.max(0, Math.floor(v))), a = u - i, b = v - j; return G[j * N + i] * (1 - a) * (1 - b) + G[j * N + i + 1] * a * (1 - b) + G[(j + 1) * N + i] * (1 - a) * b + G[(j + 1) * N + i + 1] * a * b; };
  const height = (x, z) => (Math.max(Math.abs(x), Math.abs(z)) < FH ? at(F, FH, FN, x, z) : at(C, CH, CN, x, z));
  const patch = (G, H, N, step, cover, water, bank, near, hole) => {
    const n = (N - 1) / step + 1, P = new Float32Array(n * n * 3), Q = new Float32Array(n * n * 3), K = new Float32Array(n * n * 4), I = [];
    const d = (2 * H) / (N - 1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = i * step, b = j * step, o = j * n + i, x = -H + a * d, z = -H + b * d, y = G[b * N + a];
      const l = G[b * N + Math.max(0, a - 1)], r = G[b * N + Math.min(N - 1, a + 1)], u = G[Math.max(0, b - 1) * N + a], w = G[Math.min(N - 1, b + 1) * N + a];
      const nx = l - r, nz = u - w, ny = 2 * d, len = Math.hypot(nx, ny, nz);
      const c = (b * N + a) * 4, [wood, field, town] = [0, 1, 2].map((k) => cover.data[c + k] / 255), wet = (bank.data[c] - 64) / near;
      let col = TONE.grass; const mix = (t, k) => { col = col.map((v, q) => v + (t[q] - v) * Math.min(1, Math.max(0, k))); };
      mix(TONE.field, field); mix(TONE.wood, wood); mix(TONE.town, town); mix(TONE.bank, 1 - (wet - 4) / 14); if (wet < 0 || water.data[c] > 127) col = TONE.water;
      P.set([x, wet < 0 ? y - 0.6 : y, z], o * 3); Q.set([nx / len, ny / len, nz / len], o * 3); K.set([...col, 9], o * 4);
      if (i < n - 1 && j < n - 1 && !(hole && x >= -hole && x + d * step <= hole && z >= -hole && z + d * step <= hole)) I.push(o, o + n, o + 1, o + 1, o + n, o + n + 1);
    }
    return { at: P, no: Q, co: K, ix: new Uint32Array(I) };
  };
  return { info, things, count: things.length / STEP, height, grounds: [patch(F, FH, FN, 2, fine, fineW, fineB, 1), patch(C, CH, CN, 2, wide, wideW, wideB, 0.25, FH - 1)] };
}
// ---- where to look from. A street runs at 10 degrees from the east, every 43 m; another way across it every 80 m.
const T = 0.1745, street = (a, b) => { const u = 80 * a - 71.25 + 2.5, v = 43 * b - 40.5 + 2.5; return [u * Math.cos(T) - v * Math.sin(T), -(u * Math.sin(T) + v * Math.cos(T))]; };
export const VIEWS = {
  street: { from: street(3.2, 2), up: 1.7, to: street(4.2, 2), look: 3.2 }, roofs: { from: street(2, -2), up: 26, to: street(5, 1), look: 6 },
  city: { from: street(-2, -12), up: 300, to: street(2, 4), look: 0 }, land: { from: [-1200, 2600], up: 2000, to: [0, -200], look: 0 },
};
/** The eye for a view, `t` seconds after the start: it glides forward and to the side, so that nothing can be kept from the last picture. */
export function eye(view, t, height) {
  const v = VIEWS[view], [dx, dz] = [v.to[0] - v.from[0], v.to[1] - v.from[1]], l = Math.hypot(dx, dz), k = t * Math.max(1.2, v.up * 0.06);
  const x = v.from[0] + (dx / l) * k, z = v.from[1] + (dz / l) * k, tx = v.to[0] + (dx / l) * k, tz = v.to[1] + (dz / l) * k;
  return { at: [x, height(x, z) + v.up, z], to: [tx, height(v.to[0], v.to[1]) + v.look, tz], near: Math.max(0.1, v.up * 0.05), far: 40000, fov: 55 };
}
export const SUN = [-0.52, 0.62, 0.58];
/** Runs `draw(t)` for so many pictures and tells how long the page itself needed for each. */
export async function measure(draw, { pictures = +(q.get('n') ?? 60), skip = 8, gpu } = {}) {
  const own = [], whole = [], chip = []; let last = 0; globalThis.measuring = false;
  for (let i = 0; i < pictures + skip; i++) {
    await new Promise((f) => requestAnimationFrame(f)); const a = performance.now(); draw(i / 60); const b = performance.now();
    if (gpu) { const g = await gpu(); if (i >= skip && g !== undefined) chip.push(g); }
    if (i === skip - 1) globalThis.measuring = true;
    if (i >= skip) { own.push(b - a); if (last) whole.push(b - last); } last = b;
  }
  const m = (l, p = 0.5) => (l.length ? +[...l].sort((x, y) => x - y)[Math.min(l.length - 1, Math.floor(l.length * p))].toFixed(2) : null);
  return { own: [m(own), m(own, 0.9)], whole: [m(whole), m(whole, 0.9)], chip: [m(chip), m(chip, 0.9)] };
}
