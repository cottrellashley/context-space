// Fetches and unpacks, in a thread of its own, so that the picture never waits for it. Everything leaves here in the very form in
// which the chip holds it.
import { decoded } from './formfile.js';
let net = null; const slow = (bytes) => (net?.rate ? new Promise((f) => setTimeout(f, net.latency + (1000 * bytes) / net.rate)) : null); // for trying a slower line than the one we have
const opened = async (url) => { const r = await fetch(url); await slow(+r.headers.get('content-length')); if (!r.ok) throw new Error(`${r.status} ${url}`); const raw = new Uint8Array(await r.arrayBuffer()); if (raw[0] !== 0x1f || raw[1] !== 0x8b) return raw; return new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }; // some servers unpack a .gz on the way, so look at the first two bytes
/** An array of the world's own form: planes of bytes, each number as the change from the one to its left. */
const numbers = (raw, { w, h, c, bits }) => {
  const n = w * h, out = bits === 16 ? new Uint16Array(n * c) : new Uint8Array(n * c), mask = bits === 16 ? 65535 : 255; let at = 0;
  for (let k = 0; k < c; k++) { const lo = at, hi = at + n; at += bits === 16 ? 2 * n : n; for (let j = 0; j < h; j++) { let v = 0; for (let i = 0, o = j * w; i < w; i++, o++) { v = (v + raw[lo + o] + (bits === 16 ? raw[hi + o] << 8 : 0)) & mask; out[o * c + k] = v; } } }
  return out;
};
/** The picture itself, then half its size, and so on, for things seen from afar. */
const halves = (a, w, h, c) => {
  const out = [{ data: a, w, h }];
  while (w > 1 || h > 1) {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), b = new Uint8Array(W * H * c);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = Math.min(2 * i, w - 1), X = Math.min(2 * i + 1, w - 1), y = Math.min(2 * j, h - 1), Y = Math.min(2 * j + 1, h - 1); for (let k = 0; k < c; k++) b[(j * W + i) * c + k] = (a[(y * w + x) * c + k] + a[(y * w + X) * c + k] + a[(Y * w + x) * c + k] + a[(Y * w + X) * c + k] + 2) >> 2; }
    out.push({ data: b, w: W, h: H }); a = b; w = W; h = H;
  }
  return out;
};
/** The slope of the ground to the east and to the south, for the light. `dx` may change with the row, as on a map of the whole Earth. */
const slopes = (h, w, H, dx, dz, k, round) => {
  const out = new Uint8Array(w * H * 2), code = (s) => Math.round(128 + 127 * Math.tanh(s * k));
  for (let j = 0; j < H; j++) { const X = typeof dx === 'function' ? dx(j) : dx, u = Math.max(0, j - 1) * w, d = Math.min(H - 1, j + 1) * w, o = j * w; for (let i = 0; i < w; i++) { const l = i > 0 ? i - 1 : round ? w - 1 : 0, r = i < w - 1 ? i + 1 : round ? 0 : w - 1; out[(o + i) * 2] = code((h[o + r] - h[o + l]) / (2 * X)); out[(o + i) * 2 + 1] = code((h[d + i] - h[u + i]) / (2 * dz)); } }
  return out;
};
const picture = async (url) => { const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); return x.getImageData(0, 0, b.width, b.height); };
// What people have added takes the place of what was only made up. `clear` holds lines with a width and the years in which nothing else stands there
const within = (x, z, r, [x0, z0, x1, z1, w]) => { const dx = x1 - x0, dz = z1 - z0, t = Math.max(0, Math.min(1, ((x - x0) * dx + (z - z0) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - x0 - dx * t, z - z0 - dz * t) < w + r * 0.35; };
/** The years that are left to something, given those in which its spot is taken. */
const left = (from, to, a, b) => (to <= a || from >= b ? null : from < a ? [from, a] : to > b ? [b, to] : [1e9, -1e9]);
const jobs = {
  /** Sixteen bytes a thing, stored as sixteen planes. */
  async things({ url, count, box, tick, clear }) { const raw = await opened(url), out = new Uint8Array(count * 16); for (let k = 0; k < 16; k++) for (let i = 0, p = k * count; i < count; i++) out[i * 16 + k] = raw[p + i]; if (clear?.length) { const v = new Uint16Array(out.buffer), [t0, t1] = tick; for (let i = 0; i < count; i++) { const x = box[0] + (v[i * 8] / 65535) * box[2], z = box[1] + (v[i * 8 + 1] / 65535) * box[2]; for (const c of clear) if (within(x, z, 0, c)) { const f = v[i * 8 + 3], t = v[i * 8 + 4], q = left(f ? t0 + f / t1 : -1e9, t === 65535 ? 1e9 : t0 + t / t1, c[5], c[6]); if (!q) continue; if (q[0] > q[1]) { v[i * 8 + 3] = 65535; v[i * 8 + 4] = 0; break; } if (q[0] > -1e8) v[i * 8 + 3] = Math.max(1, Math.round((q[0] - t0) * t1)); if (q[1] < 1e8) v[i * 8 + 4] = Math.round((q[1] - t0) * t1); } } } return { things: out }; },
  async buildings({ url, count, walls, roofs, clear }) { const raw = await opened(url), n = raw.length / 4, out = new Uint8Array(raw.length); for (let k = 0; k < 4; k++) for (let i = 0, p = k * n; i < n; i++) out[i * 4 + k] = raw[p + i]; const a = count * 48, b = a + walls * 16; if (clear?.length) { const v = new Float32Array(out.buffer, 0, count * 12); for (let i = 0, o = 0; i < count; i++, o += 12) for (const c of clear) if (within(v[o], v[o + 2], v[o + 3], c)) { const q = left(v[o + 5] - v[o + 10], v[o + 6], c[5], c[6]); if (!q) continue; if (q[0] > q[1]) { v[o + 5] = 1e6; v[o + 6] = -1e6; break; } if (q[0] === c[6]) v[o + 5] = q[0] + v[o + 10]; v[o + 6] = q[1]; } } return { houses: out.slice(0, a), walls: out.slice(a, b), roofs: out.slice(b, b + roofs * 16) }; },
  /** One grade of a form. */
  async form({ url, part }) { return decoded(await opened(url), part); },
  async map({ url, form }) { return { levels: halves(numbers(await opened(url), form), form.w, form.h, form.c) }; },
  async heights({ url, form, step, low, size, slope, round }) {
    const v = numbers(await opened(url), form), h = new Float32Array(v.length); for (let i = 0; i < v.length; i++) h[i] = v[i] * step + low;
    const flat = Float32Array.from(h, (y) => Math.max(y, 0)), dx = round ? (j) => Math.max(0.05, Math.cos((0.5 - (j + 0.5) / form.h) * Math.PI)) * size[0] : size[0];
    return { heights: h, levels: [{ data: new Uint8Array(h.slice().buffer), w: form.w, h: form.h }], slopes: halves(slopes(round || low < -1000 ? flat : h, form.w, form.h, dx, size[1], slope, round), form.w, form.h, 2) };
  },
  /** A picture with, in its fourth plane, how far each spot is from the shore. */
  async colour({ url, shore, form }) { const [p, raw] = await Promise.all([picture(url), opened(shore)]), s = numbers(raw, form), d = new Uint8Array(p.data.buffer); for (let i = 0; i < s.length; i++) d[i * 4 + 3] = s[i]; return { levels: halves(d, p.width, p.height, 4) }; },
  async raw({ url }) { return { raw: await opened(url) }; },
};
self.onmessage = async ({ data: { id, kind, ...job } }) => {
  if (job.net) { net = job.net; return; }
  try { const out = await jobs[kind](job), give = new Set(); for (const v of Object.values(out)) for (const q of Array.isArray(v) ? v : [v]) give.add((q.data ?? q).buffer); self.postMessage({ id, out }, [...give]); } catch (e) { self.postMessage({ id, error: String(e) }); }
};
