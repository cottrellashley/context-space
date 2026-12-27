// How fast time should run. A place's `changes` say how much came and went in each year in each cell of 2.5 km, as square metres that
// one can see. Time runs so that a like share of the picture changes in each second: slowly where a lot happens, fast where little does.
import { axes, dot, direction, EARTH } from './event.js';

export class Pace {
  constructor() { this.places = []; }
  add(place, raw) { const c = place.changes; this.places.push({ place, c, v: Float32Array.from(raw, (b) => 100 * (2 ** (b / 12) - 1)), axes: axes(place.lon, place.lat) }); this.key = null; }
  /** What share of the picture changes in each year of a place, round an event. */
  shares(e) {
    const key = `${e.lon.toFixed(3)} ${e.lat.toFixed(3)} ${Math.round(Math.log2(e.scale) * 4)}`; if (key === this.key) return this.found; this.key = key; this.found = null;
    const d = direction(e.lon, e.lat);
    for (const { place, c, v, axes: [ax, , az], } of this.places) {
      if (dot(d, direction(place.lon, place.lat)) < 0.999) continue;
      const x = dot(ax, d) * EARTH, z = dot(az, d) * EARTH, r = Math.max(e.scale * 0.9, c.cell), out = new Float32Array(c.years); let cells = 0;
      for (let j = 0; j < c.nz; j++) for (let i = 0; i < c.nx; i++) { const dx = c.x + (i + 0.5) * c.cell - x, dz = c.z + (j + 0.5) * c.cell - z; if (dx * dx + dz * dz > r * r + c.cell ** 2 * 0.6) continue; cells++; const o = (j * c.nx + i) * c.years; for (let y = 0; y < c.years; y++) out[y] += v[o + y]; }
      if (!cells) continue; const area = Math.max(cells * c.cell ** 2, Math.PI * r * r); for (let y = 0; y < c.years; y++) out[y] /= area;
      // a year on its own says little: how it is over the years about it
      const soft = new Float32Array(c.years); let sum = 0, n = 0; const W = 4; for (let y = -W; y < c.years; y++) { if (y + W < c.years) { sum += out[y + W]; n++; } if (y - W - 1 >= 0) { sum -= out[y - W - 1]; n--; } if (y >= 0) soft[y] = sum / n; }
      this.found = { place, first: c.first, share: soft };
    }
    return this.found;
  }
  /** Years a second, forwards, at an event. `share` is how much of the picture may change in a second. */
  speed(e, share = 0.045) {
    const f = this.shares(e), wide = 4 + e.scale / 900; if (!f) return Math.min(5e6, wide * 3);
    const y = Math.min(f.share.length - 1, Math.max(0, Math.floor(e.when - f.first))); return Math.min(share / Math.max(f.share[y], 1e-5), wide * 3);
  }
}
