// How one grade of a form lies in its file: number after number as the change from the one before, in planes of bytes, which packs well.
// Written by tools/add.mjs, read in the threads that load.
const turned = (n) => (n << 1) ^ (n >> 31), back = (n) => (n >>> 1) ^ -(n & 1); // small steps down are small numbers too
/** `part` is { points, corners, box }: how many there are, and the box in which the points lie. */
export function decoded(raw, { points: n, corners: m, box }) {
  let o = 0; const bytes = (k) => raw.subarray(o, (o += k)), wide = (count, item, As, put) => { for (let c = 0; c < item; c++) { const lo = bytes(count), hi = bytes(count); let v = 0; for (let i = 0; i < count; i++) { v = (v + back(lo[i] | (hi[i] << 8))) & 65535; put(i * item + c, v, c); } } };
  const at = new Float32Array(n * 3), nor = new Int8Array(n * 4), lies = new Uint16Array(n * 4), made = new Uint16Array(n * 4), ix = new Uint32Array(m);
  wide(n, 3, null, (i, v, c) => { at[i] = box[c] + ((box[c + 3] - box[c]) * v) / 65535; }); for (let c = 0; c < 4; c++) { const p = bytes(n); let v = 0; for (let i = 0; i < n; i++) { v = (v + p[i]) & 255; nor[i * 4 + c] = v; } }
  wide(n, 4, null, (i, v) => { lies[i] = v; }); wide(n, 4, null, (i, v) => { made[i] = v; }); const [a, b, c] = [bytes(m), bytes(m), bytes(m)]; let v = 0; for (let i = 0; i < m; i++) { v += back(a[i] | (b[i] << 8) | (c[i] << 16)); ix[i] = v; }
  return { at, nor, lies, made, ix };
}
export function encoded({ at, nor, lies, made, ix }, box) {
  const n = at.length / 3, out = [], wide = (count, item, get) => { for (let c = 0; c < item; c++) { const lo = new Uint8Array(count), hi = new Uint8Array(count); let last = 0; for (let i = 0; i < count; i++) { const v = get(i * item + c, c), d = turned(((v - last + 98304) & 65535) - 32768); lo[i] = d & 255; hi[i] = (d >> 8) & 255; last = v; } out.push(lo, hi); } };
  wide(n, 3, (i, c) => Math.max(0, Math.min(65535, Math.round(((at[i] - box[c]) / (box[c + 3] - box[c] || 1)) * 65535)))); for (let c = 0; c < 4; c++) { const p = new Uint8Array(n); let last = 0; for (let i = 0; i < n; i++) { p[i] = (nor[i * 4 + c] - last) & 255; last = nor[i * 4 + c]; } out.push(p); }
  wide(n, 4, (i) => lies[i]); wide(n, 4, (i) => made[i]); const [a, b, c] = [0, 1, 2].map(() => new Uint8Array(ix.length)); let last = 0; for (let i = 0; i < ix.length; i++) { const d = turned(ix[i] - last); a[i] = d & 255; b[i] = (d >> 8) & 255; c[i] = (d >> 16) & 255; last = ix[i]; } out.push(a, b, c);
  const all = new Uint8Array(out.reduce((s, p) => s + p.length, 0)); let o = 0; for (const p of out) { all.set(p, o); o += p.length; } return all;
}
